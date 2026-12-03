import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_PLATFORM_SETTINGS } from '../../config/constants'
import {
  fetchGroupOrdersBundle,
  fetchOrderMessages,
  fetchPlatformSettings,
  fetchUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  sendOrderMessage,
} from '../../services/marketplaceService'
import {
  deleteProduct,
  fetchSupplierProducts,
  saveProduct,
} from '../../services/productService'
import { subscribeToRealtimeTables } from '../../services/realtimeService'
import { usePersistedDashboardPage } from '../../hooks/usePersistedDashboardPage'
import {
  BarChart3,
  Bell,
  Home,
  Inbox,
  Megaphone,
  MessageCircle,
  Package,
  ShoppingCart,
  Truck,
} from 'lucide-react'
import {
  submitOrUpdateSupplierOffer,
  withdrawSupplierOffer,
} from '../../services/supplierOfferService'
import {
  fetchSupplierAssignedOrders,
  updateSupplierOrderStage,
} from '../../services/supplierOrderService'
import AppShell from '../layout/AppShell'
import {
  getNextSupplierStage,
  normalizeSupplierStage,
} from './supplierHelpers'
import SupplierGroupOrdersPage from './pages/SupplierGroupOrdersPage'
import SupplierHomePage from './pages/SupplierHomePage'
import SupplierIncomingOrdersPage from './pages/SupplierIncomingOrdersPage'
import SupplierMessagesPage from './pages/SupplierMessagesPage'
import SupplierNotificationsPage from './pages/SupplierNotificationsPage'
import SupplierOrderManagementPage from './pages/SupplierOrderManagementPage'
import SupplierProductsPage from './pages/SupplierProductsPage'
import SupplierReportsPage from './pages/SupplierReportsPage'

