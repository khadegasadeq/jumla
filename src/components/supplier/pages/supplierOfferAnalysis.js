const PRICE_PATTERN = /([0-9٠-٩][0-9٠-٩,٬٫.\s]{0,18})(?:\s*(ألف|الف|مليون))?\s*(?:ر\.?\s*ي|ريال(?:\s*يمني)?)/giu

function normalizeDigits(value) {
  return String(value)
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 1776))
}

function parsePositiveValue(value) {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null
  }
  if (typeof value !== 'string' || !value.trim()) return null

  const normalized = normalizeDigits(value)
  if (/[-−]\s*\d/.test(normalized)) return null
  const tokens = normalized.match(/\d+(?:[.,٬٫]\d+)*(?:\s*(?:ألف|الف|مليون))?/giu) || []
  if (tokens.length !== 1) return null

  const token = tokens[0].trim()
  const multiplier = /مليون/i.test(token) ? 1_000_000 : /ألف|الف/i.test(token) ? 1_000 : 1
  let numericPart = token.replace(/\s*(?:ألف|الف|مليون)/i, '').replace(/\u066c/g, '')
  numericPart = numericPart.replace(/\u066b/g, '.')

  if (/\.\d{3}$/.test(numericPart)) return null
  if (/[,٬]\d{3}(?:[,٬]\d{3})*$/.test(numericPart)) {
    numericPart = numericPart.replace(/[,٬]/g, '')
  } else if (numericPart.includes(',')) {
    return null
  }

  const number = Number(numericPart) * multiplier
  return Number.isSafeInteger(number) && number > 0 ? number : null
}

function canonicalSaleUnit(value) {
  const text = normalizeDigits(value || '').toLowerCase()
  const units = [
    ['bag', /كيس|أكياس|شوال|جوال|\bbags?\b/],
    ['carton', /كرتون|\bcartons?\b/],
    ['box', /صندوق|علبة|عبوة|زجاجة|قنينة|\bbox(?:es)?\b|\bbottle\b|\bpack\b/],
    ['piece', /حبة|قطعة|وحدة|\bpieces?\b|\bunits?\b/],
    ['kg', /كيلو(?:\s*(?:غرام|جرام))?|كيلوجرام|كجم|كغ|\bkg\b/],
    ['g', /جرام|غرام|جم|\bgrams?\b|\bg\b/],
    ['ton', /طن|\btons?\b/],
    ['liter', /لتر|ليتر|\bliters?\b|\blitres?\b/],
    ['ml', /ملليلتر|مل|\bml\b/],
  ]
  return units.find(([, pattern]) => pattern.test(text))?.[0] || null
}

function getExplicitPrices(text) {
  PRICE_PATTERN.lastIndex = 0
  const values = []
  for (const match of String(text || '').matchAll(PRICE_PATTERN)) {
    const precedingText = String(text || '').slice(Math.max(0, match.index - 55), match.index)
    if (/خصم|تخفيض|discount|rebate/i.test(precedingText) || isDeliveryCostNotice(precedingText)) continue
    const amount = parsePositiveValue(`${match[1]} ${match[2] || ''}`)
    if (amount !== null && !values.includes(amount)) values.push(amount)
  }
  return values
}

function getExplicitBasePrice(text) {
  const prices = getExplicitPrices(text)
  return prices.length === 1 && hasExplicitYemeniRial(text) && !hasOtherCurrency(text)
    ? prices[0]
    : null
}

function getExplicitQuantity(text) {
  const match = String(text || '').match(/الكمية\s+(?:المتاحة|الموجودة|المتوفرة)(?:\s+(?:حالياً|حاليًا))?\s*[:：]?\s*([0-9٠-٩۰-۹][0-9٠-٩۰-۹,٬]*)\s*(كيس(?:\p{M}*ا)?|أكياس|شوال(?:ات)?|جوال(?:ات)?|كرتون(?:ات)?|علب|صندوق|صناديق|حبة|حبات|قطعة|قطع)/iu)
  if (!match) return null
  const quantity = parsePositiveValue(match[1])
  const unit = canonicalSaleUnit(match[2])
  return quantity && unit ? { value: `${match[1]} ${match[2]}`, quantity, unit } : null
}

