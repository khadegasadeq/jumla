import {
  calculateMerchantInvoices,
  calculateMinimumCompletion,
  calculateTotalCollectedQuantity,
  roundYER,
} from '../../domain/calculations'

export function getTodayDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getDaysRemaining(deadlineStr) {
  if (!deadlineStr) return 0
  const today = new Date(`${getTodayDateString()}T00:00:00`)
  const deadline = new Date(`${deadlineStr}T00:00:00`)
  return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

export function formatRemainingTime(deadlineStr) {
  const days = getDaysRemaining(deadlineStr)
  if (days > 1) return `متبقي ${days} أيام`
  if (days === 1) return 'متبقي يوم واحد'
  if (days === 0) return 'ينتهي اليوم'
  if (days === -1) return 'منتهي منذ يوم'
  return `منتهي منذ ${Math.abs(days)} أيام`
}

export function formatDateArabic(dateStr) {
  if (!dateStr) return '—'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('ar-YE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function getApprovedSupplierIds(users = []) {
  return new Set(
    users
      .filter((user) => user.role === 'supplier' && user.accountStatus === 'approved')
      .map((user) => user.id),
  )
}

export function isOrderSentToSupplier(order) {
  return Boolean(
    order?.selectedOfferId ||
      order?.sentToSupplierAt ||
      order?.status === 'sent_to_supplier' ||
      order?.status === 'in_progress' ||
      order?.status === 'shipped' ||
      order?.status === 'delivered' ||
      order?.status === 'completed',
  )
}

export function getOrderComputedState(order, offers = []) {
  const collectedQuantity = calculateTotalCollectedQuantity(order.participants)
  const completion = calculateMinimumCompletion(collectedQuantity, order.minimumQuantity)
  const isCancelled = order.status === 'cancelled'
  const isSent = isOrderSentToSupplier(order)
  const daysRemaining = getDaysRemaining(order.deadline)
  const isExpired = daysRemaining < 0
  const selectedOffer = offers.find((offer) => offer.id === order.selectedOfferId) || null

  const participants = order.participants || []
  const confirmedCount = Object.keys(order.deliveryConfirmations || {}).length
  const isAllDelivered =
    isSent &&
    participants.length > 0 &&
    confirmedCount >= participants.length

  const canExtendOrCancel = !isCancelled && !isSent && isExpired && !completion.isMinimumMet

  let badge = { label: 'مفتوح للتجميع', tone: 'bg-[#e6eef7] text-[#0f2942] border-[#c8daee]' }
  if (isCancelled) {
    badge = { label: 'ملغي', tone: 'bg-red-50 text-red-700 border-red-200' }
  } else if (isAllDelivered) {
    badge = { label: 'اكتملت تأكيدات التجار للاستلام', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  } else if (order.status === 'delivered') {
    badge = { label: 'أبلغ المورد عن اكتمال التسليم', tone: 'bg-amber-50 text-amber-800 border-amber-200' }
  } else if (order.status === 'shipped') {
    badge = { label: 'تم الشحن', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  } else if (order.status === 'in_progress') {
    badge = { label: 'قيد التنفيذ', tone: 'bg-sky-50 text-sky-800 border-sky-200' }
  } else if (isSent) {
    badge = { label: 'أُرسل للمورد', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' }
  } else if (canExtendOrCancel) {
    badge = { label: 'منتهي دون اكتمال', tone: 'bg-amber-50 text-amber-800 border-amber-200' }
  } else if (completion.isMinimumMet) {
    badge = { label: 'مكتمل الحد الأدنى', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
  }

  return {
    collectedQuantity,
    completion,
    isCancelled,
    isSent,
    isExpired,
    daysRemaining,
    isAllDelivered,
    canExtendOrCancel,
    selectedOffer,
    badge,
  }
}

export function getMerchantPurchaseStats(appData, merchantId) {
  const { groupOrders = [], products = [], supplierOffers = [] } = appData
  let totalPurchases = 0
  let totalRetailBenchmark = 0
  let totalQuantity = 0
  let participationCount = 0
  const orderRecords = []

  groupOrders.forEach((order) => {
    if (order.status === 'cancelled') return

    const participant = (order.participants || []).find((p) => p.merchantId === merchantId)
    if (!participant || participant.quantity <= 0) return

    participationCount += 1
    totalQuantity += participant.quantity

    const product = products.find((p) => p.id === order.productId)
    const state = getOrderComputedState(order, supplierOffers)

    // استخدام سعر العرض المختار إن وُجد، وإلا أفضل عرض مؤهل أو السعر المستهدف للمنتج
    const offerUsed = state.selectedOffer
    const unitPrice = offerUsed
      ? offerUsed.unitPrice
      : (product?.targetWholesalePrice ?? 0)
    const transportCost = offerUsed ? offerUsed.transportCost : 0

    const invoices = calculateMerchantInvoices({
      participants: order.participants,
      unitPrice,
      transportCost,
    })

    const myInvoice = invoices.breakdown.find((item) => item.merchantId === merchantId)
    const orderTotalDue = myInvoice ? myInvoice.totalDue : roundYER(unitPrice * participant.quantity)
    const retailTotal = roundYER((product?.referenceRetailPrice ?? unitPrice) * participant.quantity)
    const estimatedSaving = Math.max(0, retailTotal - orderTotalDue)

    totalPurchases += orderTotalDue
    totalRetailBenchmark += retailTotal

    orderRecords.push({
      order,
      state,
      product,
      quantity: participant.quantity,
      unitPrice,
      transportShare: myInvoice?.transportShare ?? 0,
      totalDue: orderTotalDue,
      retailTotal,
      estimatedSaving,
    })
  })

  const estimatedSavings = Math.max(0, totalRetailBenchmark - totalPurchases)

  return {
    participationCount,
    totalQuantity,
    totalPurchases,
    totalRetailBenchmark,
    estimatedSavings,
    orderRecords,
  }
}
