import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  assessSupplierOfferAnalysis,
  buildConfirmedSupplierPrefill,
  createSupplierReviewFields,
  getBulkDiscountMention,
  getSaleTypeMention,
  validateReviewField,
} from './supplierOfferAnalysis.js'
import { PRODUCT_CATEGORIES, TAIZ_AREAS } from '../../../config/constants.js'
import { validateProductInput } from '../../../services/productValidation.js'

const offerText = 'Basmati rice, 25 kg per bag, 8000 Yemeni rials per bag, 100 bags, delivery to Taiz within two days.'
const completeAnalysis = {
  product: 'Basmati rice',
  weight: '25 kg',
  unitPrice: '8000',
  unit: 'bag',
  quantity: '100 bags',
  delivery: 'Taiz within two days',
  missingInfo: [],
  ambiguities: [],
  notes: [],
}

function markConfirmed(fields, keys) {
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, {
    ...field,
    confirmed: keys.includes(key),
    status: keys.includes(key) ? 'confirmed' : field.status,
  }]))
}

test('complete single product remains pending until supplier confirmation, then maps correctly', () => {
  const review = createSupplierReviewFields(completeAnalysis, offerText)
  assert.equal(review.price.status, 'pending')
  assert.equal(review.quantity.status, 'pending')

  const confirmed = markConfirmed(review, ['name', 'weight', 'unit', 'price', 'quantity', 'delivery'])
  const patch = buildConfirmedSupplierPrefill(confirmed, {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), completeAnalysis, offerText)
  assert.deepEqual(patch, {
    name: 'Basmati rice',
    unit: 'bag 25 kg',
    targetWholesalePrice: '8000',
    availableQuantity: '100',
    description: 'تفاصيل التوصيل: Taiz within two days',
  })
})

