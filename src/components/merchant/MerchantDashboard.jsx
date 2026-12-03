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
  cancelGroupOrder,
  confirmGroupOrderDelivery,
  createGroupOrder,
  extendGroupOrderDeadline,
  finalizeGroupOrderOffer,
  joinOrUpdateGroupOrder,
  updateGroupOrderAgreement,
  voteForOffer,
  withdrawFromGroupOrder,
} from '../../services/merchantService'
import { fetchProducts } from '../../services/productService'
import { subscribeToRealtimeTables } from '../../services/realtimeService'
import { usePersistedDashboardPage } from '../../hooks/usePersistedDashboardPage'
import {
  Bell,
  ClipboardList,
  FolderOpen,
  Home,
  Megaphone,
  MessageCircle,
  Package,
  Plus,
  ShoppingCart,
  BarChart3,
} from 'lucide-react'
import AppShell from '../layout/AppShell'
import CreateGroupOrderPage from './pages/CreateGroupOrderPage'
import GroupOrderDetailsPage from './pages/GroupOrderDetailsPage'
import MerchantGroupOrdersPage from './pages/MerchantGroupOrdersPage'
import MerchantHomePage from './pages/MerchantHomePage'
import MerchantProductsPage from './pages/MerchantProductsPage'
import MerchantReportsPage from './pages/MerchantReportsPage'
import MyOrdersPage from './pages/MyOrdersPage'
import NotificationsPage from './pages/NotificationsPage'
import OrderMessagesPage from './pages/OrderMessagesPage'