function getExplicitSaleUnit(text) {
  const source = String(text || '')
  const mentions = []
  const patterns = [
    /(?:سعر|ثمن)\s+(?:ال)?(كيس(?:\p{M}*ا)?|أكياس|شوال(?:ات)?|جوال(?:ات)?|كرتون(?:ات)?|علب|صندوق|صناديق|حبة|حبات|قطعة|قطع)/giu,
  ]
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const unit = canonicalSaleUnit(match[1])
      if (unit) mentions.push(unit)
    }
  }
  const quantityEvidence = getExplicitQuantity(source)
  if (quantityEvidence) mentions.push(quantityEvidence.unit)
  const unique = [...new Set(mentions)]
  if (unique.length !== 1) return unique.length > 1 ? { value: '', unit: null, ambiguous: true } : null
  const labels = { bag: 'كيس', carton: 'كرتون', box: 'عبوة', piece: 'قطعة' }
  return { value: labels[unique[0]] || unique[0], unit: unique[0], ambiguous: false }
}

function getExplicitWeight(text) {
  const match = String(text || '').match(/وزن\s+(?:ال\p{L}+\s*)?([0-9٠-٩۰-۹]+\s*(?:كجم|كغ|كيلوجرام|كيلو(?:غرام|جرام)?|جم|غرام|جرام|kg|g))/iu)
  return match?.[1]?.trim() || ''
}

function getExplicitDelivery(text) {
  return String(text || '').match(/(?:التوصيل|التسليم)\s*[^.!؟\n]*/u)?.[0]?.trim() || ''
}

export function getBulkDiscountMention(text) {
  const source = String(text || '')
  if (!isDiscountNotice(source)) return ''
  const explicitDiscountAmount = /(?:خصم|تخفيض|discount|rebate)[^.!؟\n]{0,45}(?:[0-9٠-٩۰-۹]+\s*(?:٪|%|ريال|ر\.ي|YER|YER\b))/iu.test(source)
  return explicitDiscountAmount ? '' : 'يوجد خصم للكميات الكبيرة، لكن قيمته غير محددة في النص؛ لم يُحسب سعر مخفض.'
}

function includesMultipleProducts(text) {
  return /أكثر من منتج|عدة منتجات|متعدد المنتجات|منتجات متعددة|منتجين|منتجان|أكثر من صنف|عدة أصناف|أصناف متعددة|multiple products|more than one product/i.test(text)
}

function mentionsPrice(text) {
  return /سعر|أسعار|ثمن|عملة|ريال|ر\.?\s*ي|price|cost|currency/i.test(text)
}

function isDiscountNotice(text) {
  return /خصم|تخفيض|discount|rebate/i.test(text)
}

function isDeliveryCostNotice(text) {
  return /(توصيل|نقل|شحن|delivery|shipping|transport).{0,35}(تكلفة|سعر|cost|price)|(تكلفة|سعر|cost|price).{0,35}(توصيل|نقل|شحن|delivery|shipping|transport)/i.test(text)
}

function isBasePriceConflictNotice(text) {
  if (!mentionsPrice(text)) return false
  const explicitConflict = /تعارض|متعارض|سعرين|أسعار مختلفة|سعران|conflict|conflicting|different prices/i.test(text)
  const conflictAboutBasePrice = /(?:تعارض|متعارض|conflict|conflicting|different prices).{0,40}(?:السعر الأساسي|سعر الوحدة الأساسي|base price|base unit price)|(?:السعر الأساسي|سعر الوحدة الأساسي|base price|base unit price).{0,40}(?:تعارض|متعارض|conflict|conflicting|different prices)/i.test(text)
  if ((isDiscountNotice(text) || isDeliveryCostNotice(text)) && !conflictAboutBasePrice) return false
  return explicitConflict || /سعر.{0,30}(غير واضح|ملتبس|غامض)|عملة.{0,30}(غير واضحة|غامضة)|unclear currency|ambiguous currency/i.test(text)
}

function noticeMentionsField(text, field) {
  const patterns = {
    name: /منتج|اسم|product|name/i,
    weight: /وزن|كجم|كيلو|جرام|weight|package size/i,
    unit: /وحدة|unit/i,
    quantity: /كمية|متاح|مخزون|عدد|quantity|stock/i,
    delivery: /توصيل|نقل|شحن|منطقة|مدينة|مدة|يوم|delivery|shipping|transport/i,
  }
  return patterns[field]?.test(text) || false
}

