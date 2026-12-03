import { useMemo, useState } from 'react'
import { Clock3, MapPin, Users } from 'lucide-react'
import { TAIZ_AREAS } from '../../../config/constants'
import { formatRemainingTime, getOrderComputedState } from '../merchantHelpers'

export default function MerchantGroupOrdersPage({
  currentUser,
  appData,
  onOpenOrder,
  onNavigate,
}) {
  const [areaFilter, setAreaFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const openGroupOrders = useMemo(() => {
    return (appData.groupOrders || [])
      .map((order) => ({
        order,
        state: getOrderComputedState(order, appData.supplierOffers),
      }))
      .filter(
        ({ state }) =>
          !state.isCancelled &&
          !state.isAllDelivered &&
          !(state.isExpired && !state.isSent),
      )
      .filter(({ order, state }) => {
        const areaOk = areaFilter === 'all' || order.deliveryArea === areaFilter
        const statusOk =
          statusFilter === 'all' ||
          (statusFilter === 'collecting' && !state.completion.isMinimumMet && !state.isSent) ||
          (statusFilter === 'minimum_met' && state.completion.isMinimumMet && !state.isSent) ||
          (statusFilter === 'sent' && state.isSent)
        return areaOk && statusOk
      })
  }, [appData.groupOrders, appData.supplierOffers, areaFilter, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2942]">الطلبات الجماعية المفتوحة</h2>
          <p className="text-sm text-slate-600">
            انضم للطلبات المفتوحة في تعز لتحقيق الحد الأدنى والاستفادة من أسعار الجملة.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('create-order')}
          className="px-4 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-sm font-bold transition cursor-pointer shrink-0"
        >
          + إنشاء طلب جماعي جديد
        </button>
      </div>

      {/* التصفية حسب الموقع والحالة */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="orders-area" className="block text-xs font-semibold text-slate-600 mb-1">
            الموقع في تعز
          </label>
          <select
            id="orders-area"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
          >
            <option value="all">كل مناطق تعز</option>
            {TAIZ_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="orders-status" className="block text-xs font-semibold text-slate-600 mb-1">
            حالة الطلب
          </label>
          <select
            id="orders-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
          >
            <option value="all">الكل</option>
            <option value="collecting">قيد التجميع</option>
            <option value="minimum_met">مكتمل الحد الأدنى</option>
            <option value="sent">مرسل للمورد</option>
          </select>
        </div>
      </section>

      {openGroupOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد إعلانات طلب جماعي مطابقة للتصفية الحالية.
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {openGroupOrders.map(({ order, state }) => {
            const myContribution = (order.participants || []).find(
              (p) => p.merchantId === currentUser.id,
            )

            return (
              <article
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-400">{order.code}</span>
                      <h3 className="text-base font-bold text-[#0f2942] mt-0.5">{order.title}</h3>
                    </div>
                    <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${state.badge.tone}`}>
                      {state.badge.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100">
                      <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" size={14} strokeWidth={1.8} />{order.deliveryArea}</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100">
                      <span className="inline-flex items-center gap-1"><Clock3 aria-hidden="true" size={14} strokeWidth={1.8} />{formatRemainingTime(order.deadline)}</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100">
                      <span className="inline-flex items-center gap-1"><Users aria-hidden="true" size={14} strokeWidth={1.8} />{order.participants?.length || 0} تجار</span>
                    </span>
                  </div>

                  {/* شريط نسبة اكتمال الحد الأدنى */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        نسبة اكتمال الحد الأدنى ({state.collectedQuantity} / {order.minimumQuantity}{' '}
                        {order.unit})
                      </span>
                      <span className="font-extrabold text-[#0f2942]">
                        {state.completion.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          state.completion.isMinimumMet ? 'bg-emerald-600' : 'bg-[#0f2942]'
                        }`}
                        style={{ width: `${state.completion.percentage}%` }}
                      />
                    </div>
                  </div>

                  {myContribution && (
                    <div className="text-xs font-semibold text-[#0f2942] bg-[#f2f6fb] border border-[#c8daee] rounded-xl px-3 py-2">
                      أنت مشارك في هذا الطلب بكمية: {myContribution.quantity} {order.unit}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenOrder(order.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-sm font-bold transition cursor-pointer"
                >
                  {myContribution ? 'عرض التفاصيل وإدارة المشاركة' : 'الدخول للتفاصيل والانضمام'}
                </button>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
