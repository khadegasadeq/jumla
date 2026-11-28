import { useMemo, useState } from 'react'
import AppShell from '../layout/AppShell'
import { getNextSupplierStage } from './supplierHelpers'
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
  const [activePage, setActivePage] = useState('home')
  const [selectedChatOrderId, setSelectedChatOrderId] = useState('')

  const unreadNotificationsCount = useMemo(
    () =>
      (appData.notifications || []).filter(
        (n) =>
          (n.userId === currentUser.id || (!n.userId && n.targetRole === 'supplier')) &&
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

  function handleSaveProduct(productPayload, isEdit) {
    if (currentUser.accountStatus !== 'approved') return

    onUpdateAppData((prev) => {
      const existingProducts = prev.products || []
      const nextProducts = isEdit
        ? existingProducts.map((p) => (p.id === productPayload.id ? productPayload : p))
        : [productPayload, ...existingProducts]

      return {
        ...prev,
        products: nextProducts,
      }
    })
  }

  function handleDeleteProduct(productId) {
    onUpdateAppData((prev) => ({
      ...prev,
      products: (prev.products || []).filter(
        (p) => !(p.id === productId && p.supplierId === currentUser.id),
      ),
    }))
  }

  function handleAdvanceOrderStage(orderId, targetStageKey) {
    const nowIso = new Date().toISOString()

    onUpdateAppData((prev) => {
      const targetOrder = (prev.groupOrders || []).find((o) => o.id === orderId)
      if (!targetOrder) return prev

      const nextAllowed = getNextSupplierStage(targetOrder.status)
      // التحقق الصارم من التسلسل المنطقي دون تجاوز المراحل
      if (!nextAllowed || nextAllowed.key !== targetStageKey) {
        return prev
      }

      const nextStatusLabel =
        targetStageKey === 'in_progress' ? 'قيد التنفيذ' : 'تم الشحن / التوصيل'

      const merchantNotifs = (targetOrder.participants || []).map((participant, idx) => ({
        id: `notif-${Date.now()}-${idx}`,
        targetRole: 'merchant',
        userId: participant.merchantId,
        title: `تحديث حالة الطلب ${targetOrder.code}: ${nextStatusLabel}`,
        description: `قام المورد ${currentUser.businessName} بتحديث حالة الطلب إلى «${nextStatusLabel}».`,
        type: targetStageKey === 'shipped' ? 'success' : 'info',
        relatedOrderId: orderId,
        read: false,
        createdAt: nowIso,
      }))

      return {
        ...prev,
        groupOrders: prev.groupOrders.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status: targetStageKey,
                statusLabel: nextStatusLabel,
              }
            : order,
        ),
        notifications: [...merchantNotifs, ...(prev.notifications || [])],
      }
    })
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
        n.userId === currentUser.id || (!n.userId && n.targetRole === 'supplier')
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
            appData={appData}
            onSaveProduct={handleSaveProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )
      case 'incoming-orders':
        return (
          <SupplierIncomingOrdersPage
            currentUser={currentUser}
            appData={appData}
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
            appData={appData}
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
        return <SupplierReportsPage currentUser={currentUser} appData={appData} />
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
