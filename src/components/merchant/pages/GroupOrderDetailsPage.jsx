
import { useMemo, useState } from 'react'
import { ArrowRight, Check, MessageCircle, Trophy, Vote } from 'lucide-react'
import {
  calculateMerchantInvoices,
  calculateTotalCost,
  checkSupplierEligibility,
  formatYER,
} from '../../../domain/calculations'
import {
  formatDateArabic,
  formatRemainingTime,
  getOrderComputedState,
} from '../merchantHelpers'

export default function GroupOrderDetailsPage({
  order,
  currentUser,
  appData,
  onBack,
  onJoinOrUpdate,
  onWithdraw,
  onVoteOffer,
  onSelectFinalOffer,
  onUpdateAgreement,
  onConfirmDelivery,
  onOpenOrderMessages,
}) {
  const state = getOrderComputedState(order, appData.supplierOffers)

  const myParticipation = (order.participants || []).find(
    (p) => p.merchantId === currentUser.id,
  )

  const isCreator = order.createdBy === currentUser.id

  const [joinQty, setJoinQty] = useState(myParticipation?.quantity || 10)
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyAction, setBusyAction] = useState('')
  const [offerPendingConfirmation, setOfferPendingConfirmation] = useState(null)
  const [agreementDraft, setAgreementDraft] = useState(
    order.paymentDeliveryAgreement || {
      paymentMethod: 'الدفع عند الاستلام',
      deliveryLocation: `${order.deliveryArea}، تعز`,
      expectedWindow: 'خلال 48 ساعة',
      notes: '',
    },
  )
  const [editingAgreement, setEditingAgreement] = useState(false)


  // تقييم عروض الموردين وترتيب المؤهلين بالتكلفة الإجمالية الأقل
  const evaluatedOffers = useMemo(() => {
    const orderOffers = (appData.supplierOffers || []).filter(
      (offer) => offer.orderId === order.id,
    )

    const eligible = []
    const excluded = []

    orderOffers.forEach((offer) => {
      const eligibility = checkSupplierEligibility({
        offer,
        collectedQuantity: state.collectedQuantity,
        deliveryArea: order.deliveryArea,
      })

      const costSummary = calculateTotalCost({
        unitPrice: offer.unitPrice,
        totalQuantity: state.collectedQuantity,
        transportCost: offer.transportCost,
      })

      const entry = {
        offer,
        eligibility,
        costSummary,
      }

      if (eligibility.eligible) {
        eligible.push(entry)
      } else {
        excluded.push(entry)
      }
    })

    eligible.sort((a, b) => a.costSummary.totalCost - b.costSummary.totalCost)

    return { eligible, excluded }
  }, [
    appData.supplierOffers,
    order.id,
    order.deliveryArea,
    state.collectedQuantity,
  ])


  // حساب إجمالي الأصوات لكل عرض
  const voteCounts = useMemo(() => {
    const counts = {}

    Object.values(order.votes || {}).forEach((offerId) => {
      counts[offerId] = (counts[offerId] || 0) + 1
    })

    return counts
  }, [order.votes])

  const myVotedOfferId = order.votes?.[currentUser.id] || null

  // العرض المعتمد لعرض توزيع تكلفة النقل
  const previewOffer =
    state.selectedOffer || evaluatedOffers.eligible[0]?.offer || null

  const invoicePreview = useMemo(() => {
    if (!previewOffer || state.collectedQuantity === 0) return null

    return calculateMerchantInvoices({
      participants: order.participants,
      unitPrice: previewOffer.unitPrice,
      transportCost: previewOffer.transportCost,
    })
  }, [previewOffer, order.participants, state.collectedQuantity])

  const myDeliveryConfirmedAt =
    order.deliveryConfirmations?.[currentUser.id] || null

  async function handleJoinSubmit(event) {
    event.preventDefault()
    setFeedback('')
    setActionError('')

    const numQty = Number(joinQty)

    if (!Number.isFinite(numQty) || numQty <= 0) {
      setActionError('يرجى إدخال كمية صالحة أكبر من صفر.')
      return
    }

    setBusyAction('join')
    try {
      await onJoinOrUpdate(order.id, Math.round(numQty))
      setFeedback(
        myParticipation
          ? 'تم تحديث كمية مشاركتك بنجاح وحساب الإجمالي المجمع تلقائياً.'
          : 'تم تسجيل انضمامك في الطلب الجماعي بنجاح.',
      )
    } catch (err) {
      setActionError(err?.message || 'تعذر حفظ المشاركة في قاعدة البيانات.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleWithdrawClick() {
    setFeedback('')
    setActionError('')

    if (state.isSent) {
      setActionError('لا يمكن التراجع عن المشاركة بعد إرسال الطلب إلى المورد.')
      return
    }

    setBusyAction('withdraw')
    try {
      await onWithdraw(order.id)
      setFeedback('تم سحب مشاركتك وخصم كميتك من إجمالي الطلب تلقائياً.')
    } catch (err) {
      setActionError(err?.message || 'تعذر سحب المشاركة من الطلب.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleSaveAgreement(event) {
    event.preventDefault()
    setFeedback('')
    setActionError('')
    setBusyAction('agreement')
    try {
      await onUpdateAgreement(order.id, agreementDraft)
      setEditingAgreement(false)
      setFeedback('تم حفظ اتفاق الدفع والتسليم في قاعدة البيانات.')
    } catch (err) {
      setActionError(err?.message || 'تعذر حفظ اتفاق الدفع والتسليم.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleVote(offer) {
    setFeedback('')
    setActionError('')
    setBusyAction(`vote-${offer.id}`)
    try {
      await onVoteOffer(order.id, offer.id)
      setFeedback(`تم تسجيل صوتك الاستشاري لصالح ${offer.supplierName}.`)
    } catch (err) {
      setActionError(err?.message || 'تعذر تسجيل الصوت.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleSelectFinal(offer) {
    setFeedback('')
    setActionError('')
    setBusyAction(`select-${offer.id}`)
    try {
      await onSelectFinalOffer(order.id, offer.id)
      setOfferPendingConfirmation(null)
      setFeedback(
        `تم اعتماد ${offer.supplierName} كمورد نهائي وإرسال الطلب إليه بنجاح.`,
      )
    } catch (err) {
      setActionError(err?.message || 'تعذر اعتماد العرض النهائي.')
    } finally {
      setBusyAction('')
    }
  }

  async function handleConfirmDeliveryClick() {
    setFeedback('')
    setActionError('')
    setBusyAction('confirm-delivery')
    try {
      await onConfirmDelivery(order.id)
      setFeedback('تم تأكيد استلام البضائع بنجاح.')
    } catch (err) {
      setActionError(err?.message || 'تعذر تأكيد استلام البضائع.')
    } finally {
      setBusyAction('')
    }
  }

  return (
    <div className="space-y-6">
      {offerPendingConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="final-offer-confirm-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-4"
            dir="rtl"
          >
            <div>
              <h2 id="final-offer-confirm-title" className="text-lg font-extrabold text-[#0f2942]">
                تأكيد اعتماد عرض المورد
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                المورد المختار: <strong className="text-[#0f2942]">{offerPendingConfirmation.offer.supplierName}</strong>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                التكلفة الإجمالية: <strong className="text-[#0f2942]">{formatYER(offerPendingConfirmation.costSummary.totalCost)}</strong>
              </p>
            </div>
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">
              سيؤدي الاعتماد إلى إرسال الطلب النهائي إلى المورد. بعد الإرسال ستُقفل كميات المشاركين، ولن يمكن تعديلها أو سحب المشاركة.
            </p>
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => void handleSelectFinal(offerPendingConfirmation.offer)}
                className="flex-1 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {busyAction ? 'جارٍ الاعتماد والإرسال...' : 'تأكيد الاعتماد والإرسال'}
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => setOfferPendingConfirmation(null)}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                إلغاء
              </button>
            </div>
          </section>
        </div>
      )}
      {/* رأس الصفحة */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-10 items-center rounded-lg border border-[#c8daee] bg-white px-3 text-sm font-bold text-[#0f2942] transition hover:bg-[#f2f6fb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942] focus-visible:ring-offset-2 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5"><ArrowRight aria-hidden="true" size={16} strokeWidth={1.8} />العودة إلى الطلبات الجماعية</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold text-[#0f2942]">{order.title}</h2>
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${state.badge.tone}`}
            >
              {state.badge.label}
            </span>
          </div>

          <p className="text-xs text-slate-500">
            {order.code} • الموقع: {order.deliveryArea} •{' '}
            {formatRemainingTime(order.deadline)} (
            حتى {formatDateArabic(order.deadline)})
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenOrderMessages(order.id)}
          className="px-4 py-2 rounded-xl border border-[#0f2942] text-[#0f2942] hover:bg-[#f2f6fb] text-xs font-bold transition cursor-pointer shrink-0"
        >
          <span className="inline-flex items-center gap-1.5"><MessageCircle aria-hidden="true" size={16} strokeWidth={1.8} />محادثة هذا الطلب</span>
        </button>
      </div>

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

      {/* نسبة الاكتمال + الانضمام / التراجع */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0f2942]">
              التجميع ونسبة اكتمال الحد الأدنى
            </h3>
            <span className="text-lg font-extrabold text-[#0f2942]">
              {state.completion.percentage}%
            </span>
          </div>

          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                state.completion.isMinimumMet
                  ? 'bg-emerald-600'
                  : 'bg-[#0f2942]'
              }`}
              style={{ width: `${state.completion.percentage}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">الكمية المجمعة</div>
              <div className="text-base font-extrabold text-[#0f2942]">
                {state.collectedQuantity}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">الحد الأدنى</div>
              <div className="text-base font-extrabold text-[#0f2942]">
                {order.minimumQuantity}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-500">
                المتبقي للحد الأدنى
              </div>
              <div className="text-base font-extrabold text-[#0f2942]">
                {state.completion.remainingQuantity}
              </div>
            </div>
          </div>

          {order.notes && (
            <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <strong>ملاحظات الإعلان:</strong> {order.notes}
            </p>
          )}

          {/* جدول المشاركين */}
          <div>
            <h4 className="text-sm font-bold text-[#0f2942] mb-2">
              التجار المشاركون ({order.participants?.length || 0})
            </h4>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">التاجر</th>
                    <th className="py-2.5 px-3 font-bold">المنطقة</th>
                    <th className="py-2.5 px-3 font-bold">
                      الكمية ({order.unit})
                    </th>
                    <th className="py-2.5 px-3 font-bold">النسبة</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {(order.participants || []).map((participant) => {
                    const ratio =
                      state.collectedQuantity > 0
                        ? (
                            (participant.quantity /
                              state.collectedQuantity) *
                            100
                          ).toFixed(1)
                        : '0.0'

                    return (
                      <tr
                        key={participant.merchantId}
                        className={
                          participant.merchantId === currentUser.id
                            ? 'bg-[#f2f6fb]'
                            : 'bg-white'
                        }
                      >
                        <td className="py-2.5 px-3 font-semibold text-[#0f2942]">
                          {participant.merchantName}

                          {participant.merchantId === currentUser.id && (
                            <span className="mr-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#0f2942] text-white">
                              أنت
                            </span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-slate-600">
                          {participant.area}
                        </td>

                        <td className="py-2.5 px-3 font-bold">
                          {participant.quantity}
                        </td>

                        <td className="py-2.5 px-3 text-slate-600">
                          {ratio}%
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* صندوق الانضمام / التراجع / تأكيد الاستلام */}
        <section className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-[#0f2942]">
              {myParticipation
                ? 'إدارة مشاركتك في الطلب'
                : 'الانضمام للطلب الجماعي'}
            </h3>

            {state.isCancelled ? (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                هذا الطلب ملغي ولا يمكن الانضمام إليه أو تعديله.
              </div>
            ) : state.isExpired && !state.isSent ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold leading-relaxed">
                انتهت مدة هذا الطلب الجماعي.{' '}
                {isCreator
                  ? 'يمكنك تمديد المدة أو إلغاء الطلب من صفحة «طلباتي».'
                  : 'لا يمكن الانضمام حالياً ما لم يقم صاحب الإعلان بتمديد المدة.'}
              </div>
            ) : state.isSent ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs leading-relaxed">
                  تم إرسال هذا الطلب رسمياً إلى المورد (
                  {state.selectedOffer?.supplierName}).{' '}
                  <strong>
                    يُمنع التراجع عن المشاركة أو تعديل الكمية بعد الإرسال.
                  </strong>
                </div>

                {myParticipation && (
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                    {(order.status === 'shipped' || order.status === 'delivered') && (
                      <p className="text-xs leading-5 text-slate-600">
                        الشحن/التسليم المذكور بلاغ من المورد؛ تأكيد استلام حصتك إجراء مستقل تقوم به أنت.
                      </p>
                    )}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">كميتك المعتمدة:</span>
                      <span className="font-bold text-[#0f2942]">
                        {myParticipation.quantity} {order.unit}
                      </span>
                    </div>

                    {myDeliveryConfirmedAt ? (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                        <span className="inline-flex items-center gap-1"><Check aria-hidden="true" size={14} strokeWidth={2} />تم تأكيد استلامك للبضائع بتاريخ{' '}</span>
                        {formatDateArabic(myDeliveryConfirmedAt)}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void handleConfirmDeliveryClick()}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold transition cursor-pointer"
                      >
                        {busyAction === 'confirm-delivery'
                          ? 'جارٍ تأكيد الاستلام...'
                          : 'تأكيد استلام البضائع عند الوصول'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleJoinSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="join-qty"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    الكمية المطلوبة ({order.unit})
                  </label>

                  <input
                    id="join-qty"
                    type="number"
                    min="1"
                    value={joinQty}
                    onChange={(e) => setJoinQty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={Boolean(busyAction)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white text-sm font-bold transition cursor-pointer"
                >
                  {busyAction === 'join'
                    ? 'جارٍ الحفظ...'
                    : myParticipation
                      ? 'تحديث كمية المشاركة'
                      : 'تأكيد الانضمام للطلب'}
                </button>

                {myParticipation && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void handleWithdrawClick()}
                    className="w-full py-2.5 px-4 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 text-xs font-bold transition cursor-pointer"
                  >
                    {busyAction === 'withdraw'
                      ? 'جارٍ سحب المشاركة...'
                      : 'التراجع عن المشاركة (وخصم الكمية تلقائياً)'}
                  </button>
                )}
              </form>
            )}
          </div>

          {/* قسم اتفاق الدفع والتسليم */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#0f2942]">
                اتفاق الدفع والتسليم
              </h3>

              {isCreator && !state.isSent && !state.isCancelled && (
                <button
                  type="button"
                  onClick={() => setEditingAgreement((prev) => !prev)}
                  className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
                >
                  {editingAgreement ? 'إلغاء' : 'تعديل'}
                </button>
              )}
            </div>

            {editingAgreement ? (
              <form
                onSubmit={handleSaveAgreement}
                className="space-y-2.5 text-xs"
              >
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    آلية الدفع
                  </label>

                  <input
                    type="text"
                    value={agreementDraft.paymentMethod}
                    onChange={(e) =>
                      setAgreementDraft((prev) => ({
                        ...prev,
                        paymentMethod: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    نقطة التسليم
                  </label>

                  <input
                    type="text"
                    value={agreementDraft.deliveryLocation}
                    onChange={(e) =>
                      setAgreementDraft((prev) => ({
                        ...prev,
                        deliveryLocation: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    موعد التسليم المتوقع
                  </label>

                  <input
                    type="text"
                    value={agreementDraft.expectedWindow}
                    onChange={(e) =>
                      setAgreementDraft((prev) => ({
                        ...prev,
                        expectedWindow: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    شروط إضافية
                  </label>

                  <textarea
                    rows={2}
                    value={agreementDraft.notes}
                    onChange={(e) =>
                      setAgreementDraft((prev) => ({
                        ...prev,
                        notes: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <button
                  type="submit"
                  disabled={Boolean(busyAction)}
                  className="w-full py-2 rounded-xl bg-[#0f2942] disabled:opacity-60 text-white font-bold cursor-pointer"
                >
                  {busyAction === 'agreement' ? 'جارٍ الحفظ...' : 'حفظ الاتفاق'}
                </button>
              </form>
            ) : (
              <div className="space-y-2 text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500">آلية الدفع:</span>{' '}
                  <strong className="text-[#0f2942]">
                    {agreementDraft.paymentMethod}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-500">نقطة التسليم:</span>{' '}
                  <strong>{agreementDraft.deliveryLocation}</strong>
                </div>

                <div>
                  <span className="text-slate-500">الإطار الزمني:</span>{' '}
                  <strong>{agreementDraft.expectedWindow}</strong>
                </div>

                {agreementDraft.notes && (
                  <div>
                    <span className="text-slate-500">ملاحظات الاتفاق:</span>{' '}
                    {agreementDraft.notes}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* الموردون المؤهلون والاستطلاع الاستشاري */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#0f2942]">
              عروض الموردين المؤهلين (مرتبة بالتكلفة الإجمالية الأقل)
            </h3>

            <p className="text-xs text-slate-500">
              الاستطلاع الاستشاري: صوت واحد لكل تاجر مشارك، ويمتلك صاحب الإعلان
              قرار اعتماد المورد النهائي دون إلزام بأعلى الأصوات.
            </p>
          </div>
        </div>

        <div className="space-y-3">

          {/* ترشيح النظام: يظهر دائماً دون انتظار تحليل الذكاء الاصطناعي */}
          {evaluatedOffers.eligible.length > 0 && (
            <div className="rounded-2xl border border-[#c8daee] bg-white shadow-sm overflow-hidden">
              <div className="bg-[#0f2942] px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-white">
                  <Trophy aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
                  <div>
                    <h4 className="font-bold text-sm">ترشيح النظام</h4>
                    <p className="text-[10px] text-slate-300">
                      بناءً على التكلفة الإجمالية للعروض المؤهلة
                    </p>
                  </div>
                </div>

                <span className="text-[10px] bg-white/15 text-white px-2.5 py-1 rounded-full">
                  حسابات المنصة
                </span>
              </div>

              {(() => {
                const best = evaluatedOffers.eligible[0]
                const { offer, costSummary } = best

                return (
                  <div className="p-4 space-y-3">
                    <div>
                      <p className="text-xs text-slate-500 mb-1">
                        المورد الأقل تكلفة
                      </p>

                      <h3 className="text-lg font-extrabold text-[#0f2942]">
                        {offer.supplierName}
                      </h3>

                      <span className="inline-block mt-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                        الأقل تكلفة بين العروض المؤهلة
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="bg-[#f2f6fb] rounded-xl p-3">
                        <p className="text-[10px] text-slate-500 mb-1">
                          التكلفة الإجمالية
                        </p>

                        <p className="text-sm font-extrabold text-[#0f2942]">
                          {formatYER(costSummary.totalCost)}
                        </p>
                      </div>

                      <div className="bg-[#f2f6fb] rounded-xl p-3">
                        <p className="text-[10px] text-slate-500 mb-1">
                          مدة التوريد
                        </p>

                        <p className="text-sm font-extrabold text-[#0f2942]">
                          {offer.deliveryLeadDays} يوم
                        </p>
                      </div>

                      <div className="bg-[#f2f6fb] rounded-xl p-3">
                        <p className="text-[10px] text-slate-500 mb-1">
                          الكمية المتاحة
                        </p>

                        <p className="text-sm font-extrabold text-[#0f2942]">
                          {offer.availableQuantity} {order.unit}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-6">
                      تم ترشيح هذا المورد لأنه يقدم أقل تكلفة إجمالية وفق
                      العروض المؤهلة وبيانات الطلب الحالية.
                    </p>

                    <div className="border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                      الترشيح استرشادي، والقرار النهائي لصاحب الطلب.
                    </div>
                  </div>
                )
              })()}
            </div>
          )}

        </div>

        {evaluatedOffers.eligible.length === 0 ? (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600 text-center">
            لا توجد عروض موردين مؤهلة حالياً للكمية المجمعة (
            {state.collectedQuantity}) ومنطقة التوصيل ({order.deliveryArea}).
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {evaluatedOffers.eligible.map(
              ({ offer, costSummary }, index) => {
                const votesForOffer = voteCounts[offer.id] || 0
                const isMyVote = myVotedOfferId === offer.id
                const isSelectedFinal =
                  order.selectedOfferId === offer.id

                return (
                  <div
                    key={offer.id}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isSelectedFinal
                        ? 'border-emerald-500 bg-emerald-50/40 ring-2 ring-emerald-200'
                        : index === 0
                          ? 'border-[#0f2942] bg-[#f2f6fb]/60'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#0f2942]">
                            {offer.supplierName}
                          </span>

                          {index === 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0f2942] text-white">
                              الأقل تكلفة
                            </span>
                          )}

                          {isSelectedFinal && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                              المورد المعتمد
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-slate-500 mt-0.5">
                          مدة التوريد: {offer.deliveryLeadDays} يوم • المتاح:{' '}
                          {offer.availableQuantity}
                        </p>
                      </div>

                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-[#0f2942]">
                        <span className="inline-flex items-center gap-1"><Vote aria-hidden="true" size={14} strokeWidth={1.8} />{votesForOffer} أصوات</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs bg-white p-2.5 rounded-xl border border-slate-200">
                      <div>
                        <div className="text-[10px] text-slate-500">
                          سعر الوحدة
                        </div>

                        <div className="font-bold text-[#0f2942]">
                          {formatYER(offer.unitPrice)}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] text-slate-500">
                          النقل
                        </div>

                        <div className="font-bold text-[#0f2942]">
                          {formatYER(offer.transportCost)}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] text-slate-500">
                          التكلفة الإجمالية
                        </div>

                        <div className="font-extrabold text-[#0f2942]">
                          {formatYER(costSummary.totalCost)}
                        </div>
                      </div>
                    </div>

                    {offer.notes && (
                      <p className="text-xs text-slate-600">
                        {offer.notes}
                      </p>
                    )}

                    {!state.isSent && !state.isCancelled && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {myParticipation && (
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void handleVote(offer)}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer disabled:opacity-60 ${
                              isMyVote
                                ? 'bg-[#0f2942] text-white border-[#0f2942]'
                                : 'bg-white text-[#0f2942] border-[#0f2942]/40 hover:bg-[#f2f6fb]'
                            }`}
                          >
                            {busyAction === `vote-${offer.id}`
                              ? 'جارٍ التصويت...'
                              : isMyVote
                                ? <span className="inline-flex items-center gap-1"><Check aria-hidden="true" size={14} />صوتك مسجل هنا</span>
                                : 'تصويت لهذا المورد'}
                          </button>
                        )}

                        {isCreator && state.completion.isMinimumMet && (
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => setOfferPendingConfirmation({
                              offer,
                              costSummary,
                            })}
                            className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white transition cursor-pointer"
                          >
                            {busyAction === `select-${offer.id}`
                              ? 'جارٍ الاعتماد...'
                              : 'اعتماد نهائي وإرسال للمورد'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              },
            )}
          </div>
        )}

        {/* العروض المستبعدة مع بيان السبب */}
        {evaluatedOffers.excluded.length > 0 && (
          <div className="pt-2 space-y-2">
            <h4 className="text-xs font-bold text-slate-600">
              عروض مستبعدة لعدم استيفاء شروط الأهلية (
              {evaluatedOffers.excluded.length})
            </h4>

            <div className="space-y-2">
              {evaluatedOffers.excluded.map(
                ({ offer, eligibility, costSummary }) => (
                  <div
                    key={offer.id}
                    className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-slate-800">
                        {offer.supplierName} — تكلفة افتراضية{' '}
                        {formatYER(costSummary.totalCost)}
                      </div>

                      <ul className="list-disc list-inside text-amber-900 mt-1 space-y-0.5">
                        {eligibility.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    </div>

                    <span className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                      غير مؤهل
                    </span>
                  </div>
                ),
              )}
            </div>
          </div>
        )}
      </section>

      {/* توزيع تكلفة النقل والفواتير حسب كمية كل تاجر */}
      {invoicePreview && previewOffer && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0f2942]">
                توزيع تكلفة النقل والفاتورة لكل تاجر
              </h3>

              <p className="text-xs text-slate-500">
                محسوبة وفق عرض «{previewOffer.supplierName}» (
                {formatYER(previewOffer.unitPrice)} للوحدة +{' '}
                {formatYER(previewOffer.transportCost)} تكلفة نقل موزعة بدقة
                دون فروقات تقريب).
              </p>
            </div>

            <div className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#e6eef7] text-[#0f2942]">
              الإجمالي الكلي: {formatYER(invoicePreview.summary.totalCost)}
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">التاجر</th>
                  <th className="py-2.5 px-3 font-bold">الكمية</th>
                  <th className="py-2.5 px-3 font-bold">نسبة المشاركة</th>
                  <th className="py-2.5 px-3 font-bold">قيمة البضاعة</th>
                  <th className="py-2.5 px-3 font-bold">حصة النقل</th>
                  <th className="py-2.5 px-3 font-bold">الإجمالي المستحق</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {invoicePreview.breakdown.map((row) => (
                  <tr
                    key={row.merchantId}
                    className={
                      row.merchantId === currentUser.id
                        ? 'bg-[#f2f6fb]'
                        : 'bg-white'
                    }
                  >
                    <td className="py-2.5 px-3 font-bold text-[#0f2942]">
                      {row.merchantName}
                    </td>

                    <td className="py-2.5 px-3">{row.quantity}</td>

                    <td className="py-2.5 px-3">
                      {(row.shareRatio * 100).toFixed(1)}%
                    </td>

                    <td className="py-2.5 px-3">
                      {formatYER(row.goodsCost)}
                    </td>

                    <td className="py-2.5 px-3 font-semibold">
                      {formatYER(row.transportShare)}
                    </td>

                    <td className="py-2.5 px-3 font-extrabold text-[#0f2942]">
                      {formatYER(row.totalDue)}
                    </td>
                  </tr>
                ))}
              </tbody>

              <tfoot className="bg-slate-50 border-t border-slate-200 font-extrabold text-[#0f2942]">
                <tr>
                  <td className="py-2.5 px-3">المجموع</td>

                  <td className="py-2.5 px-3">
                    {invoicePreview.summary.totalQuantity}
                  </td>

                  <td className="py-2.5 px-3">100%</td>

                  <td className="py-2.5 px-3">
                    {formatYER(invoicePreview.summary.goodsCost)}
                  </td>

                  <td className="py-2.5 px-3">
                    {formatYER(invoicePreview.summary.transportCost)}
                  </td>

                  <td className="py-2.5 px-3">
                    {formatYER(invoicePreview.summary.totalCost)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