function includesSaleType(value) {
  return /بالجملة|جملة|بالتجزئة|تجزئة|\bwholesale\b|\bretail\b/i.test(String(value || ''))
}

function hasExplicitYemeniRial(text) {
  return /ريال\s*يمني|ريال\s*يمنية|يمني(?:ة)?\s*ريال|\bYemeni\s+Rials?\b|ر\.\s*ي\.?(?![ء-ي])|\bYER\b/i.test(text)
}

function hasOtherCurrency(text) {
  return /دولار|\bUSD\b|US\s*\$|\$|ريال\s*سعودي|سعودي|\bSAR\b|درهم|\bAED\b|جنيه|\bEGP\b|دينار|\bKWD\b|\bQAR\b|قطري/i.test(text)
}

export function getSaleTypeMention(text) {
  const source = String(text || '')
  const wholesale = /(?:البيع|بيع|متاح\s+للبيع)\s*(?:هو\s*)?بالجملة|للبيع\s+جملة|\bwholesale\b/i.test(source)
  const retail = /(?:البيع|بيع|متاح\s+للبيع)\s*(?:هو\s*)?بالتجزئة|للبيع\s+بالتجزئة|\bretail\b/i.test(source)
  if (wholesale === retail) return wholesale ? 'ورد نوعا بيع متعارضان؛ راجع النص' : ''
  return wholesale ? 'جملة' : 'تجزئة'
}

