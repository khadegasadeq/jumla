import { useState } from 'react'
import {
  formatDateArabic,
  formatRemainingTime,
  getOrderComputedState,
} from '../merchantHelpers'

export default function MyOrdersPage({
  currentUser,
  appData,
  onOpenOrder,
  onExtendDeadline,
  onCancelOrder,
  onNavigate,
}) {
  const [filterTab, setFilterTab] = useState('all') // 'all' | 'created' | 'joined'
  const [feedback, setFeedback] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyOrderId, setBusyOrderId] = useState('')

  async function handleExtend(order) {
    setFeedback('')
    setActionError('')
    setBusyOrderId(order.id)
    try {
      await onExtendDeadline(order.id, 7)
      setFeedback(`تم تمديد مدة الطلب ${order.code} لمدة 7 أيام إضافية.`)
    } catch (err) {
      setActionError(err?.message || 'تعذر تمديد مدة الطلب.')
    } finally {
      setBusyOrderId('')
    }
  }

  async function handleCancel(order) {
    setFeedback('')
    setActionError('')
    setBusyOrderId(order.id)
    try {
      await onCancelOrder(order.id)
      setFeedback(`تم إلغاء الطلب ${order.code}.`)
    } catch (err) {
      setActionError(err?.message || 'تعذر إلغاء الطلب.')
    } finally {
      setBusyOrderId('')
    }
  }

  const myOrders = (appData.groupOrders || [])
    .filter((order) => {
      const isCreator = order.createdBy === currentUser.id
      const isParticipant = (order.participants || []).some(
        (p) => p.merchantId === currentUser.id,
      )
      if (!isCreator && !isParticipant) return false
      if (filterTab === 'created') return isCreator
      if (filterTab === 'joined') return isParticipant && !isCreator
      return true
    })
    .map((order) => ({
      order,
      state: getOrderComputedState(order, appData.supplierOffers),
      isCreator: order.createdBy === currentUser.id,
      myParticipation: (order.participants || []).find(
        (p) => p.merchantId === currentUser.id,
      ),
    }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2942]">طلباتي</h2>
          <p className="text-sm text-slate-600">
            جميع الطلبات الجماعية التي أنشأتها أو شاركت فيها مع إدارة الطلبات المنتهية.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('create-order')}
          className="px-4 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-sm font-bold transition cursor-pointer shrink-0"
        >
          + إنشاء طلب جديد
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

      {/* تبويبات التصفية */}
      <div className="inline-flex bg-white border border-slate-200 rounded-xl p-1 gap-1">
        {[
          { id: 'all', label: 'الكل' },
          { id: 'created', label: 'التي أنشأتها' },
          { id: 'joined', label: 'التي شاركت بها' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterTab(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              filterTab === tab.id
                ? 'bg-[#0f2942] text-white'
                : 'text-slate-600 hover:text-[#0f2942]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {myOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد طلبات ضمن هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {myOrders.map(({ order, state, isCreator, myParticipation }) => (
            <article
              key={order.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-slate-400 font-semibold">{order.code}</span>
                    {isCreator && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#e6eef7] text-[#0f2942]">
                        صاحب الإعلان
                      </span>
                    )}
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${state.badge.tone}`}>
                      {state.badge.label}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0f2942]">{order.title}</h3>
                  <p className="text-xs text-slate-500">
                    المنطقة: {order.deliveryArea} • آخر موعد: {formatDateArabic(order.deadline)} (
                    {formatRemainingTime(order.deadline)})
                  </p>
                </div>

                <div className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 shrink-0">
                  <div>
                    الكمية المجمعة:{' '}
                    <strong className="text-[#0f2942]">
                      {state.collectedQuantity} / {order.minimumQuantity}
                    </strong>{' '}
                    ({state.completion.percentage}%)
                  </div>
                  {myParticipation && (
                    <div className="mt-1">
                      مشاركتك:{' '}
                      <strong className="text-[#0f2942]">
                        {myParticipation.quantity} {order.unit}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* إجراءات تمديد المدة أو الإلغاء عند انتهاء المدة دون بلوغ الحد الأدنى */}
              {state.canExtendOrCancel && isCreator && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs font-semibold text-amber-900">
                    انتهت مدة هذا الطلب دون بلوغ الحد الأدنى ({state.collectedQuantity} من{' '}
                    {order.minimumQuantity}). يمكنك تمديد المدة أو إلغاء الطلب:
                  </p>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleExtend(order)}
                      className="px-3 py-1.5 rounded-lg bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                      {busyOrderId === order.id ? 'جارٍ التحديث...' : 'تمديد 7 أيام'}
                    </button>
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleCancel(order)}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                      إلغاء الطلب
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onOpenOrder(order.id)}
                  className="px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold transition cursor-pointer"
                >
                  عرض تفاصيل الطلب
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
