import { formatYER } from '../../../domain/calculations'
import { getAdminAnalytics } from '../adminHelpers'

export default function AdminReportsPage({ appData }) {
  const analytics = getAdminAnalytics(appData)

  const summaryCards = [
    {
      label: 'التجار / الموردون',
      value: `${analytics.merchantsCount} / ${analytics.suppliersCount}`,
      sub: `${analytics.pendingSuppliersCount} مورد بانتظار الاعتماد`,
    },
    {
      label: 'إجمالي الكميات المجمعة',
      value: `${analytics.totalAllQuantities} وحدة`,
      sub: `عبر ${analytics.totalOrdersCount - analytics.cancelledOrdersCount} طلبات غير ملغاة`,
    },
    {
      label: 'إجمالي قيمة الطلبات',
      value: formatYER(analytics.totalAllOrdersValue),
      sub: `منها ${formatYER(analytics.completedOrdersValue)} مكتملة`,
    },
    {
      label: 'التوفير التقديري للمكتملة',
      value: formatYER(analytics.completedOrdersSavings),
      sub: 'وفر التجار مقارنة بالتجزئة',
    },
    {
      label: `العمولة التقديرية (${analytics.commissionRate}%)`,
      value: formatYER(analytics.completedCommission),
      sub: 'تُحتسب على الطلبات المكتملة فقط',
      highlight: true,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">التقارير والإحصائيات التنفيذية</h2>
        <p className="text-sm text-slate-600">
          تُحتسب العمولة التقديرية للمنصة ({analytics.commissionRate}%) على الطلبات المكتملة
          والمسلّمة فقط.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 shadow-sm ${
              card.highlight
                ? 'bg-[#0f2942] text-white border-[#0f2942]'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className={`text-xs font-semibold ${card.highlight ? 'text-slate-200' : 'text-slate-500'}`}>
              {card.label}
            </div>
            <div className={`text-lg font-extrabold mt-1.5 ${card.highlight ? 'text-white' : 'text-[#0f2942]'}`}>
              {card.value}
            </div>
            <div className={`text-[11px] mt-1 ${card.highlight ? 'text-slate-300' : 'text-slate-500'}`}>
              {card.sub}
            </div>
          </div>
        ))}
      </section>

      {/* جدول الطلبات المكتملة الخاضعة للعمولة */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#0f2942]">
            سجل الطلبات المكتملة (المحتسبة في العمولة)
          </h3>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#e6eef7] text-[#0f2942]">
            عدد المكتملة: {analytics.completedOrderRows.length}
          </span>
        </div>

        {analytics.completedOrderRows.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            لا توجد طلبات مكتملة حالياً؛ تضاف العمولة تلقائياً عند اكتمال تسليم أي طلب.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">الطلب</th>
                  <th className="py-2.5 px-3 font-bold">الكمية</th>
                  <th className="py-2.5 px-3 font-bold">قيمة الطلب</th>
                  <th className="py-2.5 px-3 font-bold">التوفير التقديري</th>
                  <th className="py-2.5 px-3 font-bold">
                    العمولة التقديرية ({analytics.commissionRate}%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.completedOrderRows.map((row) => (
                  <tr key={row.order.id}>
                    <td className="py-2.5 px-3 font-bold text-[#0f2942]">
                      {row.order.code} — {row.order.productName}
                    </td>
                    <td className="py-2.5 px-3">
                      {row.collectedQuantity} {row.order.unit}
                    </td>
                    <td className="py-2.5 px-3 font-bold">{formatYER(row.totalCost)}</td>
                    <td className="py-2.5 px-3 font-bold text-emerald-700">
                      {formatYER(row.orderSaving)}
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-[#0f2942]">
                      {formatYER(row.orderCommission)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
