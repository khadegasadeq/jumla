import { PRODUCT_CATEGORIES, TAIZ_AREAS, ALL_TAIZ_AREAS_LABEL } from '../config/constants.js'

function numberFrom(value) {
  if (typeof value === 'string' && !value.trim()) return Number.NaN
  if (value === null || value === undefined) return Number.NaN
  return Number(value)
}

export function validateProductInput(product) {
  const errors = {}
  const wholesale = numberFrom(product.targetWholesalePrice)
  const retail = numberFrom(product.referenceRetailPrice)
  const available = numberFrom(product.availableQuantity)
  const minimum = numberFrom(product.minGroupQuantity)
  const transport = numberFrom(product.transportCost)
  const areas = Array.isArray(product.deliveryAreas) ? product.deliveryAreas : []
  const validAreas = areas.length > 0 && (
    areas.includes(ALL_TAIZ_AREAS_LABEL)
      ? areas.length === 1
      : areas.every((area) => TAIZ_AREAS.includes(area))
  )

  if (!String(product.name || '').trim()) errors.name = 'اسم المنتج مطلوب.'
  if (!PRODUCT_CATEGORIES.includes(product.category)) errors.category = 'اختر فئة المنتج.'
  if (!String(product.unit || '').trim()) errors.unit = 'وحدة البيع مطلوبة.'
  if (!Number.isSafeInteger(wholesale) || wholesale <= 0) {
    errors.targetWholesalePrice = 'يجب أن يكون سعر الجملة عدداً صحيحاً أكبر من صفر.'
  }
  if (!Number.isSafeInteger(retail) || retail <= 0) {
    errors.referenceRetailPrice = 'أدخل سعر التجزئة المرجعي؛ قاعدة البيانات تشترط قيمة لا تقل عن سعر الجملة.'
  } else if (Number.isSafeInteger(wholesale) && retail < wholesale) {
    errors.referenceRetailPrice = 'يجب ألا يقل سعر التجزئة المرجعي عن سعر الجملة.'
  }
  if (!Number.isSafeInteger(available) || available <= 0) {
    errors.availableQuantity = 'يجب أن تكون الكمية المتاحة عدداً صحيحاً موجباً.'
  }
  if (!Number.isSafeInteger(minimum) || minimum <= 0) {
    errors.minGroupQuantity = 'يجب أن يكون الحد الأدنى عدداً صحيحاً موجباً.'
  } else if (Number.isSafeInteger(available) && minimum > available) {
    errors.minGroupQuantity = 'لا يمكن أن يتجاوز الحد الأدنى الكمية المتاحة.'
  }
  if (!Number.isSafeInteger(transport) || transport < 0) {
    errors.transportCost = 'أدخل تكلفة نقل صحيحة غير سالبة، أو 0 إذا لم توجد تكلفة.'
  }
  if (!validAreas) errors.deliveryAreas = 'حدد منطقة توصيل صحيحة واحدة على الأقل في تعز.'

  return errors
}

export class ProductValidationError extends Error {
  constructor(fieldErrors) {
    super(Object.values(fieldErrors)[0] || 'بيانات المنتج غير صالحة.')
    this.name = 'ProductValidationError'
    this.fieldErrors = fieldErrors
  }
}
