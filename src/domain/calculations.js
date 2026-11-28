/**
 * دوال الحساب الدقيقة لمنصة «جملة» بالريال اليمني (ر.ي).
 * تعتمد المنصة على أعداد صحيحة للريال اليمني عند توزيع التكاليف
 * مع معالجة فروقات التقريب بطريقة الباقي الأكبر لضمان تطابق المجموع.
 */

/**
 * تحويل القيمة إلى رقم صالح غير سالب.
 * @param {unknown} value
 * @returns {number}
 */
function toNonNegativeNumber(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return 0
  return num
}

/**
 * تقريب مبلغ بالريال اليمني إلى أقرب عدد صحيح.
 * @param {number} amount
 * @returns {number}
 */
export function roundYER(amount) {
  return Math.round(toNonNegativeNumber(amount))
}

/**
 * تنسيق المبلغ بالريال اليمني للعرض.
 * @param {number} amount
 * @returns {string}
 */
export function formatYER(amount) {
  const rounded = roundYER(amount)
  return `${rounded.toLocaleString('ar-YE')} ر.ي`
}

/**
 * حساب إجمالي الكمية المجمعة من مساهمات التجار في الطلب الجماعي.
 * @param {Array<{ quantity?: number, qty?: number } | number>} contributions
 * @returns {number}
 */
export function calculateTotalCollectedQuantity(contributions = []) {
  if (!Array.isArray(contributions)) return 0

  return contributions.reduce((total, item) => {
    if (typeof item === 'number') {
      return total + toNonNegativeNumber(item)
    }
    const qty = item?.quantity ?? item?.qty ?? 0
    return total + toNonNegativeNumber(qty)
  }, 0)
}

/**
 * حساب نسبة اكتمال الحد الأدنى للطلب الجماعي.
 * @param {number} collectedQuantity الكمية المجمعة حالياً
 * @param {number} minimumQuantity الحد الأدنى المطلوب
 * @returns {{
 *   collectedQuantity: number,
 *   minimumQuantity: number,
 *   percentage: number,
 *   uncappedPercentage: number,
 *   remainingQuantity: number,
 *   isMinimumMet: boolean
 * }}
 */
export function calculateMinimumCompletion(collectedQuantity, minimumQuantity) {
  const collected = toNonNegativeNumber(collectedQuantity)
  const minimum = toNonNegativeNumber(minimumQuantity)

  if (minimum === 0) {
    return {
      collectedQuantity: collected,
      minimumQuantity: 0,
      percentage: collected > 0 ? 100 : 0,
      uncappedPercentage: collected > 0 ? 100 : 0,
      remainingQuantity: 0,
      isMinimumMet: collected > 0,
    }
  }

  const rawPercentage = (collected / minimum) * 100
  const uncappedPercentage = Math.round(rawPercentage * 10) / 10
  const percentage = Math.min(100, uncappedPercentage)
  const remainingQuantity = Math.max(0, minimum - collected)

  return {
    collectedQuantity: collected,
    minimumQuantity: minimum,
    percentage,
    uncappedPercentage,
    remainingQuantity,
    isMinimumMet: collected >= minimum,
  }
}

/**
 * تطبيع اسم المنطقة للمقارنة.
 * @param {string} area
 * @returns {string}
 */