export function assessSupplierOfferAnalysis(analysis, offerText = '') {
  const reportedAmbiguities = Array.isArray(analysis?.ambiguities)
    ? analysis.ambiguities.filter((item) => typeof item === 'string')
    : []
  const missingInfo = Array.isArray(analysis?.missingInfo)
    ? analysis.missingInfo.filter((item) => typeof item === 'string')
    : []
  const uncertainNotes = Array.isArray(analysis?.notes)
    ? analysis.notes.filter((item) => typeof item === 'string' &&
      /غير مؤكد|غير واضحة|قد يكون|ربما|تقديري|استدلال|محتمل|uncertain|inferred|approximate/i.test(item))
    : []
  const ambiguities = [...reportedAmbiguities, ...uncertainNotes]
  const allNotices = [...ambiguities, ...missingInfo]
  const sourcePrices = getExplicitPrices(offerText)
  const ambiguousPrices = ambiguities.filter(isBasePriceConflictNotice)
  const sourceUnit = getExplicitSaleUnit(offerText)
  const sourceQuantity = getExplicitQuantity(offerText)
  const modelUnit = canonicalSaleUnit(analysis?.unit)
  const modelQuantity = parsePositiveValue(analysis?.quantity)
  const sourceBasePrice = getExplicitBasePrice(offerText)
  const productText = typeof analysis?.product === 'string' ? analysis.product : ''
  const modelPriceText = asText(analysis?.unitPrice)
  const rawPrice = modelPriceText || (sourceBasePrice === null ? '' : String(sourceBasePrice))
  const priceWasProvided = rawPrice !== undefined && rawPrice !== null && String(rawPrice).trim() !== ''
  const price = parsePositiveValue(rawPrice)
  const quantityText = sourceQuantity?.value || asText(analysis?.quantity)
  const quantity = parsePositiveValue(quantityText)
  const saleUnit = sourceUnit?.unit || modelUnit
  const quantityUnit = canonicalSaleUnit(quantityText)
  const unitConflict = Boolean(sourceUnit?.ambiguous ||
    (sourceUnit?.unit && modelUnit && modelUnit !== sourceUnit.unit && !includesSaleType(analysis?.unit)))
  const quantityValueConflict = Boolean(sourceQuantity && modelQuantity !== null && modelQuantity !== sourceQuantity.quantity)
  const ambiguousCurrency = priceWasProvided && price !== null &&
    (!hasExplicitYemeniRial(offerText) || hasOtherCurrency(`${offerText} ${rawPrice}`))
  const multipleProducts =
    includesMultipleProducts([...allNotices, productText, offerText].join(' ')) ||
    /[,،;؛\n]|[\p{L}\p{N}]\s+و[\p{L}\p{N}]|\s+ثم\s+|\s+and\s+/iu.test(productText)

  const conflictingPriceValues = [...sourcePrices]
  if (sourcePrices.length === 1 && price !== null && sourcePrices[0] !== price) {
    conflictingPriceValues.push(price)
  }
  const conflictingPrices = conflictingPriceValues.length > 1
  const priceIsAmbiguous = conflictingPrices || ambiguousPrices.length > 0 || ambiguousCurrency
  const suppressedFields = new Set()
  let unresolvedAmbiguity = false

  for (const notice of ambiguities) {
    if (isBasePriceConflictNotice(notice)) {
      suppressedFields.add('targetWholesalePrice')
    } else {
      const fields = ['name', 'weight', 'unit', 'quantity', 'delivery'].filter((field) =>
        noticeMentionsField(notice, field),
      )
      if (fields.length) fields.forEach((field) => suppressedFields.add(field))
      else if (!isDiscountNotice(notice) && !isDeliveryCostNotice(notice)) unresolvedAmbiguity = true
    }
  }

  for (const notice of missingInfo) {
    if (isBasePriceConflictNotice(notice)) suppressedFields.add('targetWholesalePrice')
    if (noticeMentionsField(notice, 'unit') || noticeMentionsField(notice, 'weight')) suppressedFields.add('unit')
    if (noticeMentionsField(notice, 'quantity')) suppressedFields.add('availableQuantity')
    if (noticeMentionsField(notice, 'name')) suppressedFields.add('name')
  }

  if (priceIsAmbiguous) suppressedFields.add('targetWholesalePrice')
  const priceUnitUnclear = priceWasProvided && price !== null && !saleUnit
  const quantityUnitUnclear = quantity !== null && (!saleUnit || !quantityUnit || quantityUnit !== saleUnit)
  if (priceUnitUnclear) suppressedFields.add('targetWholesalePrice')
  if (quantityUnitUnclear) suppressedFields.add('availableQuantity')

  const blocked = multipleProducts || unresolvedAmbiguity || conflictingPrices
  const patch = {}
  const name = typeof analysis?.product === 'string' ? analysis.product.trim() : ''
  const weight = typeof analysis?.weight === 'string' ? analysis.weight.trim() : ''
  const unit = typeof analysis?.unit === 'string' ? analysis.unit.trim() : ''
  const packageUnit = ['bag', 'carton', 'box', 'piece'].includes(saleUnit)
  const combinedUnit = saleUnit
    ? [unit, packageUnit && weight && !unit.includes(weight) ? weight : ''].filter(Boolean).join(' ')
    : ''
  const delivery = typeof analysis?.delivery === 'string' ? analysis.delivery.trim() : ''
  const invalidNumericFields = []
  if (priceWasProvided && price === null) invalidNumericFields.push('السعر')
  if (analysis?.quantity !== undefined && analysis?.quantity !== null &&
      String(analysis.quantity).trim() !== '' && quantity === null) {
    invalidNumericFields.push('الكمية')
  }

  if (!blocked) {
    if (name && !suppressedFields.has('name')) patch.name = name
    if (combinedUnit && !suppressedFields.has('unit')) patch.unit = combinedUnit
    if (price !== null && !suppressedFields.has('targetWholesalePrice')) {
      patch.targetWholesalePrice = String(price)
    }
    if (quantity !== null && !suppressedFields.has('availableQuantity')) {
      patch.availableQuantity = String(quantity)
    }
    if (delivery) patch.description = `تفاصيل التوصيل: ${delivery}`
  }

  return {
    patch,
    blocked,
    multipleProducts,
    unresolvedAmbiguity,
    priceIsAmbiguous,
    ambiguousCurrency,
    priceUnitUnclear,
    quantityUnitUnclear,
    quantityValueConflict,
    unitConflict,
    invalidNumericFields,
    conflictingPrices: conflictingPriceValues,
    saleUnit,
  }
}

function asText(value) {
  return value === null || value === undefined ? '' : String(value).trim()
}

function fieldStatus(value, ambiguous) {
  if (!value) return ambiguous ? 'ambiguous' : 'missing'
  if (ambiguous) return 'ambiguous'
  return 'pending'
}

