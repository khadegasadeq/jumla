
import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { formatYER } from '../../../domain/calculations'
import { SUPPLIER_STAGES } from '../supplierHelpers'

export default function SupplierOrderManagementPage({
  assignedOrders = [],
  ordersLoading = false,
  ordersError = '',
  onAdvanceOrderStage,
}) {
  const [feedback, setFeedback] = useState('')
  const [updatingOrderId, setUpdatingOrderId] = useState('')

  async function handleAdvance(orderId, orderCode, nextStage) {
    setFeedback('')
    setUpdatingOrderId(orderId)

    try {
      await onAdvanceOrderStage(orderId, nextStage.key)

      setFeedback(
        `تم تحديث حالة الطلب ${orderCode} إلى «${nextStage.label}» وحفظها في قاعدة البيانات.`,
      )
    } catch (error) {
      setFeedback(
        error.message || 'تعذر تحديث حالة الطلب. حاولي مرة أخرى.',
      )
    } finally {
      setUpdatingOrderId('')
    }
  }

  if (ordersLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        جار تحميل الطلبات...
      </div>
    )
  }

  if (ordersError) {
    return (
      <div className="bg-red-50 rounded-2xl border border-red-200 p-5 text-sm text-red-700">
        تعذر تحميل الطلبات: {ordersError}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">
          إدارة الطلبات والتسلسل التنفيذي
        </h2>
        <p className="text-sm text-slate-600">
          تتبع مراحل كل طلب بالتسلسل المنطقي الصارم: أُرسل للمورد <ArrowRight aria-hidden="true" className="inline-block align-middle" size={14} /> قيد التنفيذ <ArrowRight aria-hidden="true" className="inline-block align-middle" size={14} /> تم الشحن.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#f2f6fb] border border-[#c8daee] text-[#0f2942] text-sm font-semibold">
          {feedback}
        </div>
      )}

      {assignedOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد طلبات لإدارتها حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {assignedOrders.map(({ order, collectedQuantity, costSummary, stage, nextStage }) => {
            const currentStageIndex = SUPPLIER_STAGES.findIndex(
              (item) => item.key === stage,
            )

            const isUpdating = updatingOrderId === order.id

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-400">
                      {order.code || order.id}
                    </span>

                    <h3 className="text-base font-bold text-[#0f2942]">
                      {order.title}
                    </h3>

                    <p className="text-xs text-slate-500">
                      {order.deliveryArea} • {collectedQuantity} {order.unit} •{' '}
                      {formatYER(costSummary.totalCost)}
                    </p>
                  </div>

                  {nextStage ? (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() =>
                        handleAdvance(
                          order.fulfillmentOrderId || order.id,
                          order.code || order.id,
                          nextStage,
                        )
                      }
                      className="px-4 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white text-xs font-bold transition cursor-pointer shrink-0"
                    >
                      {isUpdating ? 'جار الحفظ...' : nextStage.actionLabel}
                    </button>
                  ) : (
                    <span className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shrink-0">
                      <span className="inline-flex items-center gap-1"><Check aria-hidden="true" size={14} strokeWidth={2} />مكتمل الشحن والتوصيل</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SUPPLIER_STAGES.map((step, index) => {
                    const isCompleted = index < currentStageIndex
                    const isCurrent = index === currentStageIndex
                    const isNextAllowed = index === currentStageIndex + 1

                    return (
                      <div
                        key={step.key}
                        className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${isCurrent
                            ? 'bg-[#0f2942] text-white border-[#0f2942]'
                            : isCompleted
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : isNextAllowed
                                ? 'bg-[#f2f6fb] text-[#0f2942] border-[#c8daee]'
                                : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                      >
                        <span className="font-bold">
                          {index + 1}. {step.label}
                        </span>

                        <span className="text-[11px] font-semibold">
                          {isCompleted
                            ? <span className="inline-flex items-center gap-1"><Check aria-hidden="true" size={13} strokeWidth={2} />منجز</span>
                            : isCurrent
                              ? 'المرحلة الحالية'
                              : isNextAllowed
                                ? 'الخطوة التالية'
                                : 'غير متاح قبل إتمام السابق'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