function normalizeArea(area) {
  return String(area ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * التحقق من أهلية المورد لتنفيذ الطلب الجماعي وفق ثلاثة شروط:
 * 1. تحقيق الحد الأدنى للكمية لدى المورد.
 * 2. توفر الكمية المطلوبة في مخزون المورد.
 * 3. تغطية منطقة توصيل الطلب.
 *
 * @param {object} params
 * @param {object} params.offer عرض المورد (minQuantity, availableQuantity, deliveryAreas)
 * @param {number} params.collectedQuantity إجمالي الكمية المجمعة للطلب
 * @param {string} params.deliveryArea منطقة التوصيل المطلوبة للطلب
 * @returns {{
 *   eligible: boolean,
 *   checks: {
 *     meetsMinimum: boolean,
 *     hasAvailableQuantity: boolean,
 *     coversDeliveryArea: boolean
 *   },
 *   reasons: string[]
 * }}
 */
export function checkSupplierEligibility({ offer, collectedQuantity, deliveryArea }) {
  const collected = toNonNegativeNumber(collectedQuantity)
  const minQuantity = toNonNegativeNumber(offer?.minQuantity ?? offer?.minimumQuantity ?? 0)
  const availableQuantity = toNonNegativeNumber(offer?.availableQuantity ?? 0)

  const targetArea = normalizeArea(deliveryArea)
  const deliveryAreas = Array.isArray(offer?.deliveryAreas)
    ? offer.deliveryAreas.map(normalizeArea).filter(Boolean)
    : []

  const meetsMinimum = collected > 0 && collected >= minQuantity
  const hasAvailableQuantity = collected > 0 && availableQuantity >= collected
  const coversDeliveryArea =
    targetArea.length > 0 &&
    (deliveryAreas.includes('كل مناطق تعز') ||
      deliveryAreas.includes('جميع مناطق تعز') ||
      deliveryAreas.includes(targetArea))

  const reasons = []

  if (collected === 0) {
    reasons.push('لا توجد كمية مجمعة في الطلب بعد.')
  } else if (!meetsMinimum) {
    reasons.push(
      `الكمية المجمعة (${collected}) أقل من الحد الأدنى المطلوب لدى المورد (${minQuantity}).`,
    )
  }

  if (collected > 0 && !hasAvailableQuantity) {
    reasons.push(
      `الكمية المتاحة لدى المورد (${availableQuantity}) لا تكفي لتغطية الكمية المجمعة (${collected}).`,
    )
  }

  if (!coversDeliveryArea) {
    reasons.push(
      targetArea
        ? `المورد لا يغطي التوصيل إلى منطقة «${targetArea}».`
        : 'منطقة التوصيل غير محددة في الطلب.',
    )
  }

  return {
    eligible: meetsMinimum && hasAvailableQuantity && coversDeliveryArea,
    checks: {
      meetsMinimum,
      hasAvailableQuantity,
      coversDeliveryArea,
    },
    reasons,
  }
}

/**
 * حساب إجمالي التكلفة = (سعر الوحدة × إجمالي الكمية) + تكلفة النقل.
 * @param {object} params
 * @param {number} params.unitPrice سعر الوحدة بالريال اليمني
 * @param {number} params.totalQuantity إجمالي الكمية
 * @param {number} [params.transportCost=0] تكلفة النقل بالريال اليمني
 * @returns {{
 *   unitPrice: number,
 *   totalQuantity: number,
 *   goodsCost: number,
 *   transportCost: number,
 *   totalCost: number
 * }}
 */
export function calculateTotalCost({ unitPrice, totalQuantity, transportCost = 0 }) {
  const safeUnitPrice = toNonNegativeNumber(unitPrice)
  const safeTotalQuantity = toNonNegativeNumber(totalQuantity)
  const safeTransportCost = roundYER(transportCost)
  const goodsCost = roundYER(safeUnitPrice * safeTotalQuantity)
  const totalCost = goodsCost + safeTransportCost

  return {
    unitPrice: safeUnitPrice,
    totalQuantity: safeTotalQuantity,
    goodsCost,
    transportCost: safeTransportCost,
    totalCost,
  }
}

/**
 * توزيع تكلفة النقل بين التجار حسب نسبة كمية كل تاجر،
 * مع معالجة فروقات التقريب بطريقة الباقي الأكبر (Hamilton)
 * بحيث يساوي مجموع حصص التجار تكلفة النقل الكلية تماماً.
 *
 * @param {Array<{ merchantId: string, merchantName?: string, quantity: number }>} participants
 * @param {number} transportCost
 * @returns {{
 *   totalQuantity: number,
 *   transportCost: number,
 *   allocations: Array<{
 *     merchantId: string,
 *     merchantName: string,
 *     quantity: number,
 *     shareRatio: number,
 *     exactShare: number,
 *     transportShare: number
 *   }>,
 *   allocatedSum: number
 * }}
 */
export function distributeTransportCost(participants = [], transportCost = 0) {
  const safeTransportCost = roundYER(transportCost)

  if (!Array.isArray(participants) || participants.length === 0) {
    return {
      totalQuantity: 0,
      transportCost: safeTransportCost,
      allocations: [],
      allocatedSum: 0,
    }
  }

  const normalized = participants.map((participant, index) => ({
    index,
    merchantId: participant?.merchantId ?? `merchant-${index + 1}`,
    merchantName: participant?.merchantName ?? '',
    quantity: toNonNegativeNumber(participant?.quantity ?? participant?.qty ?? 0),
  }))

  const totalQuantity = calculateTotalCollectedQuantity(normalized)

  if (totalQuantity === 0 || safeTransportCost === 0) {
    return {
      totalQuantity,
      transportCost: safeTransportCost,
      allocations: normalized.map((item) => ({
        merchantId: item.merchantId,
        merchantName: item.merchantName,
        quantity: item.quantity,
        shareRatio: totalQuantity > 0 ? item.quantity / totalQuantity : 0,
        exactShare: 0,
        transportShare: 0,
      })),
      allocatedSum: 0,
    }
  }

  const baseAllocations = normalized.map((item) => {
    const shareRatio = item.quantity / totalQuantity
    const exactShare = (safeTransportCost * item.quantity) / totalQuantity
    const floored = Math.floor(exactShare)
    return {
      ...item,
      shareRatio,
      exactShare,
      transportShare: floored,
      fraction: exactShare - floored,
    }
  })

  const flooredSum = baseAllocations.reduce((sum, item) => sum + item.transportShare, 0)
  let remainder = safeTransportCost - flooredSum

  // ترتيب تنازلي حسب الكسر المتبقي ثم الكمية الأكبر لضمان عدالة توزيع فرق التقريب
  const rankedIndices = [...baseAllocations]
    .filter((item) => item.quantity > 0)
    .sort((a, b) => {
      if (b.fraction !== a.fraction) return b.fraction - a.fraction
      if (b.quantity !== a.quantity) return b.quantity - a.quantity
      return a.index - b.index
    })
    .map((item) => item.index)

  let cursor = 0
  while (remainder > 0 && rankedIndices.length > 0) {
    const targetIndex = rankedIndices[cursor % rankedIndices.length]
    baseAllocations[targetIndex].transportShare += 1
    remainder -= 1
    cursor += 1
  }

  const allocations = baseAllocations.map((item) => ({
    merchantId: item.merchantId,
    merchantName: item.merchantName,
    quantity: item.quantity,
    shareRatio: item.shareRatio,
    exactShare: item.exactShare,
    transportShare: item.transportShare,
  }))

  const allocatedSum = allocations.reduce((sum, item) => sum + item.transportShare, 0)

  return {
    totalQuantity,
    transportCost: safeTransportCost,
    allocations,
    allocatedSum,
  }
}

/**
 * حساب الفاتورة التفصيلية لكل تاجر (قيمة البضاعة + حصته من النقل).
 * @param {object} params
 * @param {Array<{ merchantId: string, merchantName?: string, quantity: number }>} params.participants
 * @param {number} params.unitPrice
 * @param {number} [params.transportCost=0]
 * @returns {{
 *   summary: ReturnType<typeof calculateTotalCost>,
 *   breakdown: Array<{
 *     merchantId: string,
 *     merchantName: string,
 *     quantity: number,
 *     shareRatio: number,
 *     goodsCost: number,
 *     transportShare: number,
 *     totalDue: number
 *   }>
 * }}
 */
export function calculateMerchantInvoices({ participants = [], unitPrice, transportCost = 0 }) {
  const distribution = distributeTransportCost(participants, transportCost)
  const summary = calculateTotalCost({
    unitPrice,
    totalQuantity: distribution.totalQuantity,
    transportCost: distribution.transportCost,
  })

  const breakdown = distribution.allocations.map((item) => {
    const goodsCost = roundYER(toNonNegativeNumber(unitPrice) * item.quantity)
    return {
      merchantId: item.merchantId,
      merchantName: item.merchantName,
      quantity: item.quantity,
      shareRatio: item.shareRatio,
      goodsCost,
      transportShare: item.transportShare,
      totalDue: goodsCost + item.transportShare,
    }
  })

  return {
    summary,
    breakdown,
  }
}
