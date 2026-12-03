import { useMemo, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { ALL_TAIZ_AREAS_LABEL, TAIZ_AREAS } from '../../../config/constants'
import {
  checkSupplierEligibility,
  formatYER,
} from '../../../domain/calculations'
import {
  formatDateArabic,
  formatRemainingTime,
  getOrderComputedState,
} from '../../merchant/merchantHelpers'

function createOfferDraft(existingOffer, order, userDeliveryAreas = [ALL_TAIZ_AREAS_LABEL]) {
  const areas = existingOffer?.deliveryAreas?.length
    ? existingOffer.deliveryAreas
    : userDeliveryAreas?.length
      ? userDeliveryAreas
      : [ALL_TAIZ_AREAS_LABEL]
  const allAreas = areas.includes(ALL_TAIZ_AREAS_LABEL)

  return {
    unitPrice: existingOffer ? String(existingOffer.unitPrice) : '',
    transportCost: existingOffer ? String(existingOffer.transportCost ?? 0) : '10000',
    minQuantity: existingOffer
      ? String(existingOffer.minQuantity)
      : String(order.minimumQuantity || 1),
    availableQuantity: existingOffer
      ? String(existingOffer.availableQuantity)
      : String(Math.max(order.targetQuantity || order.minimumQuantity || 50, 50)),
    deliveryLeadDays: existingOffer ? String(existingOffer.deliveryLeadDays ?? 2) : '2',
    allAreas,
    deliveryAreas: allAreas ? [order.deliveryArea || TAIZ_AREAS[0]] : areas,
    notes: existingOffer?.notes || '',
  }
}

export default function SupplierGroupOrdersPage({
  currentUser,
  groupOrders = [],
  supplierOffers = [],
  onSubmitOffer,
  onWithdrawOffer,
  onOpenChat,
}) {
  const isApproved = currentUser.accountStatus === 'approved'
  const [areaFilter, setAreaFilter] = useState('all')
  const [editingOrderId, setEditingOrderId] = useState('')
  const [draft, setDraft] = useState(null)
  const [busyId, setBusyId] = useState('')
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')

  const openOrders = useMemo(() => {
    return groupOrders
      .map((order) => ({
        order,
        state: getOrderComputedState(order, supplierOffers),
      }))
      .filter(
        ({ state }) =>
          !state.isCancelled &&
          !state.isSent &&
          !state.isExpired,
      )
      .filter(
        ({ order }) => areaFilter === 'all' || order.deliveryArea === areaFilter,
      )
  }, [groupOrders, supplierOffers, areaFilter])

  function openOfferForm(order, existingOffer) {
    setEditingOrderId(order.id)
    setDraft(createOfferDraft(existingOffer, order, currentUser.deliveryAreas))
    setFeedback('')
    setActionError('')
  }

  function toggleDraftArea(area) {
    setDraft((prev) => {
      if (!prev) return prev
      const exists = prev.deliveryAreas.includes(area)
      return {
        ...prev,
        deliveryAreas: exists
          ? prev.deliveryAreas.filter((item) => item !== area)
          : [...prev.deliveryAreas, area],
      }
    })
  }

  async function handleSubmit(event, order) {
    event.preventDefault()
    if (!draft || !isApproved) return

    setFeedback('')
    setActionError('')

    const unitPrice = Number(draft.unitPrice)
    const transportCost = Number(draft.transportCost)
    const minQuantity = Number(draft.minQuantity)
    const availableQuantity = Number(draft.availableQuantity)
    const deliveryLeadDays = Number(draft.deliveryLeadDays)

    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      setActionError('يرجى إدخال سعر وحدة صالح أكبر من صفر.')
      return
    }
    if (!Number.isFinite(transportCost) || transportCost < 0) {
      setActionError('يرجى إدخال تكلفة نقل صالحة (صفر أو أكثر).')
      return
    }
    if (!Number.isFinite(minQuantity) || minQuantity <= 0) {
      setActionError('يرجى إدخال الحد الأدنى للكمية بشكل صحيح.')
      return
    }
    if (!Number.isFinite(availableQuantity) || availableQuantity <= 0) {
      setActionError('يرجى إدخال الكمية المتاحة بشكل صحيح.')
      return
    }
    if (!draft.allAreas && draft.deliveryAreas.length === 0) {
      setActionError('يرجى تحديد منطقة توصيل واحدة على الأقل.')
      return
    }

    setBusyId(order.id)
    try {
      await onSubmitOffer({
        groupOrderId: order.id,
        unitPrice,
        transportCost,
        minQuantity,
        availableQuantity,
        deliveryAreas: draft.allAreas
          ? [ALL_TAIZ_AREAS_LABEL]
          : draft.deliveryAreas,
        deliveryLeadDays,
        notes: draft.notes,
      })

      setEditingOrderId('')
      setDraft(null)
      setFeedback(`تم حفظ عرضك للطلب ${order.code} بنجاح.`)
    } catch (err) {
      setActionError(err?.message || 'تعذر حفظ عرض المورد.')
    } finally {
      setBusyId('')
    }
  }

  async function handleWithdraw(offer, order) {
    setFeedback('')
    setActionError('')
    setBusyId(offer.id)
    try {
      await onWithdrawOffer(offer.id)
      if (editingOrderId === order.id) {
        setEditingOrderId('')
        setDraft(null)
      }
      setFeedback(`تم سحب عرضك من الطلب ${order.code}.`)
    } catch (err) {
      setActionError(err?.message || 'تعذر سحب العرض.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2942]">
            الطلبات الجماعية المتاحة لتقديم العروض
          </h2>
          <p className="text-sm text-slate-600">
            تصفح الطلبات الجماعية المفتوحة في تعز وقدّم عروض الأسعار التنافسية للتجار.
          </p>
        </div>

        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">كل مناطق تعز</option>
          {TAIZ_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>

      {!isApproved && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-950 text-sm"
        >
          لا يمكن تقديم عروض أسعار قبل اعتماد حساب المورد من إدارة المنصة.
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#f2f6fb] border border-[#c8daee] text-[#0f2942] text-sm font-semibold">
          {feedback}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold"
        >
          {actionError}
        </div>
      )}

      {openOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد طلبات جماعية مفتوحة مطابقة للتصفية الحالية.
        </div>
      ) : (
        <div className="space-y-4">
          {openOrders.map(({ order, state }) => {
            const myOffer = supplierOffers.find(
              (o) => o.orderId === order.id && o.supplierId === currentUser.id,
            )
            const eligibility = myOffer
              ? checkSupplierEligibility({
                  offer: myOffer,
                  collectedQuantity: state.collectedQuantity,
                  deliveryArea: order.deliveryArea,
                })
              : null
            const isEditingThis = editingOrderId === order.id && draft

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-slate-400">
                        {order.code}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${state.badge.tone}`}
                      >
                        {state.badge.label}
                      </span>
                      {myOffer && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          قدمت عرضاً
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#0f2942]">
                      {order.title}
                    </h3>

                    <p className="text-xs text-slate-500">
                      منطقة التسليم: {order.deliveryArea} • آخر موعد:{' '}
                      {formatDateArabic(order.deadline)} (
                      {formatRemainingTime(order.deadline)}) • المشاركون:{' '}
                      {order.participants?.length || 0} تجار
                    </p>
                  </div>

                  <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 shrink-0">
                    <div>
                      الكمية المجمعة:{' '}
                      <strong className="text-[#0f2942]">
                        {state.collectedQuantity} / {order.minimumQuantity}{' '}
                        {order.unit}
                      </strong>
                    </div>
                    <div className="mt-1">
                      نسبة الاكتمال:{' '}
                      <strong className="text-[#0f2942]">
                        {state.completion.percentage}%
                      </strong>
                    </div>
                  </div>
                </div>

                {order.notes && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <strong>ملاحظات التجار:</strong> {order.notes}
                  </p>
                )}

                {myOffer && !isEditingThis && (
                  <div className="p-4 rounded-xl bg-[#f2f6fb] border border-[#c8daee] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-[#0f2942]">
                        عرضك الحالي على هذا الطلب
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          eligibility?.eligible
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {eligibility?.eligible
                          ? 'مؤهل حالياً للطلب'
                          : 'يحتاج تعديل لاستيفاء الأهلية'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        سعر الوحدة: <strong>{formatYER(myOffer.unitPrice)}</strong>
                      </div>
                      <div>
                        النقل: <strong>{formatYER(myOffer.transportCost)}</strong>
                      </div>
                      <div>
                        الحد الأدنى: <strong>{myOffer.minQuantity}</strong>
                      </div>
                      <div>
                        المتاح: <strong>{myOffer.availableQuantity}</strong>
                      </div>
                    </div>

                    {!eligibility?.eligible && eligibility?.reasons?.length > 0 && (
                      <ul className="list-disc list-inside text-amber-900 space-y-0.5">
                        {eligibility.reasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {isEditingThis ? (
                  <form
                    onSubmit={(e) => void handleSubmit(e, order)}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-[#0f2942]">
                        {myOffer ? 'تعديل عرض السعر' : 'تقديم عرض سعر جديد'}
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOrderId('')
                          setDraft(null)
                        }}
                        className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          سعر الوحدة (ر.ي)
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={draft.unitPrice}
                          onChange={(e) =>
                            setDraft((p) => ({ ...p, unitPrice: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          تكلفة النقل (ر.ي)
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={draft.transportCost}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              transportCost: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          أدنى كمية للعرض
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={draft.minQuantity}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              minQuantity: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          الكمية المتاحة لديك
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={draft.availableQuantity}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              availableQuantity: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          مدة التوريد (أيام)
                        </label>
                        <input
                          type="number"
                          min="0"
                          required
                          value={draft.deliveryLeadDays}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              deliveryLeadDays: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700">
                          مناطق التوصيل المشمولة في العرض
                        </span>
                        <label className="inline-flex items-center gap-1.5 font-semibold text-[#0f2942] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.allAreas}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                allAreas: e.target.checked,
                              }))
                            }
                            className="accent-[#0f2942]"
                          />
                          {ALL_TAIZ_AREAS_LABEL}
                        </label>
                      </div>

                      {!draft.allAreas && (
                        <div className="flex flex-wrap gap-1.5">
                          {TAIZ_AREAS.map((area) => {
                            const selected = draft.deliveryAreas.includes(area)
                            return (
                              <button
                                key={area}
                                type="button"
                                onClick={() => toggleDraftArea(area)}
                                className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer ${
                                  selected
                                    ? 'bg-[#0f2942] text-white border-[#0f2942]'
                                    : 'bg-slate-50 text-slate-700 border-slate-300'
                                }`}
                              >
                                {area}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    <div className="text-xs">
                      <label className="block font-semibold text-slate-700 mb-1">
                        ملاحظات العرض
                      </label>
                      <input
                        type="text"
                        value={draft.notes}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, notes: e.target.value }))
                        }
                        placeholder="مثال: السعر يشمل التفريغ في نقطة التسليم..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="submit"
                        disabled={busyId === order.id}
                        className="px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                      >
                        {busyId === order.id
                          ? 'جارٍ الحفظ...'
                          : myOffer
                            ? 'تحديث العرض'
                            : 'إرسال العرض للتجار'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap justify-end gap-2">
                    {myOffer && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenChat(order.id)}
                          className="px-3.5 py-2 rounded-xl border border-[#0f2942] text-[#0f2942] hover:bg-[#f2f6fb] text-xs font-bold cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5"><MessageCircle aria-hidden="true" size={16} strokeWidth={1.8} />محادثة الطلب</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === myOffer.id}
                          onClick={() => void handleWithdraw(myOffer, order)}
                          className="px-3.5 py-2 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 text-xs font-bold cursor-pointer"
                        >
                          {busyId === myOffer.id ? 'جارٍ السحب...' : 'سحب العرض'}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      disabled={!isApproved}
                      onClick={() => openOfferForm(order, myOffer)}
                      className="px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {myOffer ? 'تعديل العرض' : '+ تقديم عرض سعر'}
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
