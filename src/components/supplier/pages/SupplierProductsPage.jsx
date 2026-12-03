
import { useState } from 'react'
import { ALL_TAIZ_AREAS_LABEL, PRODUCT_CATEGORIES, TAIZ_AREAS } from '../../../config/constants'
import { formatYER } from '../../../domain/calculations'
import { analyzeSupplierOfferText } from '../../../services/aiAnalysisService'
import { validateProductInput } from '../../../services/productValidation'
import {
  assessSupplierOfferAnalysis,
  buildConfirmedSupplierPrefill,
  createSupplierReviewFields,
  getBulkDiscountMention,
  getSaleTypeMention,
  validateReviewField,
} from './supplierOfferAnalysis'

const SAMPLE_SUPPLIER_OFFER = `اسم المورد: مؤسسة الوادي للمواد الغذائية

التصنيف: الحبوب والأرز

اسم المنتج: أرز بسمتي هندي درجة أولى

وصف المنتج: أرز بسمتي هندي طويل الحبة، جودة ممتازة، مناسب لمحلات المواد الغذائية والبقالات.

السعر: 52,000 ريال يمني للكيس الواحد.

الوحدة: كيس وزن 40 كجم.

الكمية المتاحة: 80 كيسًا.

الحد الأدنى للطلب: 25 كيسًا.

تكلفة النقل: 10,000 ريال يمني للطلب الواحد.

مناطق التوصيل: جميع مناطق مدينة تعز.

مدة التوصيل: من يومين إلى ثلاثة أيام بعد تأكيد الطلب.

صلاحية العرض: 7 أيام من تاريخ تقديم العرض.

ملاحظات إضافية: يمكن التواصل مع المورد لتأكيد الكمية وموعد التوصيل قبل اعتماد الطلب.`

