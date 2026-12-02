import {
  calculateTotalCollectedQuantity,
  calculateTotalCost,
  roundYER,
} from '../../domain/calculations'

export const SUPPLIER_STAGES = [
  { key: 'sent_to_supplier', label: 'أُرسل للمورد' },
  { key: 'in_progress', label: 'قيد التنفيذ' },
  { key: 'shipped', label: 'تم الشحن / التوصيل' },
]

export function normalizeSupplierStage(orderStatus) {
  if (orderStatus === 'delivered' || orderStatus === 'completed' || orderStatus === 'shipped') {
    return 'shipped'
  }
  if (orderStatus === 'in_progress') {
    return 'in_progress'
  }
  return 'sent_to_supplier'
}

export function getNextSupplierStage(currentStatus) {
  const stage = normalizeSupplierStage(currentStatus)
  if (stage === 'sent_to_supplier') {
    return { key: 'in_progress', label: 'قيد التنفيذ', actionLabel: 'بدء التنفيذ (قيد التنفيذ)' }
  }
  if (stage === 'in_progress') {
    return { key: 'shipped', label: 'تم الشحن / التوصيل', actionLabel: 'تأكيد الشحن والتوصيل' }
  }
  return null
}

export function getSupplierAssignedOrders(appData, supplierId) {
  const { groupOrders = [], supplierOffers = [] } = appData

  return groupOrders
    .filter((order) => order.status !== 'cancelled' && Boolean(order.selectedOfferId))
    .map((order) => {
      const offer = supplierOffers.find((item) => item.id === order.selectedOfferId)
      if (!offer || offer.supplierId !== supplierId) return null

      const collectedQuantity = calculateTotalCollectedQuantity(order.participants)
      const costSummary = calculateTotalCost({
        unitPrice: offer.unitPrice,
        totalQuantity: collectedQuantity,
        transportCost: offer.transportCost,
      })

      return {
        order,
        offer,
        collectedQuantity,
        costSummary,
        stage: normalizeSupplierStage(order.status),
        nextStage: getNextSupplierStage(order.status),
      }
    })
    .filter(Boolean)
}

export function getSupplierDashboardMetrics(
  appData,
  supplierId,
  preloadedAssignedOrders = null,
) {
  const myProducts = (appData.products || []).filter((p) => p.supplierId === supplierId)
  const assignedOrders = Array.isArray(preloadedAssignedOrders)
    ? preloadedAssignedOrders
    : getSupplierAssignedOrders(appData, supplierId)
  const commissionRate = Number(appData.settings?.commissionRate ?? 2.5)

  const inProgressOrders = assignedOrders.filter(
    (entry) => entry.stage === 'sent_to_supplier' || entry.stage === 'in_progress',
  )

  const totalSales = assignedOrders.reduce(
    (sum, entry) => sum + entry.costSummary.totalCost,
    0,
  )

  const totalGoodsSales = assignedOrders.reduce(
    (sum, entry) => sum + entry.costSummary.goodsCost,
    0,
  )

  // صافي الربح التقديري للمورد (هامش جملة تقديري 12% مطروحاً منه عمولة المنصة)
  const grossMarginRate = 0.12
  const netRate = Math.max(0, grossMarginRate - commissionRate / 100)
  const estimatedProfit = roundYER(totalGoodsSales * netRate)

  return {
    productsCount: myProducts.length,
    incomingOrdersCount: assignedOrders.length,
    inProgressCount: inProgressOrders.length,
    totalSales,
    estimatedProfit,
    assignedOrders,
    myProducts,
  }
}
