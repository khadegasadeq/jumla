import { useState } from 'react'
import { Check } from 'lucide-react'
import { formatDateArabic } from '../../merchant/merchantHelpers'

export default function AdminSupplierReviewPage({
  appData,
  onApproveSupplier,
  onRejectSupplier,
}) {
  const [rejectionReasons, setRejectionReasons] = useState({})
  const [errorById, setErrorById] = useState({})
  const [busyById, setBusyById] = useState({})
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')

  const suppliers = (appData.users || []).filter((u) => u.role === 'supplier')
  const pendingSuppliers = suppliers.filter((u) => u.accountStatus === 'pending_review')
  const reviewedSuppliers = suppliers.filter((u) => u.accountStatus !== 'pending_review')

  async function handleApprove(sup, successMessage) {
    if (busyById[sup.id]) return
    setFeedback('')
    setActionError('')
    setErrorById((prev) => ({ ...prev, [sup.id]: '' }))

    try {
      setBusyById((prev) => ({ ...prev, [sup.id]: true }))
      await onApproveSupplier(sup.id)
      setFeedback(successMessage)
    } catch (error) {
      setActionError(
        error?.message || 'تعذر اعتماد المورد في قاعدة البيانات. يرجى المحاولة مرة أخرى.',
      )
    } finally {
      setBusyById((prev) => ({ ...prev, [sup.id]: false }))
    }
  }

  async function handleReject(supplierId) {
    if (busyById[supplierId]) return
    const reason = (rejectionReasons[supplierId] || '').trim()
    if (!reason) {
      setErrorById((prev) => ({
        ...prev,
        [supplierId]: 'يرجى كتابة سبب الرفض قبل تأكيد رفض الطلب.',
      }))
      return
    }
    setFeedback('')
    setActionError('')
    setErrorById((prev) => ({ ...prev, [supplierId]: '' }))

    try {
      setBusyById((prev) => ({ ...prev, [supplierId]: true }))
      await onRejectSupplier(supplierId, reason)
      setFeedback('تم رفض طلب المورد وحفظ سبب الرفض.')
    } catch (error) {
      const message =
        error?.message || 'تعذر حفظ رفض طلب المورد في قاعدة البيانات. يرجى المحاولة مرة أخرى.'
      setErrorById((prev) => ({
        ...prev,
        [supplierId]: message,
      }))
      setActionError(message)
    } finally {
      setBusyById((prev) => ({ ...prev, [supplierId]: false }))
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">مراجعة طلبات الموردين</h2>
        <p className="text-sm text-slate-600">
          عند قبول المورد يتمكن فوراً من تسجيل الدخول ونشر منتجاته في المنصة.
        </p>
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

      {/* طلبات قيد المراجعة */}
      <section className="space-y-3">
        <h3 className="text-base font-bold text-[#0f2942]">
          طلبات تسجيل جديدة بانتظار القرار ({pendingSuppliers.length})
        </h3>

        {pendingSuppliers.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            لا توجد طلبات موردين جديدة بانتظار المراجعة.
          </div>
        ) : (
          <div className="space-y-4">
            {pendingSuppliers.map((sup) => (
              <article
                key={sup.id}
                className="bg-white rounded-2xl border border-amber-300 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      قيد مراجعة الإدارة
                    </span>
                    <h4 className="text-base font-bold text-[#0f2942] mt-1.5">
                      {sup.businessName}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      المسؤول: {sup.name} • الجوال: <span dir="ltr">{sup.phone}</span> • المنطقة:{' '}
                      {sup.area}، تعز
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      مناطق التوصيل المغطاة:{' '}
                      <strong>{(sup.deliveryAreas || [sup.area]).join('، ')}</strong>
                    </p>
                    {sup.createdAt && (
                      <p className="text-[11px] text-slate-400 mt-1">
                        تاريخ الطلب: {formatDateArabic(sup.createdAt)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(busyById[sup.id])}
                    onClick={() =>
                      handleApprove(
                        sup,
                        `تم قبول واعتماد المورد «${sup.businessName}» ويمكنه الآن الدخول ونشر منتجاته.`,
                      )
                    }
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {busyById[sup.id]
                      ? 'جارٍ الاعتماد...'
                      : <span className="inline-flex items-center gap-1"><Check aria-hidden="true" size={14} strokeWidth={2} />قبول واعتماد المورد</span>}
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    في حال الرفض، اكتب سبب الرفض:
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={rejectionReasons[sup.id] || ''}
                      onChange={(e) =>
                        setRejectionReasons((prev) => ({ ...prev, [sup.id]: e.target.value }))
                      }
                      placeholder="مثال: عدم اكتمال بيانات المستودع أو عدم تغطية نطاق تعز..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busyById[sup.id])}
                      onClick={() => handleReject(sup.id)}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      {busyById[sup.id] ? 'جارٍ الحفظ...' : 'رفض الطلب'}
                    </button>
                  </div>
                  {errorById[sup.id] && (
                    <p className="text-xs text-red-600 font-semibold">{errorById[sup.id]}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* سجل الموردين المعتمدين / المرفوضين */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="text-base font-bold text-[#0f2942]">
          الموردون المراجعون ({reviewedSuppliers.length})
        </h3>
        <div className="divide-y divide-slate-100 text-xs">
          {reviewedSuppliers.map((sup) => (
            <div key={sup.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <span className="font-bold text-[#0f2942]">{sup.businessName}</span>{' '}
                <span className="text-slate-500">
                  ({sup.name} • {sup.area})
                </span>
                {sup.accountStatus === 'rejected' && sup.rejectionReason && (
                  <p className="text-red-600 mt-0.5">سبب الرفض: {sup.rejectionReason}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full font-bold border ${
                    sup.accountStatus === 'approved'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : sup.accountStatus === 'rejected'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-slate-100 text-slate-600 border-slate-300'
                  }`}
                >
                  {sup.accountStatus === 'approved'
                    ? 'معتمد'
                    : sup.accountStatus === 'rejected'
                      ? 'مرفوض'
                      : 'موقوف'}
                </span>
                {sup.accountStatus === 'rejected' && (
                  <button
                    type="button"
                    disabled={Boolean(busyById[sup.id])}
                    onClick={() =>
                      handleApprove(
                        sup,
                        `تم إعادة قبول المورد «${sup.businessName}».`,
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#0f2942] disabled:opacity-60 text-white font-bold cursor-pointer"
                  >
                    {busyById[sup.id] ? 'جارٍ الاعتماد...' : 'اعتماد الآن'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
