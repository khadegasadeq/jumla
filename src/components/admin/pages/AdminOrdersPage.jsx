import { useState } from 'react'
import { Check } from 'lucide-react'
import { calculateTotalCost, formatYER } from '../../../domain/calculations'
import { formatDateArabic, getOrderComputedState } from '../../merchant/merchantHelpers'

export default function AdminOrdersPage({ appData }) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [expandedOrderId, setExpandedOrderId] = useState(
    () => appData.groupOrders?.[0]?.id || '',
  )

  const ordersWithState = (appData.groupOrders || [])
    .map((order) => ({
      order,
      state: getOrderComputedState(order, appData.supplierOffers),
    }))
    .filter(({ state }) => {
      if (statusFilter === 'all') return true
      if (statusFilter === 'completed') return state.isAllDelivered
      if (statusFilter === 'cancelled') return state.isCancelled
      if (statusFilter === 'sent') return state.isSent && !state.isAllDelivered
      return !state.isCancelled && !state.isSent
    })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2942]">إدارة الطلبات الجماعية</h2>
          <p className="text-sm text-slate-600">
            متابعة جميع الطلبات الجماعية وحالاتها وتفاصيل المشاركين في تعز.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">جميع الحالات</option>
          <option value="open">قيد التجميع / مكتمل الحد</option>
          <option value="sent">مرسل للمورد</option>
          <option value="completed">مكتمل ومسلم</option>
          <option value="cancelled">ملغي</option>
        </select>
      </div>

      <div className="space-y-4">
        {ordersWithState.map(({ order, state }) => {
          const isExpanded = expandedOrderId === order.id
          const product = (appData.products || []).find((p) => p.id === order.productId)
          const unitPrice = state.selectedOffer
            ? state.selectedOffer.unitPrice
            : (product?.targetWholesalePrice ?? 0)
          const transportCost = state.selectedOffer ? state.selectedOffer.transportCost : 0
          const costSummary = calculateTotalCost({
            unitPrice,
            totalQuantity: state.collectedQuantity,
            transportCost,
          })

          return (
            <article
              key={order.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-400">{order.code}</span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${state.badge.tone}`}
                    >
                      {state.badge.label}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#0f2942] mt-1">{order.title}</h3>
                  <p className="text-xs text-slate-500">
                    المنطقة: {order.deliveryArea} • الكمية: {state.collectedQuantity} /{' '}
                    {order.minimumQuantity} {order.unit} ({state.completion.percentage}%) • الموعد:{' '}
                    {formatDateArabic(order.deadline)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-left">
                    <div className="text-[11px] text-slate-500">التكلفة المقدرة</div>
                    <div className="text-sm font-extrabold text-[#0f2942]">
                      {formatYER(costSummary.totalCost)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedOrderId(isExpanded ? '' : order.id)}
                    className="px-3.5 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold cursor-pointer"
                  >
                    {isExpanded ? 'إخفاء المشاركات' : 'تفاصيل المشاركات'}
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="pt-3 border-t border-slate-200 space-y-3">
                  {state.selectedOffer && (
                    <div className="text-xs p-3 rounded-xl bg-[#f2f6fb] border border-[#c8daee] text-[#0f2942]">
                      المورد المعتمد: <strong>{state.selectedOffer.supplierName}</strong> • سعر
                      الوحدة: {formatYER(state.selectedOffer.unitPrice)} • النقل:{' '}
                      {formatYER(state.selectedOffer.transportCost)}
                    </div>
                  )}

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3 font-bold">التاجر المشارك</th>
                          <th className="py-2 px-3 font-bold">المنطقة</th>
                          <th className="py-2 px-3 font-bold">الكمية ({order.unit})</th>
                          <th className="py-2 px-3 font-bold">تاريخ الانضمام</th>
                          <th className="py-2 px-3 font-bold">تأكيد الاستلام</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(order.participants || []).map((participant) => {
                          const confirmedAt =
                            order.deliveryConfirmations?.[participant.merchantId]
                          return (
                            <tr key={participant.merchantId}>
                              <td className="py-2 px-3 font-bold text-[#0f2942]">
                                {participant.merchantName}
                              </td>
                              <td className="py-2 px-3">{participant.area}</td>
                              <td className="py-2 px-3 font-semibold">{participant.quantity}</td>
                              <td className="py-2 px-3 text-slate-500">
                                {formatDateArabic(participant.joinedAt)}
                              </td>
                              <td className="py-2 px-3">
                                {confirmedAt ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold"><Check aria-hidden="true" size={14} strokeWidth={2} />مستلم</span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
