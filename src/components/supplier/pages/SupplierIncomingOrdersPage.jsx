
import { MessageCircle } from 'lucide-react'
import { formatYER } from '../../../domain/calculations'
import { formatDateArabic } from '../../merchant/merchantHelpers'
import { SUPPLIER_STAGES } from '../supplierHelpers'

export default function SupplierIncomingOrdersPage({
  assignedOrders = [],
  ordersLoading = false,
  ordersError = '',
  onNavigateToManage,
  onOpenChat,
}) {
  if (ordersLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        جار تحميل الطلبات الواردة...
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
        <h2 className="text-xl font-bold text-[#0f2942]">الطلبات الواردة</h2>
        <p className="text-sm text-slate-600">
          الطلبات الجماعية التي اعتمد فيها التجار عرضك وأُرسلت إليك للتنفيذ.
        </p>
      </div>

      {assignedOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد طلبات واردة مسندة إليك حالياً.
        </div>
      ) : (
        <div className="space-y-4">
          {assignedOrders.map(({ order, offer, collectedQuantity, costSummary, stage }) => {
            const stageLabel =
              SUPPLIER_STAGES.find((item) => item.key === stage)?.label ||
              'أُرسل للمورد'

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-slate-400">
                        {order.code || order.id}
                      </span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#e6eef7] text-[#0f2942]">
                        {stageLabel}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[#0f2942] mt-1">
                      {order.title}
                    </h3>

                    <p className="text-xs text-slate-500 mt-0.5">
                      منطقة التسليم: {order.deliveryArea} • تاريخ الإرسال:{' '}
                      {formatDateArabic(order.sentToSupplierAt)}
                    </p>
                  </div>

                  <div className="text-xs bg-[#f2f6fb] border border-[#c8daee] rounded-xl px-3.5 py-2.5 shrink-0">
                    <div>
                      إجمالي الكمية:{' '}
                      <strong className="text-[#0f2942]">
                        {collectedQuantity} {order.unit}
                      </strong>
                    </div>
                    <div className="mt-1">
                      قيمة الطلب:{' '}
                      <strong className="text-[#0f2942]">
                        {formatYER(costSummary.totalCost)}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-[#0f2942]">
                      تفاصيل العرض المعتمد
                    </div>
                    <div>سعر الوحدة: {formatYER(offer.unitPrice)}</div>
                    <div>تكلفة البضاعة: {formatYER(costSummary.goodsCost)}</div>
                    <div>تكلفة النقل: {formatYER(costSummary.transportCost)}</div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-[#0f2942]">
                      اتفاق الدفع والتسليم
                    </div>
                    <div>
                      الدفع: {order.paymentDeliveryAgreement?.paymentMethod || 'عند الاستلام'}
                    </div>
                    <div>
                      الموقع:{' '}
                      {order.paymentDeliveryAgreement?.deliveryLocation || order.deliveryArea}
                    </div>
                    <div>التجار المشاركون: {(order.participants || []).length} تجار</div>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenChat(order.id)}
                    className="px-3.5 py-2 rounded-xl border border-[#0f2942] text-[#0f2942] hover:bg-[#f2f6fb] text-xs font-bold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5"><MessageCircle aria-hidden="true" size={16} strokeWidth={1.8} />محادثة الطلب</span>
                  </button>

                  <button
                    type="button"
                    onClick={onNavigateToManage}
                    className="px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold cursor-pointer"
                  >
                    الانتقال لإدارة الطلب وتحديث الحالة
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
