
import {
  fetchSupplierProducts,
  saveProduct,
  deleteProduct,
} from '../../services/productService.js'

import {
  fetchSupplierAssignedOrders,
  updateSupplierOrderStage,
} from '../../services/supplierOrderService.js'

import { useMemo, useState, useEffect } from 'react'
import AppShell from '../layout/AppShell'
import {
  getNextSupplierStage,
  normalizeSupplierStage,
} from './supplierHelpers'
import SupplierHomePage from './pages/SupplierHomePage'
import SupplierIncomingOrdersPage from './pages/SupplierIncomingOrdersPage'
import SupplierMessagesPage from './pages/SupplierMessagesPage'
import SupplierNotificationsPage from './pages/SupplierNotificationsPage'
import SupplierOrderManagementPage from './pages/SupplierOrderManagementPage'
import SupplierProductsPage from './pages/SupplierProductsPage'
import SupplierReportsPage from './pages/SupplierReportsPage'

export default function SupplierDashboard({
  currentUser,
  appData,
  onUpdateAppData,
  onLogout,
  onResetDemoData,
}) {
  const [supplierProducts, setSupplierProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')

  const [assignedOrders, setAssignedOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState('')

  const [activePage, setActivePage] = useState('home')
  const [selectedChatOrderId, setSelectedChatOrderId] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadProducts() {
      setProductsLoading(true)
      setProductsError('')

      try {
        const products = await fetchSupplierProducts(currentUser.id)

        if (isMounted) {
          setSupplierProducts(products)
        }
      } catch (error) {
        if (isMounted) {
          setProductsError(error.message || 'تعذر تحميل منتجات المورد.')
        }
      } finally {
        if (isMounted) {
          setProductsLoading(false)
        }
      }
    }

    if (currentUser?.id) {
      loadProducts()
    }

    return () => {
      isMounted = false
    }
  }, [currentUser?.id])

  useEffect(() => {
    let isMounted = true

    async function loadOrders() {
      setOrdersLoading(true)
      setOrdersError('')

      try {
        const orders = await fetchSupplierAssignedOrders(currentUser.id)

        if (isMounted) {
          setAssignedOrders(orders)
        }
      } catch (error) {
        if (isMounted) {
          setOrdersError(error.message || 'تعذر تحميل طلبات المورد.')
        }
      } finally {
        if (isMounted) {
          setOrdersLoading(false)
        }
      }
    }

    if (currentUser?.id) {
      loadOrders()
    }

    return () => {
      isMounted = false
    }
  }, [currentUser?.id])

  const unreadNotificationsCount = useMemo(
    () =>
      (appData.notifications || []).filter(
        (n) =>
          (n.userId === currentUser.id ||
            (!n.userId && n.targetRole === 'supplier')) &&
          !n.read,
      ).length,
    [appData.notifications, currentUser.id],
  )

  const navItems = [
    { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: '🏠' },
    { id: 'products', label: 'منتجاتي', shortLabel: 'منتجاتي', icon: '📦' },
    { id: 'incoming-orders', label: 'الطلبات الواردة', shortLabel: 'الواردة', icon: '📥' },
    { id: 'order-management', label: 'إدارة الطلبات', shortLabel: 'الإدارة', icon: '🚚' },
    { id: 'messages', label: 'المحادثات', shortLabel: 'المحادثات', icon: '💬' },
    {
      id: 'notifications',
      label: 'الإشعارات',
      shortLabel: 'الإشعارات',
      icon: '🔔',
      badge: unreadNotificationsCount,
    },
    { id: 'reports', label: 'التقارير', shortLabel: 'التقارير', icon: '📊' },
  ]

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

    setSupplierProducts((prev) =>
      prev.filter((p) => p.id !== productId),
    )
  }

  async function handleAdvanceOrderStage(orderId, targetStageKey) {
    const updatedOrder = await updateSupplierOrderStage(
      orderId,
      targetStageKey,
      currentUser.id,
    )

    setAssignedOrders((prev) =>
      prev.map((entry) => {
        if (entry.order.id !== orderId) return entry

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

    return updatedOrder
  }

  function handleSendMessage({ orderId, body }) {
    const nowIso = new Date().toISOString()

    onUpdateAppData((prev) => ({
      ...prev,
      messages: [
        ...(prev.messages || []),
        {
          id: `msg-${Date.now()}`,
          orderId,
          senderId: currentUser.id,
          senderName: currentUser.businessName,
          senderRole: currentUser.role,
          recipientId: null,
          body,
          createdAt: nowIso,
          read: true,
        },
      ],
    }))
  }

  function handleMarkNotificationRead(notifId) {
    onUpdateAppData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        n.id === notifId ? { ...n, read: true } : n,
      ),
    }))
  }

  function handleMarkAllNotificationsRead() {
    onUpdateAppData((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        n.userId === currentUser.id ||
        (!n.userId && n.targetRole === 'supplier')
          ? { ...n, read: true }
          : n,
      ),
    }))
  }

  function renderPage() {
    switch (activePage) {
      case 'home':
        return (
          <SupplierHomePage
            currentUser={currentUser}
            appData={appData}
            onNavigate={setActivePage}
          />
        )

      case 'products':
        return (
          <SupplierProductsPage
            currentUser={currentUser}
            appData={{
              ...appData,
              products: supplierProducts,
            }}
            productsLoading={productsLoading}
            productsError={productsError}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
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
      onLogout={onLogout}
      onResetDemoData={onResetDemoData}
    >
      {renderPage()}
    </AppShell>
  )
}
