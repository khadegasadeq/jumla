import { calculateTotalCost, roundYER } from '../../domain/calculations'
import { getOrderComputedState } from '../merchant/merchantHelpers'

export function getAdminAnalytics(appData) {
  const {
    users = [],
    products = [],
    groupOrders = [],
    supplierOffers = [],
    messages = [],
    settings = {},
  } = appData

  const commissionRate = Number(settings.commissionRate ?? 2.5)

  const merchants = users.filter((u) => u.role === 'merchant')
  const suppliers = users.filter((u) => u.role === 'supplier')
  const pendingSuppliers = suppliers.filter((u) => u.accountStatus === 'pending_review')

  const activeProducts = products.filter((p) => p.status !== 'suspended')
  const suspendedProducts = products.filter((p) => p.status === 'suspended')

  let completedOrdersCount = 0
  let cancelledOrdersCount = 0
  let activeOrdersCount = 0
  let totalAllQuantities = 0
  let totalAllOrdersValue = 0
  let completedOrdersValue = 0
  let completedOrdersSavings = 0
  let completedCommission = 0

  const completedOrderRows = []

  groupOrders.forEach((order) => {
    const state = getOrderComputedState(order, supplierOffers)
    const product = products.find((p) => p.id === order.productId)

    if (state.isCancelled) {
      cancelledOrdersCount += 1
      return
    }

    totalAllQuantities += state.collectedQuantity

    const unitPrice = state.selectedOffer
      ? state.selectedOffer.unitPrice
      : (product?.targetWholesalePrice ?? 0)
    const transportCost = state.selectedOffer ? state.selectedOffer.transportCost : 0

    const costSummary = calculateTotalCost({
      unitPrice,
      totalQuantity: state.collectedQuantity,
      transportCost,
    })

    totalAllOrdersValue += costSummary.totalCost

    if (state.isAllDelivered) {
      completedOrdersCount += 1
      completedOrdersValue += costSummary.totalCost

      const retailTotal = roundYER(
        (product?.referenceRetailPrice ?? unitPrice) * state.collectedQuantity,
      )
      const orderSaving = Math.max(0, retailTotal - costSummary.totalCost)
      const orderCommission = roundYER((costSummary.totalCost * commissionRate) / 100)

      completedOrdersSavings += orderSaving
      completedCommission += orderCommission

      completedOrderRows.push({
        order,
        state,
        collectedQuantity: state.collectedQuantity,
        totalCost: costSummary.totalCost,
        orderSaving,
        orderCommission,
      })
    } else {
      activeOrdersCount += 1
    }
  })

  return {
    merchantsCount: merchants.length,
    suppliersCount: suppliers.length,
    pendingSuppliersCount: pendingSuppliers.length,
    productsCount: products.length,
    activeProductsCount: activeProducts.length,
    suspendedProductsCount: suspendedProducts.length,
    totalOrdersCount: groupOrders.length,
    activeOrdersCount,
    completedOrdersCount,
    cancelledOrdersCount,
    totalAllQuantities,
    totalAllOrdersValue,
    completedOrdersValue,
    completedOrdersSavings,
    completedCommission,
    commissionRate,
    completedOrderRows,
    offersCount: supplierOffers.length,
    messagesCount: messages.length,
  }
}