export default function SupplierDashboard({ currentUser, onLogout, onShowWelcome, welcomeContent }) {
  const [supplierProducts, setSupplierProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')

  const [assignedOrders, setAssignedOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState('')

  const [groupOrders, setGroupOrders] = useState([])
  const [supplierOffers, setSupplierOffers] = useState([])
  const [messages, setMessages] = useState([])
  const [notifications, setNotifications] = useState([])
  const [settings, setSettings] = useState(DEFAULT_PLATFORM_SETTINGS)

  const [activePage, setActivePage, clearSavedPage] = usePersistedDashboardPage(
    'supplier',
    currentUser.id,
    ['home', 'products', 'available-orders', 'incoming-orders', 'order-management', 'messages', 'notifications', 'reports'],
  )
  const [selectedChatOrderId, setSelectedChatOrderId] = useState('')

  const fetchAllSupplierState = useCallback(async () => {
    const [productsResult, ordersResult, bundleResult, settingsResult, notificationsResult] =
      await Promise.allSettled([
        fetchSupplierProducts(currentUser.id),
        fetchSupplierAssignedOrders(currentUser.id),
        fetchGroupOrdersBundle(currentUser),
        fetchPlatformSettings(),
        fetchUserNotifications(currentUser.id, 'supplier'),
      ])

    let nextMessages = []
    if (bundleResult.status === 'fulfilled') {
      const myOfferedOrderIds = bundleResult.value.supplierOffers
        .filter((o) => o.supplierId === currentUser.id)
        .map((o) => o.orderId)

      if (myOfferedOrderIds.length > 0) {
        try {
          nextMessages = await fetchOrderMessages(myOfferedOrderIds, currentUser)
        } catch (msgErr) {
          console.error('Supplier messages error:', msgErr)
        }
      }
    }

    return {
      productsResult,
      ordersResult,
      bundleResult,
      settingsResult,
      notificationsResult,
      nextMessages,
    }
  }, [currentUser])

  const applySupplierState = useCallback((result) => {
    const {
      productsResult,
      ordersResult,
      bundleResult,
      settingsResult,
      notificationsResult,
      nextMessages,
    } = result

    if (productsResult.status === 'fulfilled') {
      setSupplierProducts(productsResult.value)
      setProductsError('')
    } else {
      setProductsError(
        productsResult.reason?.message || 'تعذر تحميل منتجات المورد.',
      )
    }
    setProductsLoading(false)

    if (ordersResult.status === 'fulfilled') {
      setAssignedOrders(ordersResult.value)
      setOrdersError('')
    } else {
      setOrdersError(
        ordersResult.reason?.message || 'تعذر تحميل طلبات المورد.',
      )
    }
    setOrdersLoading(false)

    if (settingsResult.status === 'fulfilled') {
      setSettings(settingsResult.value)
    }

    if (notificationsResult.status === 'fulfilled') {
      setNotifications(notificationsResult.value)
    }

    if (bundleResult.status === 'fulfilled') {
      setGroupOrders(bundleResult.value.groupOrders)
      setSupplierOffers(bundleResult.value.supplierOffers)
      setMessages(nextMessages)
    }
  }, [])

  const loadSupplierData = useCallback(
    async ({ silent = false } = {}) => {
      if (!currentUser.id) return

      if (!silent) {
        setProductsLoading(true)
        setOrdersLoading(true)
      }

      const result = await fetchAllSupplierState()
      applySupplierState(result)
    },
    [currentUser.id, fetchAllSupplierState, applySupplierState],
  )

  useEffect(() => {
    let active = true
    if (!currentUser?.id) return undefined

    fetchAllSupplierState().then((result) => {
      if (!active) return
      applySupplierState(result)
    })

    return () => {
      active = false
    }
  }, [currentUser?.id, fetchAllSupplierState, applySupplierState])

  useEffect(() => {
    if (!currentUser?.id) return undefined

    return subscribeToRealtimeTables({
      channelName: `supplier-live-${currentUser.id}`,
      tables: [
        'products',
        'group_orders',
        'group_order_members',
        'supplier_offers',
        'orders',
        'messages',
        'notifications',
        'settings',
      ],
      onChange: () => {
        void loadSupplierData({ silent: true })
      },
    })
  }, [currentUser?.id, loadSupplierData])

  const appData = useMemo(
    () => ({
      city: settings.city,
      currency: settings.currency,
      currencyLabel: settings.currencyLabel,
      settings,
      products: supplierProducts,
      groupOrders,
      supplierOffers,
      messages,
      notifications,
    }),
    [settings, supplierProducts, groupOrders, supplierOffers, messages, notifications],
  )

  const unreadNotificationsCount = useMemo(
    () =>
      notifications.filter(
        (n) =>
          (n.userId === currentUser.id ||
            (!n.userId && n.targetRole === 'supplier')) &&
          !n.read,
      ).length,
    [notifications, currentUser.id],
  )

  const navItems = [
    { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: <Home size={18} strokeWidth={1.8} /> },
    { id: 'products', label: 'منتجاتي', shortLabel: 'منتجاتي', icon: <Package size={18} strokeWidth={1.8} /> },
    { id: 'available-orders', label: 'الطلبات المفتوحة', shortLabel: 'المفتوحة', icon: <ShoppingCart size={18} strokeWidth={1.8} /> },
    { id: 'incoming-orders', label: 'الطلبات الواردة', shortLabel: 'الواردة', icon: <Inbox size={18} strokeWidth={1.8} /> },
    { id: 'order-management', label: 'إدارة الطلبات', shortLabel: 'الإدارة', icon: <Truck size={18} strokeWidth={1.8} /> },
    { id: 'messages', label: 'المحادثات', shortLabel: 'المحادثات', icon: <MessageCircle size={18} strokeWidth={1.8} /> },
    {
      id: 'notifications',
      label: 'الإشعارات',
      shortLabel: 'الإشعارات',
      icon: <Bell size={18} strokeWidth={1.8} />,
      badge: unreadNotificationsCount,
    },
    { id: 'reports', label: 'التقارير', shortLabel: 'التقارير', icon: <BarChart3 size={18} strokeWidth={1.8} /> },
  ]

  async function handleDashboardLogout() {
    clearSavedPage()
    await onLogout()
  }

  async function handleSaveProduct(productPayload, isEdit) {
    if (currentUser.accountStatus !== 'approved') {
      throw new Error('حساب المورد غير معتمد.')
    }

    const savedProduct = await saveProduct(
      productPayload,
      isEdit,
      currentUser.id,
    )

    setSupplierProducts((prev) =>
      isEdit
        ? prev.map((p) => (p.id === savedProduct.id ? savedProduct : p))
        : [savedProduct, ...prev],
    )

    return savedProduct
  }

  async function handleDeleteProduct(productId) {
    await deleteProduct(productId, currentUser.id)

    setSupplierProducts((prev) => prev.filter((p) => p.id !== productId))
  }

  async function handleSubmitOffer(offerPayload) {
    await submitOrUpdateSupplierOffer({
      ...offerPayload,
      profileId: currentUser.id,
    })
    await loadSupplierData({ silent: true })
  }

  async function handleWithdrawOffer(offerId) {
    await withdrawSupplierOffer(offerId, currentUser.id)
    await loadSupplierData({ silent: true })
  }

  async function handleAdvanceOrderStage(orderId, targetStageKey) {
    const updatedOrder = await updateSupplierOrderStage(
      orderId,
      targetStageKey,
      currentUser.id,
    )

    setAssignedOrders((prev) =>
      prev.map((entry) => {
        if (entry.order.fulfillmentOrderId !== orderId && entry.order.id !== orderId) {
          return entry
        }

        return {
          ...entry,
          order: {
            ...entry.order,
            status: updatedOrder.fulfillment_status,
          },
          stage: normalizeSupplierStage(updatedOrder.fulfillment_status),
          nextStage: getNextSupplierStage(updatedOrder.fulfillment_status),
        }
      }),
    )

    await loadSupplierData({ silent: true })
    return updatedOrder
  }

  async function handleSendMessage({ orderId, body }) {
    await sendOrderMessage({
      groupOrderId: orderId,
      senderId: currentUser.id,
      body,
    })
    await loadSupplierData({ silent: true })
  }

  async function handleMarkNotificationRead(notifId) {
    await markNotificationAsRead(notifId)
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)),
    )
  }

  async function handleMarkAllNotificationsRead() {
    const unreadIds = notifications
      .filter(
        (n) =>
          !n.read &&
          (n.userId === currentUser.id ||
            (!n.userId && n.targetRole === 'supplier')),
      )
      .map((n) => n.id)

    await markAllNotificationsAsRead(unreadIds)
    setNotifications((prev) =>
      prev.map((n) => (unreadIds.includes(n.id) ? { ...n, read: true } : n)),
    )
  }

  function renderPage() {
    if (productsLoading || ordersLoading) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[#d8e4f1] border-t-[#0f2942]" />
          <p className="text-sm font-semibold text-slate-700">نجهّز لوحة التحكم الخاصة بك...</p>
        </div>
      )
    }

    switch (activePage) {
      case 'home':
        return (
          <SupplierHomePage
            currentUser={currentUser}
            appData={appData}
            assignedOrders={assignedOrders}
            onNavigate={setActivePage}
          />
        )

      case 'products':
        return (
          <SupplierProductsPage
            currentUser={currentUser}
            appData={appData}
            productsLoading={productsLoading}
            productsError={productsError}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )

      case 'available-orders':
        return (
          <SupplierGroupOrdersPage
            currentUser={currentUser}
            groupOrders={groupOrders}
            supplierOffers={supplierOffers}
            onSubmitOffer={handleSubmitOffer}
            onWithdrawOffer={handleWithdrawOffer}
            onOpenChat={(orderId) => {
              setSelectedChatOrderId(orderId)
              setActivePage('messages')
            }}
          />
        )

      case 'incoming-orders':
        return (
          <SupplierIncomingOrdersPage
            currentUser={currentUser}
            assignedOrders={assignedOrders}
            ordersLoading={ordersLoading}
            ordersError={ordersError}
            onNavigateToManage={() => setActivePage('order-management')}
            onOpenChat={(orderId) => {
              setSelectedChatOrderId(orderId)
              setActivePage('messages')
            }}
          />
        )

      case 'order-management':
        return (
          <SupplierOrderManagementPage
            currentUser={currentUser}
            assignedOrders={assignedOrders}
            ordersLoading={ordersLoading}
            ordersError={ordersError}
            onAdvanceOrderStage={handleAdvanceOrderStage}
          />
        )

      case 'messages':
        return (
          <SupplierMessagesPage
            key={selectedChatOrderId || 'default-supplier-chat'}
            currentUser={currentUser}
            appData={appData}
            initialOrderId={selectedChatOrderId}
            onSendMessage={handleSendMessage}
          />
        )

      case 'notifications':
        return (
          <SupplierNotificationsPage
            currentUser={currentUser}
            appData={appData}
            onMarkAsRead={handleMarkNotificationRead}
            onMarkAllAsRead={handleMarkAllNotificationsRead}
            onOpenIncoming={() => setActivePage('incoming-orders')}
          />
        )

      case 'reports':
        return (
          <SupplierReportsPage
            currentUser={currentUser}
            appData={appData}
            assignedOrders={assignedOrders}
          />
        )

      default:
        return null
    }
  }

  return (
    <AppShell
      currentUser={currentUser}
      roleLabel="مورد"
      navItems={navItems}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={handleDashboardLogout}
      onShowWelcome={onShowWelcome}
      welcomeContent={welcomeContent}
    >
      {settings.platformNotice && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#e6eef7] border border-[#c8daee] text-[#0f2942] text-xs font-semibold">
          <Megaphone aria-hidden="true" size={16} className="ml-1 inline-block align-text-bottom" /> {settings.platformNotice}
        </div>
      )}

      {activePage === 'home' && (productsError || ordersError) && (
        <div role="alert" className="mb-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-bold">تعذر تحميل بعض بيانات لوحة المورد.</p>
            {productsError && <p className="text-xs">المنتجات: {productsError}</p>}
            {ordersError && <p className="text-xs">الطلبات: {ordersError}</p>}
          </div>
          <button
            type="button"
            onClick={() => void loadSupplierData()}
            className="shrink-0 rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-800"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {renderPage()}
    </AppShell>
  )
}