function fieldReason(key, assessment, analysis) {
  const notices = [
    ...(Array.isArray(analysis?.ambiguities) ? analysis.ambiguities : []),
    ...(Array.isArray(analysis?.missingInfo) ? analysis.missingInfo : []),
    ...(Array.isArray(analysis?.notes) ? analysis.notes : []),
  ].filter((notice) => typeof notice === 'string')
  const terms = {
    name: /منتج|اسم|product|name/i,
    weight: /وزن|كجم|كيلو|weight|size/i,
    unit: /وحدة|بيع|unit/i,
    price: /سعر|أسعار|ثمن|عملة|ريال|price|currency/i,
    quantity: /كمية|متاح|مخزون|عدد|quantity|stock/i,
    delivery: /توصيل|تسليم|منطقة|مدينة|مدة|يوم|delivery|shipping/i,
  }
  const notice = notices.find((item) => {
    if (key === 'quantity' && isDeliveryCostNotice(item)) return false
    if (key === 'unit' && includesSaleType(item)) return false
    if (key === 'price' && (isDiscountNotice(item) || isDeliveryCostNotice(item)) &&
        !isBasePriceConflictNotice(item)) return false
    if (key === 'price' && asText(analysis?.unitPrice) && !isBasePriceConflictNotice(item)) return false
    return terms[key].test(item)
  })
  if (notice) return notice
  if (key === 'price' && assessment.priceIsAmbiguous) {
    return 'أكد قيمة السعر وعملته حسب العملة المعتمدة في المنصة قبل النقل.'
  }
  if (key === 'quantity' && assessment.quantityValueConflict) {
    return 'العدد المستخرج لا يطابق العدد المذكور صراحة في النص؛ راجعه وصححه.'
  }
  if (key === 'quantity' && assessment.quantityUnitUnclear) {
    return 'وحدة الكمية غير مؤكدة. اكتب العدد مع وحدة البيع، مثل: 100 كيس.'
  }
  if (key === 'unit' && assessment.unitConflict) {
    return 'وحدة البيع المستخرجة تختلف عن الوحدة المذكورة في نص العرض؛ راجعها وصححها.'
  }
  if (key === 'unit' && !assessment.saleUnit) {
    return 'وحدة البيع غير واضحة. صححها وأكدها قبل نقل السعر أو الكمية.'
  }
  if (key === 'unit' && includesSaleType(analysis?.unit)) {
    return 'افصل نوع البيع (جملة أو تجزئة) عن وحدة البيع مثل كيس أو كرتون.'
  }
  if (key === 'name' && assessment.multipleProducts) {
    return 'يبدو أن العرض يتضمن منتجات متعددة؛ افصل كل منتج في نموذج مستقل.'
  }
  return ''
}

export function createSupplierReviewFields(analysis, offerText = '') {
  const assessment = assessSupplierOfferAnalysis(analysis, offerText)
  const ambiguousNotices = [
    ...(Array.isArray(analysis?.ambiguities) ? analysis.ambiguities : []),
    ...(Array.isArray(analysis?.notes) ? analysis.notes.filter((notice) =>
      typeof notice === 'string' && /غير مؤكد|غير واضحة|قد يكون|ربما|تقديري|استدلال|محتمل|uncertain|inferred|approximate/i.test(notice),
    ) : []),
  ].filter((notice) => typeof notice === 'string')
  const raw = {
    name: asText(analysis?.product),
    weight: asText(analysis?.weight) || getExplicitWeight(offerText),
    unit: getExplicitSaleUnit(offerText)?.value || asText(analysis?.unit),
    price: asText(analysis?.unitPrice) || (() => {
      const sourceBasePrice = getExplicitBasePrice(offerText)
      return sourceBasePrice === null ? '' : String(sourceBasePrice)
    })(),
    quantity: getExplicitQuantity(offerText)?.value || asText(analysis?.quantity),
    delivery: getExplicitDelivery(offerText) || asText(analysis?.delivery),
  }
  const ambiguous = {
    name: assessment.multipleProducts || ambiguousNotices.some((notice) => noticeMentionsField(notice, 'name')),
    weight: ambiguousNotices.some((notice) => noticeMentionsField(notice, 'weight')),
    unit: assessment.priceUnitUnclear || assessment.quantityUnitUnclear || assessment.unitConflict || !assessment.saleUnit ||
      includesSaleType(raw.unit) ||
      ambiguousNotices.some((notice) => noticeMentionsField(notice, 'unit') || noticeMentionsField(notice, 'weight')),
    price: assessment.priceIsAmbiguous || assessment.invalidNumericFields.includes('السعر'),
    quantity: assessment.quantityUnitUnclear || assessment.quantityValueConflict ||
      assessment.invalidNumericFields.includes('الكمية') ||
      ambiguousNotices.some((notice) => noticeMentionsField(notice, 'quantity') && !isDeliveryCostNotice(notice)),
    delivery: ambiguousNotices.some((notice) => noticeMentionsField(notice, 'delivery') && !isDeliveryCostNotice(notice)),
  }

  return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, {
    value,
    confirmed: false,
    status: fieldStatus(value, ambiguous[key]),
    reason: fieldReason(key, assessment, analysis),
  }]))
}

