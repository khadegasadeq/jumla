import { formatYER } from '../../../domain/calculations'
import { formatDateArabic } from '../../merchant/merchantHelpers'
import { getAdminAnalytics } from '../adminHelpers'

export default function AdminHomePage({ currentUser, appData, onNavigate }) {
  const analytics = getAdminAnalytics(appData)
  const pendingSuppliers = (appData.users || []).filter(
    (u) => u.role === 'supplier' && u.accountStatus === 'pending_review',
  )

  const statCards = [
    { label: 'إجمالي التجار', value: analytics.merchantsCount, sub: 'مسجلون في تعز' },
    { label: 'إجمالي الموردين', value: analytics.suppliersCount, sub: 'معتمدون وقيد المراجعة' },
    {
      label: 'موردون بانتظار الموافقة',
      value: analytics.pendingSuppliersCount,
      sub: 'يتطلب مراجعة الإدارة',
      alert: analytics.pendingSuppliersCount > 0,
    },
    {
      label: 'المنتجات',
      value: analytics.productsCount,
      sub: `${analytics.activeProductsCount} نشط • ${analytics.suspendedProductsCount} موقوف`,
    },
    {
      label: 'الطلبات الجماعية',
      value: analytics.totalOrdersCount,
      sub: `${analytics.activeOrdersCount} نشط حالياً`,
    },
    {
      label: 'المكتملة والملغاة',
      value: `${analytics.completedOrdersCount} / ${analytics.cancelledOrdersCount}`,
      sub: 'مكتملة مقابل ملغاة',
    },
  ]

  return (
    <div className="space-y-6">
      <section className="bg-gradient-to-l from-[#0f2942] to-[#163758] text-white rounded-2xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-white/15 text-slate-100 mb-2">
            إدارة منصة جملة • مدينة {appData.settings?.city || 'تعز'}
          </span>
          <h2 className="text-xl sm:text-2xl font-bold">مرحباً، {currentUser.name}</h2>
          <p className="text-sm text-slate-200 mt-1">
            لوحة التحكم الشاملة لمراجعة الموردين، مراقبة المنتجات والطلبات، وضبط عمولة المنصة.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('supplier-review')}
            className="px-4 py-2.5 rounded-xl bg-white text-[#0f2942] hover:bg-slate-100 font-bold text-sm cursor-pointer"
          >
            مراجعة الموردين ({analytics.pendingSuppliersCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm cursor-pointer"
          >
            التقارير والإحصائيات
          </button>
        </div>
      </section>

      {/* البطاقات الإحصائية */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 shadow-sm ${
              card.alert
                ? 'bg-amber-50 border-amber-300'
                : 'bg-white border-slate-200'
            } transition-shadow hover:shadow-md`}
          >
            <div className="text-xs font-semibold text-slate-600">{card.label}</div>
            <div className="text-2xl font-extrabold text-[#0f2942] mt-1">{card.value}</div>
            <div className="text-[11px] text-slate-500 mt-1">{card.sub}</div>
          </div>
        ))}
      </section>

      {/* إحصائيات النشاط والطلبات المعلقة */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-[#0f2942]">إحصائيات النشاط العامة</h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">إجمالي الكميات المجمعة</div>
              <div className="text-lg font-extrabold text-[#0f2942] mt-1">
                {analytics.totalAllQuantities} وحدة
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">قيمة الطلبات المكتملة</div>
              <div className="text-lg font-extrabold text-[#0f2942] mt-1">
                {formatYER(analytics.completedOrdersValue)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500">عروض الموردين المقدمة</div>
              <div className="text-lg font-extrabold text-[#0f2942] mt-1">
                {analytics.offersCount} عروض
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#e6eef7] border border-[#c8daee]">
              <div className="text-[#0f2942] font-semibold">
                العمولة التقديرية ({analytics.commissionRate}%)
              </div>
              <div className="text-lg font-extrabold text-[#0f2942] mt-1">
                {formatYER(analytics.completedCommission)}
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0f2942]">موردون بانتظار المراجعة</h3>
            <button
              type="button"
              onClick={() => onNavigate('supplier-review')}
              className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
            >
              فتح المراجعة
            </button>
          </div>

          {pendingSuppliers.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500">
              لا توجد طلبات موردين معلقة حالياً.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingSuppliers.map((sup) => (
                <div
                  key={sup.id}
                  className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-[#0f2942]">{sup.businessName}</div>
                    <div className="text-xs text-slate-600">
                      {sup.name} • {sup.area} • {formatDateArabic(sup.createdAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('supplier-review')}
                    className="px-3 py-1.5 rounded-lg bg-[#0f2942] text-white text-xs font-bold cursor-pointer"
                  >
                    مراجعة
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
