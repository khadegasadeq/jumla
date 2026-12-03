import { formatYER } from '../../../domain/calculations'
import {
  formatDateArabic,
  formatRemainingTime,
  getMerchantPurchaseStats,
  getOrderComputedState,
} from '../merchantHelpers'

export default function MerchantHomePage({
  currentUser,
  appData,
  onNavigate,
  onOpenOrder,
}) {
  const { groupOrders = [], supplierOffers = [], notifications = [] } = appData

  const activeOrders = groupOrders.filter(
    (order) => order.status !== 'cancelled' && !getOrderComputedState(order, supplierOffers).isAllDelivered,
  )

  const metMinimumOrders = groupOrders.filter((order) => {
    const state = getOrderComputedState(order, supplierOffers)
    return !state.isCancelled && state.completion.isMinimumMet
  })

  const stats = getMerchantPurchaseStats(appData, currentUser.id)

  const merchantNotifications = notifications
    .filter((n) => n.userId === currentUser.id || (!n.userId && n.targetRole === 'merchant'))
    .slice(0, 4)

  // الطلبات التي تحتاج متابعة من التاجر
  const followUpOrders = groupOrders
    .map((order) => {
      const state = getOrderComputedState(order, supplierOffers)
      const isParticipant = (order.participants || []).some((p) => p.merchantId === currentUser.id)
      const isCreator = order.createdBy === currentUser.id
      const hasConfirmedDelivery = Boolean(order.deliveryConfirmations?.[currentUser.id])

      let actionReason = ''
      if (state.canExtendOrCancel && isCreator) {
        actionReason = 'انتهت المدة دون بلوغ الحد الأدنى — يمكنك التمديد أو الإلغاء'
      } else if (state.isSent && isParticipant && !hasConfirmedDelivery && !state.isAllDelivered) {
        actionReason = 'الشحنة مرسلة للمورد — بانتظار تأكيد استلام حصتك'
      } else if (!state.isSent && !state.isCancelled && state.completion.isMinimumMet && isCreator) {
        actionReason = 'اكتمل الحد الأدنى — اختر المورد النهائي وأرسل الطلب'
      } else if (!state.isSent && !state.isCancelled && state.completion.isMinimumMet && isParticipant && !order.votes?.[currentUser.id]) {
        actionReason = 'اكتمل الحد الأدنى — شارك بصوتك في اختيار المورد'
      }

      return { order, state, actionReason }
    })
    .filter((item) => Boolean(item.actionReason))

  const statCards = [
    {
      label: 'الطلبات النشطة',
      value: activeOrders.length,
      sub: 'في مدينة تعز',
    },
    {
      label: 'مشاركاتي',
      value: stats.participationCount,
      sub: `${stats.totalQuantity} وحدة مجمعة`,
    },
    {
      label: 'مكتملة الحد الأدنى',
      value: metMinimumOrders.length,
      sub: 'جاهزة أو قيد التوريد',
    },
    {
      label: 'إجمالي المشتريات',
      value: formatYER(stats.totalPurchases),
      sub: 'شامل حصص النقل',
    },
    {
      label: 'التوفير التقديري',
      value: formatYER(stats.estimatedSavings),
      sub: 'مقارنة بسعر التجزئة',
      accent: true,
    },
  ]

  return (
    <div className="space-y-6">
      {/* بطاقة الترحيب */}
      <section className="bg-gradient-to-l from-[#0f2942] to-[#163758] text-white rounded-2xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-white/15 text-slate-100 mb-2">
            مرحباً بعودتك • {currentUser.area}، تعز
          </span>
          <h2 className="text-xl sm:text-2xl font-bold">
            أهلاً بك، {currentUser.name} ({currentUser.businessName})
          </h2>
          <p className="text-sm text-slate-200 mt-1">
            تابع طلبات الشراء الجماعي النشطة، انضم لصفقات الجملة، وراقب توفير متجرك بالريال اليمني.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('create-order')}
            className="px-4 py-2.5 rounded-xl bg-white text-[#0f2942] hover:bg-slate-100 font-bold text-sm transition cursor-pointer"
          >
            + إنشاء طلب جماعي
          </button>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition cursor-pointer"
          >
            تصفح الطلبات المفتوحة
          </button>
        </div>
      </section>

      {/* البطاقات الإحصائية الخمس */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md ${
              card.accent
                ? 'bg-[#e6eef7] border-[#c8daee]'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="text-xs font-semibold text-slate-600">{card.label}</div>
            <div className="text-xl font-extrabold text-[#0f2942] mt-1.5">{card.value}</div>
            <div className="text-[11px] text-slate-500 mt-1">{card.sub}</div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* الطلبات التي تحتاج متابعة */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0f2942]">طلبات تحتاج متابعة</h3>
              <p className="text-xs text-slate-500">
                إجراءات مهمة على الطلبات التي أنشأتها أو شاركت فيها
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my-orders')}
              className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
            >
              عرض كل طلباتي
            </button>
          </div>

          {followUpOrders.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500">
              لا توجد طلبات تتطلب إجراءً عاجلاً حالياً.
            </div>
          ) : (
            <div className="space-y-3">
              {followUpOrders.map(({ order, state, actionReason }) => (
                <div
                  key={order.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#0f2942]">{order.title}</span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${state.badge.tone}`}>
                        {state.badge.label}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-amber-800">{actionReason}</p>
                    <p className="text-[11px] text-slate-500">
                      {order.code} • {order.deliveryArea} • {formatRemainingTime(order.deadline)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenOrder(order.id)}
                    className="shrink-0 px-3.5 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold transition cursor-pointer"
                  >
                    فتح التفاصيل
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* آخر الإشعارات */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-[#0f2942]">آخر الإشعارات</h3>
              <p className="text-xs text-slate-500">تحديثات الطلبات والعروض في تعز</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
            >
              كل الإشعارات
            </button>
          </div>

          {merchantNotifications.length === 0 ? (
            <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-500">
              لا توجد إشعارات حالياً.
            </div>
          ) : (
            <div className="space-y-2.5">
              {merchantNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-3.5 rounded-xl border transition ${
                    notif.read
                      ? 'bg-white border-slate-200'
                      : 'bg-[#f2f6fb] border-[#c8daee]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-[#0f2942]">{notif.title}</span>
                    {!notif.read && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0f2942] text-white shrink-0">
                        جديد
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{notif.description}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-[10px] text-slate-400">
                      {formatDateArabic(notif.createdAt)}
                    </span>
                    {notif.relatedOrderId && (
                      <button
                        type="button"
                        onClick={() => onOpenOrder(notif.relatedOrderId)}
                        className="text-[11px] font-bold text-[#0f2942] hover:underline cursor-pointer"
                      >
                        عرض الطلب
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
