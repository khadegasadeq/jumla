import { formatYER } from '../../../domain/calculations'
import { getSupplierDashboardMetrics, SUPPLIER_STAGES } from '../supplierHelpers'

export default function SupplierReportsPage({
  currentUser,
  appData,
  assignedOrders = null,
}) {
  const metrics = getSupplierDashboardMetrics(appData, currentUser.id, assignedOrders)

  const shippedCount = metrics.assignedOrders.filter((e) => e.stage === 'shipped').length

  // المنتجات الأكثر طلباً عبر الطلبات المسندة أو العروض المقدمة من المورد
  const topProductsMap = new Map()
  metrics.assignedOrders.forEach(({ order, collectedQuantity, costSummary }) => {
    const existing = topProductsMap.get(order.productId) || {
      productId: order.productId,
      productName: order.productName,
      unit: order.unit,
      ordersCount: 0,
      totalQuantity: 0,
      totalRevenue: 0,
    }
    existing.ordersCount += 1
    existing.totalQuantity += collectedQuantity
    existing.totalRevenue += costSummary.totalCost
    topProductsMap.set(order.productId, existing)
  })

  const topProducts = Array.from(topProductsMap.values()).sort(
    (a, b) => b.totalQuantity - a.totalQuantity,
  )

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">تقارير المورد والمبيعات</h2>
        <p className="text-sm text-slate-600">
          ملخص مبيعات «{currentUser.businessName}»، حالة الطلبات، والمنتجات الأكثر طلباً في تعز.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">إجمالي المبيعات</div>
          <div className="text-xl font-extrabold text-[#0f2942] mt-1">
            {formatYER(metrics.totalSales)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">قيمة البضاعة والنقل</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">الطلبات الواردة</div>
          <div className="text-xl font-extrabold text-[#0f2942] mt-1">
            {metrics.incomingOrdersCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            منها {shippedCount} تم شحنها/توصيلها
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">منتجات الكتالوج</div>
          <div className="text-xl font-extrabold text-[#0f2942] mt-1">{metrics.productsCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">منتجات مضافة من المورد</div>
        </div>
        <div className="bg-[#0f2942] text-white rounded-2xl border border-[#0f2942] p-4 shadow-sm">
          <div className="text-xs text-slate-200">الأرباح التقديرية</div>
          <div className="text-xl font-extrabold mt-1">{formatYER(metrics.estimatedProfit)}</div>
          <div className="text-[11px] text-slate-300 mt-1">بالريال اليمني</div>
        </div>
      </section>

      {/* المنتجات الأكثر طلباً */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="text-base font-bold text-[#0f2942]">المنتجات الأكثر طلباً</h3>
        {topProducts.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            لا توجد مبيعات مسجلة حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">المنتج</th>
                  <th className="py-2.5 px-3 font-bold">عدد الطلبات</th>
                  <th className="py-2.5 px-3 font-bold">إجمالي الكميات</th>
                  <th className="py-2.5 px-3 font-bold">إجمالي القيمة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topProducts.map((item) => (
                  <tr key={item.productId}>
                    <td className="py-2.5 px-3 font-bold text-[#0f2942]">{item.productName}</td>
                    <td className="py-2.5 px-3">{item.ordersCount}</td>
                    <td className="py-2.5 px-3 font-semibold">
                      {item.totalQuantity} {item.unit}
                    </td>
                    <td className="py-2.5 px-3 font-extrabold text-[#0f2942]">
                      {formatYER(item.totalRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* سجل الطلبات المسندة */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="text-base font-bold text-[#0f2942]">سجل الطلبات الواردة</h3>
        {metrics.assignedOrders.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            لا توجد طلبات واردة مسجلة.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">الطلب</th>
                  <th className="py-2.5 px-3 font-bold">المنطقة</th>
                  <th className="py-2.5 px-3 font-bold">الكمية</th>
                  <th className="py-2.5 px-3 font-bold">الإجمالي</th>
                  <th className="py-2.5 px-3 font-bold">المرحلة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.assignedOrders.map(({ order, collectedQuantity, costSummary, stage }) => {
                  const stageLabel =
                    SUPPLIER_STAGES.find((s) => s.key === stage)?.label || 'أُرسل للمورد'
                  return (
                    <tr key={order.id}>
                      <td className="py-2.5 px-3 font-bold text-[#0f2942]">
                        {order.code} — {order.productName}
                      </td>
                      <td className="py-2.5 px-3">{order.deliveryArea}</td>
                      <td className="py-2.5 px-3">
                        {collectedQuantity} {order.unit}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-[#0f2942]">
                        {formatYER(costSummary.totalCost)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{stageLabel}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
