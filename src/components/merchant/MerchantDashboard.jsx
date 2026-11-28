import { useMemo, useState } from 'react'
import { calculateMinimumCompletion, calculateTotalCollectedQuantity } from '../../domain/calculations'
import AppShell from '../layout/AppShell'
import { getTodayDateString, isOrderSentToSupplier } from './merchantHelpers'
import CreateGroupOrderPage from './pages/CreateGroupOrderPage'
import GroupOrderDetailsPage from './pages/GroupOrderDetailsPage'
import MerchantGroupOrdersPage from './pages/MerchantGroupOrdersPage'
import MerchantHomePage from './pages/MerchantHomePage'
import MerchantProductsPage from './pages/MerchantProductsPage'
import MerchantReportsPage from './pages/MerchantReportsPage'
import MyOrdersPage from './pages/MyOrdersPage'
import NotificationsPage from './pages/NotificationsPage'
import OrderMessagesPage from './pages/OrderMessagesPage'

function addDaysFromToday(days) {
  const base = new Date(`${getTodayDateString()}T00:00:00`)
  base.setDate(base.getDate() + days)
  const year = base.getFullYear()
  const month = String(base.getMonth() + 1).padStart(2, '0')
  const day = String(base.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function MerchantDashboard({
  currentUser,
  appData,
  onUpdateAppData,
  onLogout,
  onResetDemoData,
}) {
  const [activePage, setActivePage] = useState('home')
  const [selectedOrderId, setSelectedOrderId] = useState(
    () => appData.groupOrders?.[0]?.id || '',
  )
  const [preselectedProductId, setPreselectedProductId] = useState('')
  const [selectedChatOrderId, setSelectedChatOrderId] = useState('')

  const unreadNotificationsCount = useMemo(
    () =>
      (appData.notifications || []).filter(
        (n) =>
          (n.userId === currentUser.id || (!n.userId && n.targetRole === 'merchant')) &&
          !n.read,
      ).length,
    [appData.notifications, currentUser.id],
  )

  const navItems = [
    { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: '🏠' },
    { id: 'products', label: 'المنتجات', shortLabel: 'المنتجات', icon: '📦' },
    { id: 'orders', label: 'الطلبات الجماعية', shortLabel: 'الطلبات', icon: '🛒' },
    { id: 'create-order', label: 'إنشاء طلب جماعي', shortLabel: 'طلب جديد', icon: '➕' },
    { id: 'order-details', label: 'تفاصيل الطلب', shortLabel: 'التفاصيل', icon: '📋' },
    { id: 'my-orders', label: 'طلباتي', shortLabel: 'طلباتي', icon: '📁' },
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

  function handlePublishOrder({
    product,
    quantity,
    minimumQuantity,
    deliveryArea,
    deadline,
    paymentMethod,
    notes,
  }) {
    const nowIso = new Date().toISOString()
    const orderNumber = 100 + (appData.groupOrders?.length || 0) + 1
    const newOrderId = `order-${Date.now()}`
    const isMet = quantity >= minimumQuantity

    const newOrder = {
      id: newOrderId,
      code: `JML-2026-${orderNumber}`,
      title: `شراء جماعي: ${product.name}`,
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      deliveryArea,
      minimumQuantity,
      targetQuantity: Math.max(minimumQuantity + 20, quantity),
      status: isMet ? 'minimum_met' : 'open',
      statusLabel: isMet ? 'مكتمل الحد الأدنى' : 'مفتوح للتجميع',
      deadline,
      notes,
      createdAt: nowIso,
      createdBy: currentUser.id,
      selectedOfferId: null,
      sentToSupplierAt: null,
      votes: {},
      paymentDeliveryAgreement: {
        paymentMethod,
        deliveryLocation: `${deliveryArea}، تعز`,
        expectedWindow: 'خلال 48 ساعة من اختيار المورد',
        notes,
      },
      deliveryConfirmations: {},
      participants: [
        {
          merchantId: currentUser.id,
          merchantName: currentUser.businessName,
          area: currentUser.area,
          quantity,
          joinedAt: nowIso,
        },
      ],
    }

    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: [newOrder, ...(prev.groupOrders || [])],
      notifications: [
        {
          id: `notif-${Date.now()}`,
          targetRole: 'merchant',
          userId: currentUser.id,
          title: `تم نشر طلبك الجماعي ${newOrder.code}`,
          description: `تم نشر طلب «${product.name}» في منطقة ${deliveryArea} بكمية مبدئية ${quantity} ${product.unit}.`,
          type: 'success',
          relatedOrderId: newOrderId,
          read: false,
          createdAt: nowIso,
        },
        ...(prev.notifications || []),
      ],
    }))

    setPreselectedProductId('')
    setSelectedOrderId(newOrderId)
    setActivePage('order-details')
  }

  function handleJoinOrUpdate(orderId, quantity) {
    const nowIso = new Date().toISOString()

    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) => {
        if (order.id !== orderId || isOrderSentToSupplier(order) || order.status === 'cancelled') {
          return order
        }

        const existingIndex = (order.participants || []).findIndex(
          (p) => p.merchantId === currentUser.id,
        )

        const nextParticipants = [...(order.participants || [])]
        if (existingIndex >= 0) {
          nextParticipants[existingIndex] = {
            ...nextParticipants[existingIndex],
            quantity,
          }
        } else {
          nextParticipants.push({
            merchantId: currentUser.id,
            merchantName: currentUser.businessName,
            area: currentUser.area,
            quantity,
            joinedAt: nowIso,
          })
        }

        const collected = calculateTotalCollectedQuantity(nextParticipants)
        const isMet = calculateMinimumCompletion(collected, order.minimumQuantity).isMinimumMet

        return {
          ...order,
          participants: nextParticipants,
          status: isMet ? 'minimum_met' : 'open',
          statusLabel: isMet ? 'مكتمل الحد الأدنى' : 'مفتوح للتجميع',
        }
      }),
    }))
  }

  function handleWithdraw(orderId) {
    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) => {
        if (order.id !== orderId || isOrderSentToSupplier(order) || order.status === 'cancelled') {
          return order
        }

        const nextParticipants = (order.participants || []).filter(
          (p) => p.merchantId !== currentUser.id,
        )
        const nextVotes = { ...(order.votes || {}) }
        delete nextVotes[currentUser.id]

        const collected = calculateTotalCollectedQuantity(nextParticipants)
        const isMet = calculateMinimumCompletion(collected, order.minimumQuantity).isMinimumMet

        return {
          ...order,
          participants: nextParticipants,
          votes: nextVotes,
          status: isMet ? 'minimum_met' : 'open',
          statusLabel: isMet ? 'مكتمل الحد الأدنى' : 'مفتوح للتجميع',
        }
      }),
    }))
  }

  function handleVoteOffer(orderId, offerId) {
    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) => {
        if (order.id !== orderId || isOrderSentToSupplier(order) || order.status === 'cancelled') {
          return order
        }
        return {
          ...order,
          votes: {
            ...(order.votes || {}),
            [currentUser.id]: offerId,
          },
        }
      }),
    }))
  }

  function handleSelectFinalOffer(orderId, offerId) {
    const nowIso = new Date().toISOString()

    onUpdateAppData((prev) => {
      const targetOrder = (prev.groupOrders || []).find((o) => o.id === orderId)
      const selectedOffer = (prev.supplierOffers || []).find((o) => o.id === offerId)
      if (!targetOrder || !selectedOffer || targetOrder.createdBy !== currentUser.id) {
        return prev
      }

      return {
        ...prev,
        groupOrders: prev.groupOrders.map((order) => {
          if (order.id !== orderId) return order
          return {
            ...order,
            selectedOfferId: offerId,
            sentToSupplierAt: nowIso,
            status: 'sent_to_supplier',
            statusLabel: 'مرسل للمورد (بانتظار الاستلام)',
          }
        }),
        notifications: [
          {
            id: `notif-${Date.now()}`,
            targetRole: 'merchant',
            userId: currentUser.id,
            title: `تم إرسال الطلب ${targetOrder.code} إلى المورد`,
            description: `تم اعتماد عرض ${selectedOffer.supplierName} وإرسال الطلب الجماعي للتنفيذ.`,
            type: 'success',
            relatedOrderId: orderId,
            read: false,
            createdAt: nowIso,
          },
          {
            id: `notif-sup-${Date.now()}`,
            targetRole: 'supplier',
            userId: selectedOffer.supplierId,
            title: `طلب جديد وارد: ${targetOrder.code}`,
            description: `اعتمد التجار عرضكم على الطلب «${targetOrder.productName}» في ${targetOrder.deliveryArea}.`,
            type: 'success',
            relatedOrderId: orderId,
            read: false,
            createdAt: nowIso,
          },
          ...(prev.notifications || []),
        ],
      }
    })
  }

  function handleUpdateAgreement(orderId, agreement) {
    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) =>
        order.id === orderId ? { ...order, paymentDeliveryAgreement: agreement } : order,
      ),
    }))
  }

  function handleConfirmDelivery(orderId) {
    const nowIso = new Date().toISOString()

    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) => {
        if (order.id !== orderId || !isOrderSentToSupplier(order)) return order

        const nextConfirmations = {
          ...(order.deliveryConfirmations || {}),
          [currentUser.id]: nowIso,
        }

        const totalParticipants = (order.participants || []).length
        const confirmedCount = Object.keys(nextConfirmations).length
        const allDone = totalParticipants > 0 && confirmedCount >= totalParticipants

        return {
          ...order,
          deliveryConfirmations: nextConfirmations,
          status: allDone ? 'delivered' : order.status,
          statusLabel: allDone ? 'تم الاستلام بالكامل' : order.statusLabel,
        }
      }),
    }))
  }

  function handleExtendDeadline(orderId, extraDays = 7) {
    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) => {
        if (order.id !== orderId || isOrderSentToSupplier(order) || order.status === 'cancelled') {
          return order
        }
        return {
          ...order,
          deadline: addDaysFromToday(extraDays),
          status: 'open',
          statusLabel: 'مفتوح للتجميع (تم التمديد)',
        }
      }),
    }))
  }

  function handleCancelOrder(orderId) {
    onUpdateAppData((prev) => ({
      ...prev,
      groupOrders: (prev.groupOrders || []).map((order) => {
        if (order.id !== orderId || isOrderSentToSupplier(order)) return order
        return {
          ...order,
          status: 'cancelled',
          statusLabel: 'ملغي',
        }
      }),
    }))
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
        n.userId === currentUser.id || (!n.userId && n.targetRole === 'merchant')
          ? { ...n, read: true }
          : n,
      ),
    }))
  }

  const activeOrder =
    (appData.groupOrders || []).find((order) => order.id === selectedOrderId) ||
    appData.groupOrders?.[0] ||
    null

  function renderPage() {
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
            appData={appData}
            initialProductId={preselectedProductId}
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
      onLogout={onLogout}
      onResetDemoData={onResetDemoData}
    >
      {renderPage()}
    </AppShell>
  )
}