function createEmptyForm(userAreas = ['كل مناطق تعز']) {
  const hasAll = userAreas.includes('كل مناطق تعز')
  return {
    name: '',
    category: '',
    unit: '',
    targetWholesalePrice: '',
    referenceRetailPrice: '',
    availableQuantity: '',
    minGroupQuantity: 25,
    transportCost: 10000,
    allAreas: hasAll,
    deliveryAreas: hasAll ? [TAIZ_AREAS[0]] : userAreas,
    origin: 'اليمن',
    description: '',
  }
}
export default function SupplierProductsPage({
  currentUser,
  appData,
  productsLoading,
  productsError,
  onSaveProduct,
  onDeleteProduct,
}) {
  const isApproved = currentUser.accountStatus === 'approved'
  const myProducts = (appData.products || []).filter((p) => p.supplierId === currentUser.id)

  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(() => createEmptyForm(currentUser.deliveryAreas))
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [feedback, setFeedback] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  // حالات محلل عروض الموردين
  const [offerText, setOfferText] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState('')
  const [offerAnalysis, setOfferAnalysis] = useState(null)
  const [reviewFields, setReviewFields] = useState(null)
  const [analysisFeedback, setAnalysisFeedback] = useState('')
  const [touchedFields, setTouchedFields] = useState(() => new Set())
  const analysisAssessment = offerAnalysis
    ? assessSupplierOfferAnalysis(offerAnalysis, offerText)
    : null
  const bulkDiscountMention = getBulkDiscountMention(offerText)

  function updateFormField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }))
    setFieldErrors((previous) => ({ ...previous, [field]: '' }))
    if (['name', 'unit', 'targetWholesalePrice', 'availableQuantity', 'description'].includes(field)) {
      setTouchedFields((previous) => new Set([...previous, field]))
    }
  }

  function applyOfferAnalysis() {
    if (!offerAnalysis || analysisAssessment?.multipleProducts) return

    const applicablePatch = buildConfirmedSupplierPrefill(
      reviewFields || {},
      form,
      touchedFields,
      offerAnalysis,
      offerText,
    )

    if (Object.keys(applicablePatch).length === 0) {
      setAnalysisFeedback('لم تُنقل بيانات: الحقول المقابلة تحتوي قيماً سابقة أو تحتاج إلى إدخال يدوي.')
      return
    }

    setForm((previous) => ({ ...previous, ...applicablePatch }))
    setTouchedFields((previous) => new Set([...previous, ...Object.keys(applicablePatch)]))
    setShowForm(true)
    setAnalysisFeedback('تمت تعبئة البيانات المتاحة في النموذج للمراجعة. راجعها ثم احفظ المنتج بنفسك.')
  }

  function updateReviewValue(field, value) {
    setReviewFields((previous) => ({
      ...previous,
      [field]: { ...previous[field], value, confirmed: false, status: value.trim() ? 'pending' : 'missing' },
    }))
  }

  function loadSampleOffer() {
    setOfferText(SAMPLE_SUPPLIER_OFFER)
    setAnalysisError('')
    setOfferAnalysis(null)
    setReviewFields(null)
    setAnalysisFeedback('')
  }

  function confirmReviewValue(field) {
    const value = reviewFields?.[field]?.value || ''
    const validationMessage = validateReviewField(field, value, reviewFields || {})
    if (validationMessage) {
      setAnalysisFeedback(validationMessage)
      return
    }

    setReviewFields((previous) => ({
      ...previous,
      [field]: { ...previous[field], confirmed: true, status: 'confirmed', reason: '' },
    }))
    setAnalysisFeedback('تم تأكيد هذه القيمة من قبلك. اضغط «استخدام البيانات في النموذج» لنقل القيم المؤكدة فقط.')
  }

  async function handleAnalyzeOffer() {
    setAnalysisError('')
    setOfferAnalysis(null)
    setReviewFields(null)
    setAnalysisFeedback('')

    if (!offerText.trim() || offerText.trim().length < 10) {
      setAnalysisError('يرجى كتابة تفاصيل العرض بشكل أوضح (10 أحرف على الأقل).')
      return
    }

    setIsAnalyzing(true)

    try {
      const result = await analyzeSupplierOfferText({
        offerText,
        productName: form.name.trim(),
      })

      if (!result.ok) {
        setAnalysisError(result.message || 'تعذر تحليل العرض.')
        return
      }

      setOfferAnalysis(result.analysis)
      setReviewFields(createSupplierReviewFields(result.analysis, offerText))
    } catch {
      setAnalysisError('حدث خطأ أثناء تحليل العرض. حاول مرة أخرى.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  function openNewForm() {
    setEditingId(null)
    setForm(createEmptyForm(currentUser.deliveryAreas))
    setTouchedFields(new Set())
    setError('')
    setFieldErrors({})
    setShowForm(true)
  }

  function openEditForm(product) {
    const areas = product.deliveryAreas || ['كل مناطق تعز']
    const hasAll = areas.includes('كل مناطق تعز')
    setEditingId(product.id)
    setForm({
      name: product.name,
      category: product.category,
      unit: product.unit,
      targetWholesalePrice: product.targetWholesalePrice,
      referenceRetailPrice: product.referenceRetailPrice,
      availableQuantity: product.availableQuantity,
      minGroupQuantity: product.minGroupQuantity,
      transportCost: product.transportCost ?? 10000,
      allAreas: hasAll,
      deliveryAreas: hasAll ? [TAIZ_AREAS[0]] : areas,
      origin: product.origin || '',
      description: product.description || '',
    })
    setTouchedFields(new Set())
    setError('')
    setFieldErrors({})
    setShowForm(true)
  }

  function toggleArea(area) {
    setForm((prev) => ({
      ...prev,
      deliveryAreas: prev.deliveryAreas.includes(area)
        ? prev.deliveryAreas.filter((item) => item !== area)
        : [...prev.deliveryAreas, area],
    }))
    setFieldErrors((previous) => ({ ...previous, deliveryAreas: '' }))
  }

  function fieldClass(field) {
    return `w-full px-3 py-2 rounded-xl border text-sm ${fieldErrors[field] ? 'border-red-500 bg-red-50' : 'border-slate-300'}`
  }

  function fieldError(field) {
    return fieldErrors[field]
      ? <p role="alert" className="mt-1 text-xs text-red-700">{fieldErrors[field]}</p>
      : null
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setFeedback('')

    if (!isApproved) {
      setError('لا يمكن نشر أو تعديل المنتجات قبل موافقة الإدارة على حساب المورد.')
      return
    }

    const selectedDeliveryAreas = form.allAreas ? [ALL_TAIZ_AREAS_LABEL] : form.deliveryAreas
    const validationErrors = validateProductInput({ ...form, deliveryAreas: selectedDeliveryAreas })
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors)
      setError('راجع الحقول المحددة قبل نشر المنتج.')
      return
    }
    setFieldErrors({})

    const payload = {
      id: editingId || `prod-${Date.now()}`,
      name: form.name.trim(),
      category: form.category,
      unit: form.unit.trim(),
      targetWholesalePrice: Number(form.targetWholesalePrice),
      referenceRetailPrice: Number(form.referenceRetailPrice),
      availableQuantity: Number(form.availableQuantity),
      minGroupQuantity: Number(form.minGroupQuantity),
      transportCost: Number(form.transportCost),
      deliveryAreas: selectedDeliveryAreas,
      origin: form.origin.trim(),
      description: form.description.trim(),
      supplierId: currentUser.id,
      supplierName: currentUser.businessName,
      status: 'active',
    }
    setIsSaving(true)

    try {
      await onSaveProduct(payload, Boolean(editingId))

      setShowForm(false)
      setEditingId(null)
      setFeedback(
        editingId
          ? `تم تحديث المنتج «${payload.name}» بنجاح.`
          : `تم نشر المنتج «${payload.name}» بنجاح.`,
      )
    } catch (err) {
      if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      setError(err.message || 'تعذر حفظ المنتج في قاعدة البيانات.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2942]">منتجاتي</h2>
          <p className="text-sm text-slate-600">
            أضف منتجاتك الغذائية وحدد السعر والكمية المتاحة والحد الأدنى وتكلفة ومناطق النقل في تعز.
          </p>
        </div>

        {isApproved && (
          <button
            type="button"
            onClick={openNewForm}
            className="px-4 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-sm font-bold transition cursor-pointer shrink-0"
          >
            + إضافة منتج جديد
          </button>
        )}
      </div>

      {!isApproved && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-950 text-sm"
        >
          <strong>حساب المورد غير معتمد حالياً:</strong> لن تتمكن من إضافة أو نشر منتجات حتى
          تعتمد الإدارة حسابك.
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#f2f6fb] border border-[#c8daee] text-[#0f2942] text-sm font-semibold">
          {feedback}
        </div>
      )}

      {/* محلل عروض الموردين بالذكاء الاصطناعي */}
      {isApproved && (
        <section className="bg-white rounded-2xl border border-[#c8daee] p-5 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#0f2942]">
              تحليل عرض المورد بالذكاء الاصطناعي
            </h3>
            <p className="text-sm text-slate-600 mt-1">
              اكتب تفاصيل العرض كما وصلتك، وسنساعدك في استخراج بياناته واكتشاف المعلومات الناقصة.
            </p>
          </div>

          <textarea
            value={offerText}
            onChange={(e) => {
              setOfferText(e.target.value)
              setAnalysisError('')
              setOfferAnalysis(null)
              setAnalysisFeedback('')
            }}
            rows={4}
            maxLength={3000}
            placeholder="مثال: أرز بسمتي 40 كيلو، الكيس بـ 20 ألف ريال، الكمية المتوفرة 50 كيس، والتوصيل على حساب المشتري..."
            className="w-full px-3 py-3 rounded-xl border border-slate-300 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[#0f2942]"
          />

          <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={loadSampleOffer}
              disabled={isAnalyzing}
              className="rounded-xl border border-[#0f766e] bg-teal-50 px-3.5 py-2 text-sm font-bold text-[#115e59] transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              جرّب بمثال جاهز
            </button>
            <p className="text-xs text-slate-500">مثال افتراضي للتجربة فقط؛ لن يُحفظ أو يُرسل إلا إذا تابعت خطواتك بنفسك.</p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-xs text-slate-500">
              {offerText.length} / 3000 حرف
            </span>

            <button
              type="button"
              onClick={handleAnalyzeOffer}
              disabled={isAnalyzing || offerText.trim().length < 10}
              className="px-5 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold cursor-pointer"
            >
              {isAnalyzing ? 'جارٍ تحليل العرض...' : 'تحليل العرض'}
            </button>
          </div>

          {analysisError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              {analysisError}
            </div>
          )}

          {offerAnalysis && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <h4 className="font-bold text-[#0f2942] text-sm">
                البيانات المستخرجة من العرض
              </h4>

              {getSaleTypeMention(offerText) && (
                <p className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                  نوع البيع المذكور: <strong>{getSaleTypeMention(offerText)}</strong>. هذه المعلومة منفصلة عن وحدة البيع ولا تُنقل إلى نموذج المنتج لعدم وجود حقل مخصص لها.
                </p>
              )}

              {bulkDiscountMention && (
                <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  {bulkDiscountMention}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {offerAnalysis.product && (
                  <div className="bg-slate-50 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block mb-1">المنتج</span>
                    <strong>{offerAnalysis.product}</strong>
                  </div>
                )}

                {(reviewFields?.weight?.value || offerAnalysis.weight) && (
                  <div className="bg-slate-50 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block mb-1">الوزن</span>
                    <strong>{reviewFields?.weight?.value || offerAnalysis.weight}</strong>
                  </div>
                )}

                {(reviewFields?.price?.value || offerAnalysis.unitPrice) != null && (reviewFields?.price?.value || offerAnalysis.unitPrice) !== '' && (
                  <div className="bg-slate-50 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block mb-1">السعر المذكور</span>
                    <strong>
                      {reviewFields?.price?.value || offerAnalysis.unitPrice}
                      {reviewFields?.unit?.value || offerAnalysis.unit ? ` / ${reviewFields?.unit?.value || offerAnalysis.unit}` : ''}
                    </strong>
                  </div>
                )}

                {(reviewFields?.quantity?.value || offerAnalysis.quantity) && (
                  <div className="bg-slate-50 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block mb-1">الكمية المتاحة</span>
                    <strong>{reviewFields?.quantity?.value || offerAnalysis.quantity}</strong>
                  </div>
                )}

                {(reviewFields?.delivery?.value || offerAnalysis.delivery) && (
                  <div className="bg-slate-50 rounded-lg p-3 sm:col-span-2">
                    <span className="text-xs text-slate-500 block mb-1">التوصيل</span>
                    <strong>{reviewFields?.delivery?.value || offerAnalysis.delivery}</strong>
                  </div>
                )}
              </div>

              <div className="space-y-3" aria-label="مراجعة كل قيمة مستخرجة">
                <h5 className="text-sm font-bold text-[#0f2942]">راجع كل قيمة وأكدها أو صححها</h5>
                {[
                  ['name', 'اسم المنتج'],
                  ['weight', 'الوزن أو حجم العبوة'],
                  ['unit', 'وحدة البيع'],
                  ['price', 'سعر الجملة (ر.ي)'],
                  ['quantity', 'الكمية المتاحة مع وحدتها'],
                  ['delivery', 'تفاصيل التوصيل المذكورة'],
                ].map(([key, label]) => {
                  const item = reviewFields?.[key] || { value: '', status: 'missing', confirmed: false, reason: '' }
                  const statusLabel = {
                    confirmed: 'مؤكد من المورد — جاهز للنقل',
                    pending: 'بانتظار تأكيد المورد',
                    missing: 'مفقود — أدخله يدوياً إن توفر',
                    ambiguous: 'ملتبس أو متعارض — يحتاج مراجعة',
                  }[item.status]
                  const explanation = item.reason || (item.status === 'pending'
                    ? 'لا تعد القيمة مؤكدة لمجرد أن التحليل استخرجها.'
                    : item.status === 'missing' ? 'القيمة غير موجودة في نتيجة التحليل.' : 'راجع القيمة ثم صححها وأكدها.')
                  return (
                    <div key={key} className="rounded-xl border border-slate-200 p-3 space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">{label}</label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={item.value}
                          onChange={(event) => updateReviewValue(key, event.target.value)}
                          aria-label={`قيمة ${label} المستخرجة أو المصححة`}
                          className="min-w-0 flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          placeholder="لم تُستخرج قيمة؛ أدخلها إن كنت متأكداً"
                        />
                        <button
                          type="button"
                          onClick={() => confirmReviewValue(key)}
                          disabled={item.confirmed}
                          className="px-3 py-2 rounded-lg border border-[#0f2942] text-[#0f2942] disabled:bg-emerald-50 disabled:border-emerald-300 disabled:text-emerald-800 text-xs font-bold"
                        >
                          {item.confirmed ? 'تم التأكيد' : key === 'price' ? 'أؤكد السعر بالريال اليمني' : 'تأكيد أو تصحيح القيمة'}
                        </button>
                      </div>
                      <p className={`text-xs ${item.confirmed ? 'text-emerald-800' : item.status === 'ambiguous' ? 'text-orange-800' : 'text-slate-600'}`}>
                        الحالة: {statusLabel}
                      </p>
                      {!item.confirmed && <p className="text-xs text-amber-800">{explanation}</p>}
                    </div>
                  )
                })}
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                الفئة والحد الأدنى ومناطق التوصيل ومدة التسليم والسعر المرجعي لا تُستخرج إلى حقول مستقلة هنا؛ أكملها أو راجعها في النموذج. تفاصيل التوصيل المؤكدة تُضاف إلى الوصف فقط. لا يحفظ التحليل المنتج.
              </div>

              {Array.isArray(offerAnalysis.missingInfo) && offerAnalysis.missingInfo.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <h5 className="text-sm font-bold text-amber-900 mb-2">
                    معلومات ناقصة تحتاج إلى استكمال
                  </h5>
                  <ul className="list-disc pr-5 space-y-1 text-sm text-amber-900">
                    {offerAnalysis.missingInfo.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(offerAnalysis.ambiguities) && offerAnalysis.ambiguities.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <h5 className="text-sm font-bold text-orange-900 mb-2">
                    نقاط غير واضحة
                  </h5>
                  <ul className="list-disc pr-5 space-y-1 text-sm text-orange-900">
                    {offerAnalysis.ambiguities.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(offerAnalysis.notes) && offerAnalysis.notes.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <h5 className="text-sm font-bold text-blue-900 mb-2">
                    ملاحظات التحليل
                  </h5>
                  <ul className="list-disc pr-5 space-y-1 text-sm text-blue-900">
                    {offerAnalysis.notes.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-slate-500">
                راجع البيانات المستخرجة وتأكد من صحتها قبل إدخالها في نموذج المنتج.
                التحليل لا يحفظ المنتج ولا يغيّر بياناته تلقائياً.
              </p>

              {analysisAssessment?.multipleProducts && (
                <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                  يبدو أن العرض يتضمن أكثر من منتج. لم تُنقل أي بيانات؛ حلّل كل منتج في نموذج مستقل لتجنب جمع معلومات منتجات مختلفة.
                </div>
              )}

              {analysisAssessment?.priceIsAmbiguous && (
                <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                  {analysisAssessment.conflictingPrices.length > 1
                    ? `رُصد اختلاف في قيم السعر (${analysisAssessment.conflictingPrices.join(' و ')} ر.ي). لم تُنقل بيانات العرض؛ أكّد السعر والمنتج الصحيحين وأدخلهما يدوياً.`
                    : analysisAssessment.ambiguousCurrency
                      ? 'عملة السعر غير مؤكدة أو ليست الريال اليمني صراحةً. لم يُنقل السعر؛ أكّد العملة والسعر يدوياً.'
                      : 'السعر ملتبس أو متعارض وفق النص أو ملاحظات التحليل. لم يُنقل السعر؛ أكّده يدوياً.'}
                </div>
              )}

              {analysisAssessment?.priceUnitUnclear && (
                <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                  وحدة السعر غير واضحة أو لا تطابق وحدة بيع معروفة؛ لم يُنقل السعر إلى النموذج.
                </div>
              )}

              {analysisAssessment?.quantityUnitUnclear && (
                <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                  تعذر تأكيد أن وحدة الكمية تطابق وحدة البيع؛ لم تُنقل الكمية إلى النموذج.
                </div>
              )}

              {analysisAssessment?.invalidNumericFields.length > 0 && (
                <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                  قيمة {analysisAssessment.invalidNumericFields.join(' و ')} غير صالحة أو غير واضحة، لذلك لم تُنقل إلى النموذج.
                </div>
              )}

              {analysisAssessment?.unresolvedAmbiguity && (
                <div role="alert" className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
                  توجد نقطة ملتبسة لا يمكن ربطها بحقل محدد بأمان. لم تُنقل البيانات تلقائياً؛ راجعها وأدخلها يدوياً.
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={applyOfferAnalysis}
                  disabled={analysisAssessment?.multipleProducts}
                  className="px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold cursor-pointer"
                >
                  استخدام البيانات في النموذج
                </button>
                {analysisFeedback && (
                  <p role="status" className="text-xs text-emerald-800">{analysisFeedback}</p>
                )}
                <p className="text-xs text-slate-500">
                  تُنقل المعلومات المذكورة بوضوح فقط. هذه الخطوة تعبّئ الحقول ولا تحفظ المنتج؛ راجعها وعدّلها ثم اضغط «نشر المنتج».
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {showForm && isApproved && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0f2942]">
              {editingId ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              إغلاق
            </button>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">اسم المنتج</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateFormField('name', e.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                placeholder="مثال: أرز بسمتي 25 كجم"
                className={fieldClass('name')}
              />
              {fieldError('name')}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">الفئة</label>
              <select
                value={form.category}
                onChange={(e) => updateFormField('category', e.target.value)}
                aria-invalid={Boolean(fieldErrors.category)}
                className={`${fieldClass('category')} bg-white`}
              >
                <option value="" disabled>اختر فئة المنتج</option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldError('category')}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">الوحدة</label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => updateFormField('unit', e.target.value)}
                aria-invalid={Boolean(fieldErrors.unit)}
                placeholder="كيس 25 كجم / كرتون..."
                className={fieldClass('unit')}
              />
              {fieldError('unit')}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                سعر الجملة (ر.ي)
              </label>
              <input
                type="number"
                min="1"
                value={form.targetWholesalePrice}
                onChange={(e) =>
                  updateFormField('targetWholesalePrice', e.target.value)
                }
                aria-invalid={Boolean(fieldErrors.targetWholesalePrice)}
                className={fieldClass('targetWholesalePrice')}
              />
              {fieldError('targetWholesalePrice')}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                سعر التجزئة المرجعي (مطلوب حسب قاعدة البيانات)
              </label>
              <input
                type="number"
                min="1"
                value={form.referenceRetailPrice}
                onChange={(e) => updateFormField('referenceRetailPrice', e.target.value)}
                aria-invalid={Boolean(fieldErrors.referenceRetailPrice)}
                className={fieldClass('referenceRetailPrice')}
              />
              {fieldError('referenceRetailPrice')}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                الكمية المتاحة
              </label>
              <input
                type="number"
                min="1"
                value={form.availableQuantity}
                onChange={(e) => updateFormField('availableQuantity', e.target.value)}
                aria-invalid={Boolean(fieldErrors.availableQuantity)}
                className={fieldClass('availableQuantity')}
              />
              {fieldError('availableQuantity')}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                الحد الأدنى للطلب
              </label>
              <input
                type="number"
                min="1"
                value={form.minGroupQuantity}
                onChange={(e) => updateFormField('minGroupQuantity', e.target.value)}
                aria-invalid={Boolean(fieldErrors.minGroupQuantity)}
                className={fieldClass('minGroupQuantity')}
              />
              {fieldError('minGroupQuantity')}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                تكلفة النقل (ر.ي)
              </label>
              <input
                type="number"
                min="0"
                value={form.transportCost}
                onChange={(e) => updateFormField('transportCost', e.target.value)}
                aria-invalid={Boolean(fieldErrors.transportCost)}
                className={fieldClass('transportCost')}
              />
              {fieldError('transportCost')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">مناطق التوصيل في تعز</span>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f2942] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allAreas}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, allAreas: e.target.checked }))
                    setFieldErrors((previous) => ({ ...previous, deliveryAreas: '' }))
                  }}
                  className="accent-[#0f2942]"
                />
                كل مناطق تعز
              </label>
            </div>
            {!form.allAreas && (
              <div className="flex flex-wrap gap-2">
                {TAIZ_AREAS.map((area) => {
                  const selected = form.deliveryAreas.includes(area)
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleArea(area)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${selected
                        ? 'bg-[#0f2942] text-white border-[#0f2942]'
                        : 'bg-white text-slate-700 border-slate-300'
                        }`}
                    >
                      {area}
                    </button>
                  )
                })}
              </div>
            )}
            {fieldError('deliveryAreas')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">بلد المنشأ</label>
              <input
                type="text"
                value={form.origin}
                onChange={(e) => setForm((p) => ({ ...p, origin: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">وصف مختصر</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => updateFormField('description', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSaving
                ? 'جارٍ الحفظ...'
                : editingId
                  ? 'حفظ التعديلات'
                  : 'نشر المنتج'}
            </button>
          </div>
        </form>
      )}

      {/* قائمة منتجات المورد */}

      {/* قائمة منتجات المورد */}

      {productsError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
        >
          {productsError}
        </div>
      )}

      {productsLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          جارٍ تحميل منتجاتك...
        </div>
      ) : myProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لم تقم بإضافة أي منتجات بعد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myProducts.map((product) => (
            <article
              key={product.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e6eef7] text-[#0f2942]">
                    {product.category}
                  </span>

                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${product.status === 'suspended'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                  >
                    {product.status === 'suspended'
                      ? 'موقوف من الإدارة'
                      : 'نشط للتجار'}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#0f2942]">
                  {product.name}
                </h3>

                <p className="text-xs text-slate-600">
                  {product.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    السعر:{' '}
                    <strong className="text-[#0f2942]">
                      {formatYER(product.targetWholesalePrice)}
                    </strong>
                  </div>

                  <div>
                    الوحدة: <strong>{product.unit}</strong>
                  </div>

                  <div>
                    المتاح: <strong>{product.availableQuantity}</strong>
                  </div>

                  <div>
                    الحد الأدنى: <strong>{product.minGroupQuantity}</strong>
                  </div>

                  <div>
                    تكلفة النقل:{' '}
                    <strong>
                      {formatYER(product.transportCost ?? 0)}
                    </strong>
                  </div>

                  <div className="col-span-2">
                    مناطق التوصيل:{' '}
                    <strong>
                      {(product.deliveryAreas || ['كل مناطق تعز']).join('، ')}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEditForm(product)}
                  disabled={!isApproved}
                  className="px-3.5 py-2 rounded-xl border border-[#0f2942] text-[#0f2942] hover:bg-[#f2f6fb] disabled:opacity-50 text-xs font-bold cursor-pointer"
                >
                  تعديل
                </button>

                <button
                  type="button"
                  disabled={deletingId === product.id}
                  onClick={async () => {
                    setError('')
                    setFeedback('')
                    setDeletingId(product.id)

                    try {
                      await onDeleteProduct(product.id)
                      setFeedback(`تم حذف المنتج «${product.name}».`)
                    } catch (err) {
                      setError(err.message || 'تعذر حذف المنتج من قاعدة البيانات.')
                    } finally {
                      setDeletingId(null)
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-bold cursor-pointer"
                >
                  {deletingId === product.id ? 'جارٍ الحذف...' : 'حذف'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

    </div>
  )
}