export default function MerchantDashboard({ currentUser, onLogout, onShowWelcome, welcomeContent }) {
  const [activePage, setActivePage, clearSavedPage] = usePersistedDashboardPage(
    'merchant',
    currentUser.id,
    ['home', 'products', 'orders', 'create-order', 'order-details', 'my-orders', 'messages', 'notifications', 'reports'],
  )
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [preselectedProductId, setPreselectedProductId] = useState('')
  const [selectedChatOrderId, setSelectedChatOrderId] = useState('')

  const [products, setProducts] = useState([])
  const [groupOrders, setGroupOrders] = useState([])
  const [supplierOffers, setSupplierOffers] = useState([])
  const [messages, setMessages] = useState([])
  const [notifications, setNotifications] = useState([])
  const [settings, setSettings] = useState(DEFAULT_PLATFORM_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const fetchAllMarketplaceState = useCallback(async () => {
    const [
      nextProducts,
      bundle,
      nextSettings,
      nextNotifications,
    ] = await Promise.all([
      fetchProducts(),
      fetchGroupOrdersBundle(currentUser),
      fetchPlatformSettings(),
      fetchUserNotifications(currentUser.id, 'merchant'),
    ])

    const relevantOrderIds = bundle.groupOrders
      .filter(
        (order) =>
          order.createdBy === currentUser.id ||
          (order.participants || []).some(
            (p) => p.merchantId === currentUser.id,
          ),
      )
      .map((order) => order.id)

    const nextMessages = await fetchOrderMessages(
      relevantOrderIds,
      currentUser,
    )

    return {
      nextProducts,
      groupOrders: bundle.groupOrders,
      supplierOffers: bundle.supplierOffers,
      nextSettings,
      nextNotifications,
      nextMessages,
    }
  }, [currentUser])

  const applyMarketplaceState = useCallback((result) => {
    setProducts(result.nextProducts)
    setGroupOrders(result.groupOrders)
    setSupplierOffers(result.supplierOffers)
    setSettings(result.nextSettings)
    setNotifications(result.nextNotifications)
    setMessages(result.nextMessages)
    setSelectedOrderId((prev) => prev || result.groupOrders[0]?.id || '')
    setLoadError('')
  }, [])

  const loadMarketplaceData = useCallback(
    async ({ silent = false } = {}) => {
      if (!currentUser.id) return
      if (!silent) setLoading(true)

      try {
        const result = await fetchAllMarketplaceState()
        applyMarketplaceState(result)
      } catch (error) {
        console.error('Merchant data loading error:', error)
        setLoadError(
          error?.message || 'تعذر تحميل بيانات المنصة من قاعدة البيانات.',
        )
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [currentUser.id, fetchAllMarketplaceState, applyMarketplaceState],
  )

  useEffect(() => {
    let active = true
    if (!currentUser?.id) return undefined

    fetchAllMarketplaceState()
      .then((result) => {
        if (!active) return
        applyMarketplaceState(result)
      })
      .catch((error) => {
        if (!active) return
        console.error('Merchant data loading error:', error)
        setLoadError(
          error?.message || 'تعذر تحميل بيانات المنصة من قاعدة البيانات.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id, fetchAllMarketplaceState, applyMarketplaceState])

  useEffect(() => {
    if (!currentUser?.id) return undefined

    return subscribeToRealtimeTables({
      channelName: `merchant-live-${currentUser.id}`,
      tables: [
        'products',
        'group_orders',
        'group_order_members',
        'supplier_offers',
        'offer_votes',
        'orders',
        'messages',
        'notifications',
        'settings',
      ],
      onChange: () => {
        void loadMarketplaceData({ silent: true })
      },
    })
  }, [currentUser?.id, loadMarketplaceData])

  const appData = useMemo(
    () => ({
      city: settings.city,
      currency: settings.currency,
      currencyLabel: settings.currencyLabel,
      settings,
      products,
      groupOrders,
      supplierOffers,
      messages,
      notifications,
    }),
    [settings, products, groupOrders, supplierOffers, messages, notifications],
  )

  const unreadNotificationsCount = useMemo(
    () =>
      notifications.filter(
        (n) =>
          (n.userId === currentUser.id ||
            (!n.userId && n.targetRole === 'merchant')) &&
          !n.read,
      ).length,
    [notifications, currentUser.id],
  )

  const navItems = [
    { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: <Home size={18} strokeWidth={1.8} /> },
    { id: 'products', label: 'المنتجات', shortLabel: 'المنتجات', icon: <Package size={18} strokeWidth={1.8} /> },
    { id: 'orders', label: 'الطلبات الجماعية', shortLabel: 'الطلبات', icon: <ShoppingCart size={18} strokeWidth={1.8} /> },
    { id: 'create-order', label: 'إنشاء طلب جماعي', shortLabel: 'طلب جديد', icon: <Plus size={18} strokeWidth={1.8} /> },
    { id: 'order-details', label: 'تفاصيل الطلب', shortLabel: 'التفاصيل', icon: <ClipboardList size={18} strokeWidth={1.8} /> },
    { id: 'my-orders', label: 'طلباتي', shortLabel: 'طلباتي', icon: <FolderOpen size={18} strokeWidth={1.8} /> },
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

  function handleOpenOrder(orderId) {
    setSelectedOrderId(orderId)
    setActivePage('order-details')
  }

  function handleCreateOrderFromProduct(productId) {
    setPreselectedProductId(productId)
    setActivePage('create-order')
  }

  function handleOpenOrderMessages(orderId) {
    setSelectedChatOrderId(orderId)
    setActivePage('messages')
  }

  async function handlePublishOrder(payload) {
    const inserted = await createGroupOrder({
      ...payload,
      creatorId: currentUser.id,
    })

    await loadMarketplaceData({ silent: true })
    setPreselectedProductId('')
    setSelectedOrderId(inserted.id)
    setActivePage('order-details')
  }

  async function handleJoinOrUpdate(orderId, quantity) {
    await joinOrUpdateGroupOrder(orderId, quantity)
    await loadMarketplaceData({ silent: true })
  }

  async function handleWithdraw(orderId) {
    await withdrawFromGroupOrder(orderId)
    await loadMarketplaceData({ silent: true })
  }

  async function handleVoteOffer(orderId, offerId) {
    await voteForOffer(orderId, currentUser.id, offerId)
    await loadMarketplaceData({ silent: true })
  }

  async function handleSelectFinalOffer(orderId, offerId) {
    await finalizeGroupOrderOffer(orderId, offerId)
    await loadMarketplaceData({ silent: true })
  }

  async function handleUpdateAgreement(orderId, agreement) {
    await updateGroupOrderAgreement(orderId, agreement)
    await loadMarketplaceData({ silent: true })
  }

  async function handleConfirmDelivery(orderId) {
    await confirmGroupOrderDelivery(orderId)
    await loadMarketplaceData({ silent: true })
  }

  async function handleExtendDeadline(orderId, extraDays = 7) {
    await extendGroupOrderDeadline(orderId, extraDays)
    await loadMarketplaceData({ silent: true })
  }

  async function handleCancelOrder(orderId) {
    await cancelGroupOrder(orderId)
    await loadMarketplaceData({ silent: true })
  }

  async function handleSendMessage({ orderId, body }) {
    await sendOrderMessage({
      groupOrderId: orderId,
      senderId: currentUser.id,
      body,
    })
    await loadMarketplaceData({ silent: true })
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
            (!n.userId && n.targetRole === 'merchant')),
      )
      .map((n) => n.id)

    await markAllNotificationsAsRead(unreadIds)
    setNotifications((prev) =>
      prev.map((n) => (unreadIds.includes(n.id) ? { ...n, read: true } : n)),
    )
  }

  const activeOrder =
    groupOrders.find((order) => order.id === selectedOrderId) ||
    groupOrders[0] ||
    null

  function renderPage() {
    if (loading) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <div className="w-9 h-9 border-4 border-[#d8e4f1] border-t-[#0f2942] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-600">جارٍ تحميل بيانات السوق والطلبات...</p>
        </div>
      )
    }

    switch (activePage) {
      case 'home':
        return (
          <MerchantHomePage
            currentUser={currentUser}
            appData={appData}
            onNavigate={setActivePage}
            onOpenOrder={handleOpenOrder}
          />
        )

      case 'products':
        return (
          <MerchantProductsPage
            appData={appData}
            onCreateOrderFromProduct={handleCreateOrderFromProduct}
          />
        )

      case 'orders':
        return (
          <MerchantGroupOrdersPage
            currentUser={currentUser}
            appData={appData}
            onOpenOrder={handleOpenOrder}
            onNavigate={setActivePage}
          />
        )

      case 'create-order':
        return (
          <CreateGroupOrderPage
            currentUser={currentUser}
            initialProductId={preselectedProductId}
            products={products}
            settings={settings}
            onPublishOrder={handlePublishOrder}
            onCancel={() => setActivePage('orders')}
          />
        )

      case 'order-details':
        if (!activeOrder) {
          return (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              لا توجد طلبات جماعية متاحة حالياً.
            </div>
          )
        }
        return (
          <GroupOrderDetailsPage
            key={activeOrder.id}
            order={activeOrder}
            currentUser={currentUser}
            appData={appData}
            onBack={() => setActivePage('orders')}
            onJoinOrUpdate={handleJoinOrUpdate}
            onWithdraw={handleWithdraw}
            onVoteOffer={handleVoteOffer}
            onSelectFinalOffer={handleSelectFinalOffer}
            onUpdateAgreement={handleUpdateAgreement}
            onConfirmDelivery={handleConfirmDelivery}
            onOpenOrderMessages={handleOpenOrderMessages}
          />
        )

      case 'my-orders':
        return (
          <MyOrdersPage
            currentUser={currentUser}
            appData={appData}
            onOpenOrder={handleOpenOrder}
            onExtendDeadline={handleExtendDeadline}
            onCancelOrder={handleCancelOrder}
            onNavigate={setActivePage}
          />
        )

      case 'messages':
        return (
          <OrderMessagesPage
            key={selectedChatOrderId || 'default-chat'}
            currentUser={currentUser}
            appData={appData}
            initialOrderId={selectedChatOrderId}
            onSendMessage={handleSendMessage}
            onOpenOrder={handleOpenOrder}
          />
        )

      case 'notifications':
        return (
          <NotificationsPage
            currentUser={currentUser}
            appData={appData}
            onMarkAsRead={handleMarkNotificationRead}
            onMarkAllAsRead={handleMarkAllNotificationsRead}
            onOpenOrder={handleOpenOrder}
          />
        )

      case 'reports':
        return (
          <MerchantReportsPage
            currentUser={currentUser}
            appData={appData}
            onOpenOrder={handleOpenOrder}
          />
        )

      default:
        return null
    }
  }

  return (
    <AppShell
      currentUser={currentUser}
      roleLabel="تاجر"
      navItems={navItems}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={handleDashboardLogout}
      onShowWelcome={onShowWelcome}
      welcomeContent={welcomeContent}
    >
      {loadError && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-3"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadMarketplaceData()}
            className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {settings.platformNotice && (
        <div className="mb-4 p-3.5 rounded-xl bg-[#e6eef7] border border-[#c8daee] text-[#0f2942] text-xs font-semibold">
          <Megaphone aria-hidden="true" size={16} className="ml-1 inline-block align-text-bottom" /> {settings.platformNotice}
        </div>
      )}

      {renderPage()}
    </AppShell>
  )
}