test('missing price stays missing and never becomes zero', () => {
  const analysis = { ...completeAnalysis, unitPrice: '' }
  const review = createSupplierReviewFields(analysis, 'Basmati rice 25 kg bag, 100 bags')
  assert.equal(review.price.status, 'missing')
  const patch = buildConfirmedSupplierPrefill(markConfirmed(review, ['name', 'unit', 'quantity']), {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, 'Basmati rice 25 kg bag, 100 bags')
  assert.equal(Object.hasOwn(patch, 'targetWholesalePrice'), false)
})

test('missing weight is not invented during transfer', () => {
  const analysis = { ...completeAnalysis, weight: '' }
  const review = createSupplierReviewFields(analysis, offerText)
  assert.equal(review.weight.status, 'missing')
  const patch = buildConfirmedSupplierPrefill(markConfirmed(review, ['name', 'unit']), {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, offerText)
  assert.equal(patch.unit, 'bag')
  assert.equal(patch.unit.includes('25'), false)
})

test('price is not ready until the supplier explicitly confirms or edits it', () => {
  const initial = createSupplierReviewFields(completeAnalysis, offerText)
  const review = { ...initial, unit: { ...initial.unit, confirmed: true, status: 'confirmed' } }
  assert.equal(review.price.confirmed, false)
  assert.equal(validateReviewField('price', review.price.value, review), '')
  const patch = buildConfirmedSupplierPrefill(review, {
    name: '', unit: 'bag', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), completeAnalysis, offerText)
  assert.equal(Object.hasOwn(patch, 'targetWholesalePrice'), false)

  const edited = { ...review, price: { ...review.price, value: '9000', confirmed: true, status: 'confirmed' } }
  const editedPatch = buildConfirmedSupplierPrefill(edited, {
    name: '', unit: 'bag', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), completeAnalysis, offerText)
  assert.equal(editedPatch.targetWholesalePrice, '9000')
})

test('quantity without a matching unit cannot be confirmed or transferred', () => {
  const analysis = { ...completeAnalysis, quantity: '100' }
  const initial = createSupplierReviewFields(analysis, offerText)
  const review = { ...initial, unit: { ...initial.unit, confirmed: true, status: 'confirmed' } }
  assert.equal(review.quantity.status, 'ambiguous')
  assert.match(validateReviewField('quantity', '100', review), /وحدة الكمية/)
  const edited = { ...review, quantity: { ...review.quantity, value: '100 bags', confirmed: true, status: 'confirmed' } }
  assert.equal(validateReviewField('quantity', '100 bags', edited), '')
})

test('supplier correction is retained in review state and can be confirmed', () => {
  const initial = createSupplierReviewFields(completeAnalysis, offerText)
  const review = { ...initial, unit: { ...initial.unit, confirmed: true, status: 'confirmed' } }
  const edited = { ...review, price: { ...review.price, value: '8200', confirmed: true, status: 'confirmed' } }
  assert.equal(edited.price.value, '8200')
  assert.equal(validateReviewField('price', edited.price.value, edited), '')
})

test('multiple products are displayed for review but never merged into a single form', () => {
  const analysis = { ...completeAnalysis, product: 'Rice and beans' }
  const source = 'Rice and beans: rice 8000 Yemeni rials; beans 5000 Yemeni rials.'
  const review = createSupplierReviewFields(analysis, source)
  const patch = buildConfirmedSupplierPrefill(markConfirmed(review, ['name', 'unit', 'price', 'quantity']), {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, source)
  assert.deepEqual(patch, {})
})

test('conflicting prices stay flagged and require a supplier correction before transfer', () => {
  const analysis = { ...completeAnalysis, unitPrice: '', ambiguities: ['Conflicting prices: 8000 and 9000 Yemeni rials'] }
  const initial = createSupplierReviewFields(analysis, 'Basmati rice, 8000 Yemeni rials or 9000 Yemeni rials per bag')
  const review = { ...initial, unit: { ...initial.unit, confirmed: true, status: 'confirmed' } }
  assert.equal(review.price.status, 'ambiguous')
  assert.equal(review.price.confirmed, false)
  assert.match(validateReviewField('price', '8000', review), /^$/)
  const unconfirmedPatch = buildConfirmedSupplierPrefill(review, {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, 'Basmati rice, 8000 Yemeni rials or 9000 Yemeni rials per bag')
  assert.equal(Object.hasOwn(unconfirmedPatch, 'targetWholesalePrice'), false)
})

test('reference rice offer keeps the base price and quantity usable despite unknown discount and delivery cost', () => {
  const source = 'يتوفر لدينا أرز بسمتي هندي درجة أولى، وزن الكيس 40 كجم، سعر الكيس 52,000 ريال يمني. الكمية المتاحة حاليًا 80 كيسًا، والبيع بالجملة. التوصيل متاح داخل مدينة تعز، وتحدد تكلفته حسب المنطقة والكمية المطلوبة. يوجد خصم للكميات الكبيرة، يرجى التواصل لتحديد السعر النهائي.'
  const analysis = {
    product: 'أرز بسمتي هندي درجة أولى', weight: '40 كجم', unitPrice: '52000', unit: 'كيس',
    quantity: '80 كيسًا', delivery: 'متاح داخل مدينة تعز',
    missingInfo: ['تكلفة التوصيل غير محددة', 'سعر الخصم غير محدد', 'الحد الأدنى للطلب غير مذكور', 'سعر التجزئة المرجعي غير مذكور'],
    ambiguities: ['سعر الخصم غير محدد', 'تكلفة التوصيل غير محددة'],
    notes: ['خصم الكميات الكبيرة موجود لكن قيمته غير محددة.'],
  }
  const review = createSupplierReviewFields(analysis, source)
  const assessment = assessSupplierOfferAnalysis(analysis, source)
  assert.equal(assessment.priceIsAmbiguous, false)
  assert.equal(assessment.quantityUnitUnclear, false)
  assert.equal(review.price.status, 'pending')
  assert.equal(review.quantity.status, 'pending')
  assert.equal(getSaleTypeMention(source), 'جملة')

  const confirmed = markConfirmed(review, ['name', 'weight', 'unit', 'price', 'quantity', 'delivery'])
  const patch = buildConfirmedSupplierPrefill(confirmed, {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, source)
  assert.equal(patch.name, 'أرز بسمتي هندي درجة أولى')
  assert.equal(patch.unit, 'كيس 40 كجم')
  assert.equal(patch.targetWholesalePrice, '52000')
  assert.equal(patch.availableQuantity, '80')
  assert.equal(patch.description, 'تفاصيل التوصيل: التوصيل متاح داخل مدينة تعز، وتحدد تكلفته حسب المنطقة والكمية المطلوبة')
})

test('Arabic source evidence repairs wrong model unit and missing price/quantity without coupling delivery ambiguity', () => {
  const source = 'يتوفر لدينا أرز بسمتي هندي درجة أولى، وزن الكيس 40 كجم، سعر الكيس 52,000 ريال يمني. الكمية المتاحة حاليًا 80 كيسًا، والبيع بالجملة. التوصيل متاح داخل مدينة تعز، وتحدد تكلفته حسب المنطقة والكمية المطلوبة. يوجد خصم للكميات الكبيرة، يرجى التواصل لتحديد السعر النهائي.'
  const analysis = {
    product: 'أرز بسمتي هندي درجة أولى', weight: '', unitPrice: '', unit: 'بالجملة',
    quantity: '', delivery: '',
    missingInfo: ['تكلفة التوصيل غير محددة', 'سعر الخصم غير محدد'],
    ambiguities: ['تكلفة التوصيل غير محددة حسب المنطقة والكمية المطلوبة', 'سعر الخصم غير محدد'],
    notes: ['البيع بالجملة'],
  }
  const review = createSupplierReviewFields(analysis, source)
  const assessment = assessSupplierOfferAnalysis(analysis, source)
  assert.equal(review.weight.value, '40 كجم')
  assert.equal(review.unit.value, 'كيس')
  assert.equal(review.quantity.value, '80 كيسًا')
  assert.equal(review.price.value, '52000')
  assert.match(review.delivery.value, /التوصيل متاح داخل مدينة تعز/)
  assert.equal(review.unit.status, 'pending')
  assert.equal(review.quantity.status, 'pending')
  assert.equal(review.price.status, 'pending')
  assert.equal(assessment.quantityUnitUnclear, false)
  assert.equal(assessment.priceIsAmbiguous, false)
  assert.equal(getSaleTypeMention(source), 'جملة')
  assert.match(getBulkDiscountMention(source), /يوجد خصم.*قيمته غير محددة/)
  assert.doesNotMatch(getBulkDiscountMention('خصم 10٪ للكميات الكبيرة'), /غير محددة/)

  const confirmed = markConfirmed(review, ['name', 'weight', 'unit', 'price', 'quantity', 'delivery'])
  const patch = buildConfirmedSupplierPrefill(confirmed, {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, source)
  assert.equal(patch.name, 'أرز بسمتي هندي درجة أولى')
  assert.equal(patch.unit, 'كيس 40 كجم')
  assert.equal(patch.targetWholesalePrice, '52000')
  assert.equal(patch.availableQuantity, '80')
  assert.match(patch.description, /تحدد تكلفته حسب المنطقة والكمية المطلوبة/)
})

test('missing quantity and price remain empty instead of becoming zero', () => {
  const analysis = { ...completeAnalysis, unitPrice: '', quantity: '', missingInfo: ['السعر والكمية غير مذكورين'] }
  const review = createSupplierReviewFields(analysis, 'Basmati rice, 25 kg per bag')
  assert.equal(review.price.status, 'missing')
  assert.equal(review.quantity.status, 'missing')
  const patch = buildConfirmedSupplierPrefill(markConfirmed(review, ['name', 'unit', 'price', 'quantity']), {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, 'Basmati rice, 25 kg per bag')
  assert.equal(Object.hasOwn(patch, 'targetWholesalePrice'), false)
  assert.equal(Object.hasOwn(patch, 'availableQuantity'), false)
})

test('two base prices for the same product and unit are flagged as a conflict', () => {
  const source = 'أرز بسمتي، 52,000 ريال يمني للكيس أو 50,000 ريال يمني للكيس.'
  const analysis = { ...completeAnalysis, product: 'أرز بسمتي', unit: 'كيس', unitPrice: '', ambiguities: ['يوجد سعران أساسيان متعارضان للمنتج نفسه'] }
  const review = createSupplierReviewFields(analysis, source)
  assert.equal(review.price.status, 'ambiguous')
  assert.equal(review.price.confirmed, false)
})

test('different product weights and units are blocked from being combined', () => {
  const source = 'Multiple products: rice 40 kg per bag and oil 1 liter per carton.'
  const analysis = { ...completeAnalysis, product: 'Rice, oil', weight: '40 kg / 1 liter', unit: 'bag / carton' }
  const review = createSupplierReviewFields(analysis, source)
  const patch = buildConfirmedSupplierPrefill(markConfirmed(review, ['name', 'weight', 'unit', 'price', 'quantity']), {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, source)
  assert.deepEqual(patch, {})
})

test('delivery cost missing is shown separately and does not make confirmed quantity ambiguous', () => {
  const analysis = { ...completeAnalysis, missingInfo: ['تكلفة التوصيل غير محددة'], delivery: 'التوصيل متاح داخل مدينة تعز' }
  const review = createSupplierReviewFields(analysis, 'Basmati rice 25 kg bag, 8000 Yemeni rials per bag, 100 bags; delivery cost is not set')
  assert.equal(review.quantity.status, 'pending')
  assert.equal(review.price.status, 'pending')
})

test('missing delivery details do not block independently confirmed product data', () => {
  const analysis = { ...completeAnalysis, delivery: '', missingInfo: ['معلومات التوصيل غير مذكورة'] }
  const review = createSupplierReviewFields(analysis, 'Basmati rice 25 kg per bag, 8000 Yemeni rials per bag, 100 bags')
  assert.equal(review.delivery.status, 'missing')
  const patch = buildConfirmedSupplierPrefill(markConfirmed(review, ['name', 'unit', 'price', 'quantity']), {
    name: '', unit: '', targetWholesalePrice: '', availableQuantity: '', description: '',
  }, new Set(), analysis, 'Basmati rice 25 kg per bag, 8000 Yemeni rials per bag, 100 bags')
  assert.equal(patch.targetWholesalePrice, '8000')
  assert.equal(patch.availableQuantity, '100')
  assert.equal(Object.hasOwn(patch, 'description'), false)
})

test('invalid negative AI numbers are classified as ambiguous, not transferable', () => {
  const analysis = { ...completeAnalysis, unitPrice: '-8000', quantity: '-100 bags' }
  const review = createSupplierReviewFields(analysis, offerText)
  assert.equal(review.price.status, 'ambiguous')
  assert.equal(review.quantity.status, 'ambiguous')
  assert.ok(validateReviewField('price', '-8000', review))
  assert.ok(validateReviewField('quantity', '-100 bags', review))
})

test('sale type is not accepted or transferred as the sales unit', () => {
  const analysis = { ...completeAnalysis, unit: 'bag wholesale' }
  const review = createSupplierReviewFields(analysis, 'Basmati rice 25 kg bag, 8000 Yemeni rials per bag; wholesale')
  assert.equal(review.unit.status, 'ambiguous')
  assert.match(validateReviewField('unit', 'bag wholesale', review), /افصل نوع البيع/)
  assert.ok(validateReviewField('unit', 'unknown-packaging', review))
  assert.equal(getSaleTypeMention('البيع بالجملة'), 'جملة')
})

test('existing supplier-entered form values are never overwritten', () => {
  const review = markConfirmed(createSupplierReviewFields(completeAnalysis, offerText), ['name', 'unit', 'price', 'quantity'])
  const existing = {
    name: 'Manual rice', unit: 'bag 10 kg', targetWholesalePrice: '7000', availableQuantity: '50', description: 'Manual note',
  }
  const patch = buildConfirmedSupplierPrefill(review, existing, new Set(), completeAnalysis, offerText)
  assert.deepEqual(patch, {})
})

test('service validation rejects missing, fractional, negative, excessive minimum, and invalid-area values', () => {
  const base = {
    name: 'Rice', category: PRODUCT_CATEGORIES[0], unit: 'bag', targetWholesalePrice: '8000',
    referenceRetailPrice: '9000', availableQuantity: '100', minGroupQuantity: '25', transportCost: '100',
    deliveryAreas: [TAIZ_AREAS[0]],
  }
  assert.deepEqual(validateProductInput(base), {})
  const invalid = validateProductInput({
    ...base, targetWholesalePrice: '', referenceRetailPrice: '', availableQuantity: '2',
    minGroupQuantity: '3', transportCost: '-1', deliveryAreas: [],
  })
  for (const field of ['targetWholesalePrice', 'referenceRetailPrice', 'minGroupQuantity', 'transportCost', 'deliveryAreas']) {
    assert.ok(invalid[field], `expected a field error for ${field}`)
  }
  assert.ok(validateProductInput({ ...base, availableQuantity: '2.5' }).availableQuantity)
  for (const field of ['name', 'category', 'unit', 'targetWholesalePrice', 'referenceRetailPrice', 'availableQuantity', 'minGroupQuantity', 'transportCost', 'deliveryAreas']) {
    assert.ok(validateProductInput({ ...base, [field]: '' })[field], `expected required-field error for ${field}`)
  }
})

test('analysis and prefill handlers do not save; only explicit form submission invokes saving', () => {
  const source = readFileSync(new URL('./SupplierProductsPage.jsx', import.meta.url), 'utf8')
  const analyzeHandler = source.match(/async function handleAnalyzeOffer\(\) \{([\s\S]*?)\n\s{2}\}/)?.[1] || ''
  const applyHandler = source.match(/function applyOfferAnalysis\(\) \{([\s\S]*?)\n\s{2}\}/)?.[1] || ''
  const submitHandler = source.match(/async function handleSubmit\(event\) \{([\s\S]*?)\n\s{2}\}/)?.[1] || ''
  assert.ok(analyzeHandler)
  assert.ok(applyHandler)
  assert.doesNotMatch(analyzeHandler, /onSaveProduct|saveProduct\(/)
  assert.doesNotMatch(applyHandler, /onSaveProduct|saveProduct\(/)
  assert.match(submitHandler, /await onSaveProduct\(/)
})

test('product service validates before insert and update requests', () => {
  const source = readFileSync(new URL('../../../services/productService.js', import.meta.url), 'utf8')
  const validationPosition = source.indexOf('validateProductInput(')
  const updatePosition = source.indexOf('.update(productData)', validationPosition)
  const insertPosition = source.indexOf('.insert({', validationPosition)
  assert.ok(validationPosition >= 0)
  assert.ok(updatePosition > validationPosition)
  assert.ok(insertPosition > validationPosition)
})

test('field-level error rendering is wired for each required product field', () => {
  const source = readFileSync(new URL('./SupplierProductsPage.jsx', import.meta.url), 'utf8')
  for (const field of [
    'name', 'category', 'unit', 'targetWholesalePrice', 'referenceRetailPrice',
    'availableQuantity', 'minGroupQuantity', 'transportCost', 'deliveryAreas',
  ]) {
    assert.match(source, new RegExp(`fieldError\\('${field}'\\)`), `expected visible error for ${field}`)
  }
})
