import { formatYER } from '../../../domain/calculations'
import { formatDateArabic } from '../../merchant/merchantHelpers'
import { getSupplierDashboardMetrics, SUPPLIER_STAGES } from '../supplierHelpers'

export default function SupplierHomePage({
  currentUser,
  appData,
  assignedOrders = null,
  onNavigate,
}) {
  const isApproved = currentUser.accountStatus === 'approved'
  const metrics = getSupplierDashboardMetrics(appData, currentUser.id, assignedOrders)

  const supplierNotifications = (appData.notifications || [])
    .filter((n) => n.userId === currentUser.id || (!n.userId && n.targetRole === 'supplier'))
    .slice(0, 4)

  const statCards = [
    { label: 'عدد المنتجات', value: metrics.productsCount, sub: 'في كتالوج جملة' },
    { label: 'الطلبات الواردة', value: metrics.incomingOrdersCount, sub: 'طلبات مختارة ومعتمدة' },
    { label: 'قيد التنفيذ', value: metrics.inProgressCount, sub: 'بانتظار التجهيز أو الشحن' },
    { label: 'إجمالي المبيعات', value: formatYER(metrics.totalSales), sub: 'شامل البضاعة والنقل' },
    {
      label: 'الأرباح التقديرية',
      value: formatYER(metrics.estimatedProfit),
      sub: 'صافي تقديري بالريال اليمني',
      accent: true,
    },
  ]

  return (
    <div className="space-y-6">
      {/* تنبيه حالة اعتماد المورد */}
      {!isApproved && (
        <div
          role="alert"
          className="p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-950 text-sm space-y-1"
        >
          <div className="font-bold">
            حالة الحساب:{' '}
            {currentUser.accountStatus === 'pending_review'
              ? 'قيد مراجعة الإدارة'
              : currentUser.accountStatus === 'rejected'
                ? 'مرفوض من الإدارة'
                : 'موقوف'}
          </div>
          <p className="text-xs leading-relaxed">
            لا يمكن للمورد غير المعتمد نشر منتجات جديدة أو عرضها للتجار حتى تتم الموافقة على
            الحساب من إدارة المنصة.
          </p>
        </div>
      )}

      {/* بطاقة الترحيب */}
      <section className="bg-gradient-to-l from-[#0f2942] to-[#163758] text-white rounded-2xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-white/15 text-slate-100 mb-2">
            بوابة الموردين • {currentUser.area}، تعز
          </span>
          <h2 className="text-xl sm:text-2xl font-bold">
            مرحباً، {currentUser.name} ({currentUser.businessName})
          </h2>
          <p className="text-sm text-slate-200 mt-1">
            أدر منتجات الجملة، تابع الطلبات الواردة من تجار تعز، وحدّث مراحل التنفيذ والشحن.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="px-4 py-2.5 rounded-xl bg-white text-[#0f2942] hover:bg-slate-100 font-bold text-sm transition cursor-pointer"
          >
            إدارة منتجاتي
          </button>
          <button
            type="button"
            onClick={() => onNavigate('order-management')}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition cursor-pointer"
          >
            إدارة الطلبات
          </button>
        </div>
      </section>

      {/* البطاقات الإحصائية */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md ${
              card.accent ? 'bg-[#e6eef7] border-[#c8daee]' : 'bg-white border-slate-200'
            }`}
          >
            <div className="text-xs font-semibold text-slate-600">{card.label}</div>
            <div className="text-xl font-extrabold text-[#0f2942] mt-1.5">{card.value}</div>
            <div className="text-[11px] text-slate-500 mt-1">{card.sub}</div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ملخص الطلبات النشطة لدى المورد */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0f2942]">طلبات واردة قيد المتابعة</h3>
              <p className="text-xs text-slate-500">أحدث الطلبات المرسلة إليك من التجار</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('incoming-orders')}
              className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
            >
              عرض الكل
            </button>
          </div>

          {metrics.assignedOrders.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500">
              لا توجد طلبات واردة مسندة إليك حالياً.
            </div>
          ) : (
            <div className="space-y-3">
              {metrics.assignedOrders.slice(0, 4).map(({ order, collectedQuantity, costSummary, stage }) => {
                const stageLabel =
                  SUPPLIER_STAGES.find((s) => s.key === stage)?.label || 'أُرسل للمورد'
                return (
                  <div
                    key={order.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors hover:border-slate-300"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#0f2942]">{order.title}</span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#e6eef7] text-[#0f2942]">
                          {stageLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {order.code} • {order.deliveryArea} • الكمية: {collectedQuantity}{' '}
                        {order.unit} • الإجمالي: {formatYER(costSummary.totalCost)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate('order-management')}
                      className="shrink-0 px-3.5 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold cursor-pointer"
                    >
                      تحديث الحالة
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* آخر الإشعارات */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0f2942]">آخر الإشعارات</h3>
              <p className="text-xs text-slate-500">تنبيهات الطلبات والرسائل</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
            >
              كل الإشعارات
            </button>
          </div>

          {supplierNotifications.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500">
              لا توجد إشعارات حالياً.
            </div>
          ) : (
            <div className="space-y-2.5">
              {supplierNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3.5 rounded-xl border ${
                    notif.read ? 'bg-white border-slate-200' : 'bg-[#f2f6fb] border-[#c8daee]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-[#0f2942]">{notif.title}</span>
                    {!notif.read && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0f2942] text-white">
                        جديد
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{notif.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1.5">
                    {formatDateArabic(notif.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
