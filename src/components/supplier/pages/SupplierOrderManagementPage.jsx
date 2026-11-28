import { useState } from 'react'
import { formatYER } from '../../../domain/calculations'
import { getSupplierAssignedOrders, SUPPLIER_STAGES } from '../supplierHelpers'

export default function SupplierOrderManagementPage({
  currentUser,
  appData,
  onAdvanceOrderStage,
}) {
  const assignedOrders = getSupplierAssignedOrders(appData, currentUser.id)
  const [feedback, setFeedback] = useState('')

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">إدارة الطلبات والتسلسل التنفيذي</h2>
        <p className="text-sm text-slate-600">
          تتبع مراحل كل طلب بالتسلسل المنطقي الصارم: أُرسل للمورد ← قيد التنفيذ ← تم الشحن / التوصيل.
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
            const currentStageIndex = SUPPLIER_STAGES.findIndex((s) => s.key === stage)

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-400">{order.code}</span>
                    <h3 className="text-base font-bold text-[#0f2942]">{order.title}</h3>
                    <p className="text-xs text-slate-500">
                      {order.deliveryArea} • {collectedQuantity} {order.unit} •{' '}
                      {formatYER(costSummary.totalCost)}
                    </p>
                  </div>

                  {nextStage ? (
                    <button
                      type="button"
                      onClick={() => {
                        onAdvanceOrderStage(order.id, nextStage.key)
                        setFeedback(`تم تحديث حالة الطلب ${order.code} إلى «${nextStage.label}».`)
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold transition cursor-pointer shrink-0"
                    >
                      {nextStage.actionLabel}
                    </button>
                  ) : (
                    <span className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold shrink-0">
                      ✓ مكتمل الشحن والتوصيل
                    </span>
                  )}
                </div>

                {/* مسار المراحل الثلاث بالتسلسل دون تجاوز */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {SUPPLIER_STAGES.map((step, index) => {
                    const isCompleted = index < currentStageIndex
                    const isCurrent = index === currentStageIndex
                    const isNextAllowed = index === currentStageIndex + 1

                    return (
                      <div
                        key={step.key}
                        className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                          isCurrent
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
                            ? '✓ منجز'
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
