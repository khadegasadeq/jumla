import { formatYER } from '../../../domain/calculations'
import { getMerchantPurchaseStats } from '../merchantHelpers'

export default function MerchantReportsPage({ currentUser, appData, onOpenOrder }) {
  const stats = getMerchantPurchaseStats(appData, currentUser.id)

  const summaryCards = [
    {
      label: 'إجمالي المشتريات',
      value: formatYER(stats.totalPurchases),
      sub: 'شامل البضاعة وحصص النقل',
    },
    {
      label: 'إجمالي الكميات المشتراة',
      value: `${stats.totalQuantity} وحدة`,
      sub: `عبر ${stats.participationCount} طلبات جماعية`,
    },
    {
      label: 'التكلفة المرجعية بالتجزئة',
      value: formatYER(stats.totalRetailBenchmark),
      sub: 'لو تم الشراء فردياً',
    },
    {
      label: 'التوفير التقديري المحقق',
      value: formatYER(stats.estimatedSavings),
      sub: 'صافي الوفر لمتجرك بالريال اليمني',
      highlight: true,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">التقارير المالية والمشتريات</h2>
        <p className="text-sm text-slate-600">
          ملخص مشتريات «{currentUser.businessName}» والكميات والتوفير التقديري بالريال اليمني.
        </p>
      </div>

      {/* بطاقات الملخص */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <div className={`text-xl font-extrabold mt-1.5 ${card.highlight ? 'text-white' : 'text-[#0f2942]'}`}>
              {card.value}
            </div>
            <div className={`text-[11px] mt-1 ${card.highlight ? 'text-slate-300' : 'text-slate-500'}`}>
              {card.sub}
            </div>
          </div>
        ))}
      </section>

      {/* سجل الطلبات */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-[#0f2942]">سجل الطلبات الجماعية</h3>

        {stats.orderRecords.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            لا توجد مشتريات مسجلة في السجل حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 font-bold">رقم الطلب</th>
                  <th className="py-3 px-3 font-bold">المنتج</th>
                  <th className="py-3 px-3 font-bold">الكمية</th>
                  <th className="py-3 px-3 font-bold">سعر الوحدة</th>
                  <th className="py-3 px-3 font-bold">حصة النقل</th>
                  <th className="py-3 px-3 font-bold">الإجمالي</th>
                  <th className="py-3 px-3 font-bold">التوفير التقديري</th>
                  <th className="py-3 px-3 font-bold">الحالة</th>
                  <th className="py-3 px-3 font-bold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.orderRecords.map((record) => (
                  <tr key={record.order.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-semibold text-slate-500">
                      {record.order.code}
                    </td>
                    <td className="py-3 px-3 font-bold text-[#0f2942]">
                      {record.order.productName}
                    </td>
                    <td className="py-3 px-3">
                      {record.quantity} {record.order.unit}
                    </td>
                    <td className="py-3 px-3">{formatYER(record.unitPrice)}</td>
                    <td className="py-3 px-3">{formatYER(record.transportShare)}</td>
                    <td className="py-3 px-3 font-extrabold text-[#0f2942]">
                      {formatYER(record.totalDue)}
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-700">
                      {formatYER(record.estimatedSaving)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${record.state.badge.tone}`}
                      >
                        {record.state.badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => onOpenOrder(record.order.id)}
                        className="font-bold text-[#0f2942] hover:underline cursor-pointer"
                      >
                        التفاصيل
                      </button>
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