export function validateReviewField(key, value, fields) {
  const text = asText(value)
  if (!text) return 'أدخل قيمة أو اترك الحقل ناقصاً دون تأكيد.'
  if (['price', 'quantity'].includes(key) && !fields.unit?.confirmed) {
    return 'أكد وحدة البيع أولاً حتى يرتبط السعر والكمية بالوحدة الصحيحة.'
  }
  if (key === 'price' && parsePositiveValue(text) === null) {
    return 'أدخل سعراً صحيحاً موجباً بالريال اليمني قبل التأكيد.'
  }
  if (key === 'quantity') {
    const quantity = parsePositiveValue(text)
    const saleUnit = canonicalSaleUnit(fields.unit?.value)
    const quantityUnit = canonicalSaleUnit(text)
    if (quantity === null) return 'أدخل كمية صحيحة موجبة مع وحدة العد.'
    if (!saleUnit || !quantityUnit || saleUnit !== quantityUnit) {
      return 'حدد وحدة الكمية نفسها المستخدمة كوحدة بيع، مثل: 100 كيس.'
    }
  }
  if (key === 'unit' && !canonicalSaleUnit(text)) {
    return 'اكتب وحدة بيع معروفة بوضوح، مثل كيس أو كرتون أو قطعة.'
  }
  if (key === 'unit' && includesSaleType(text)) {
    return 'افصل نوع البيع عن وحدة البيع ثم أكد الوحدة.'
  }
  return ''
}

export function buildConfirmedSupplierPrefill(fields, form, touchedFields, analysis, offerText = '') {
  const assessment = assessSupplierOfferAnalysis(analysis, offerText)
  if (assessment.multipleProducts) return {}

  const patch = {}
  const confirmed = (key) => fields[key]?.confirmed && fields[key]?.status === 'confirmed'
  if (confirmed('name') && asText(fields.name.value)) patch.name = asText(fields.name.value)
  if (confirmed('unit')) {
    const saleUnit = asText(fields.unit.value)
    const weight = confirmed('weight') ? asText(fields.weight.value) : ''
    const packageUnit = ['bag', 'carton', 'box', 'piece'].includes(canonicalSaleUnit(saleUnit))
    patch.unit = [saleUnit, packageUnit && weight && !saleUnit.includes(weight) ? weight : '']
      .filter(Boolean).join(' ')
  }
  if (confirmed('price') && confirmed('unit')) {
    const price = parsePositiveValue(fields.price.value)
    if (price !== null) patch.targetWholesalePrice = String(price)
  }
  if (confirmed('quantity') && confirmed('unit')) {
    const quantity = parsePositiveValue(fields.quantity.value)
    if (quantity !== null) patch.availableQuantity = String(quantity)
  }
  if (confirmed('delivery') && asText(fields.delivery.value)) {
    patch.description = `تفاصيل التوصيل: ${asText(fields.delivery.value)}`
  }

  return getApplicableSupplierPrefill(patch, form, touchedFields, canonicalSaleUnit(fields.unit?.value))
}

export function getApplicableSupplierPrefill(patch, form, touchedFields, saleUnit) {
  const existingUnit = String(form.unit || '').trim()
  const effectiveUnit = existingUnit || (touchedFields.has('unit') ? '' : patch.unit || '')
  const unitMatches = Boolean(saleUnit && canonicalSaleUnit(effectiveUnit) === saleUnit)

  return Object.fromEntries(
    Object.entries(patch).filter(([field]) => {
      if (touchedFields.has(field)) return false
      if (['targetWholesalePrice', 'availableQuantity'].includes(field) && !unitMatches) return false
      const currentValue = form[field]
      return !String(currentValue ?? '').trim()
    }),
  )
}
