import { formatDateArabic } from '../merchantHelpers'

export default function NotificationsPage({
  currentUser,
  appData,
  onMarkAsRead,
  onMarkAllAsRead,
  onOpenOrder,
}) {
  const myNotifications = (appData.notifications || []).filter(
    (n) => n.userId === currentUser.id || (!n.userId && n.targetRole === 'merchant'),
  )

  const unreadCount = myNotifications.filter((n) => !n.read).length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-[#0f2942]">الإشعارات</h2>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#e6eef7] text-[#0f2942]">
              {unreadCount} غير مقروءة
            </span>
          </div>
          <p className="text-sm text-slate-600">
            تنبيهات اكتمال الحد الأدنى، عروض الموردين، وتحديثات التسليم.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="px-4 py-2 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold transition cursor-pointer shrink-0"
          >
            تحديد جميع الإشعارات كمقروءة
          </button>
        )}
      </div>

      {myNotifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد إشعارات في حسابك حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {myNotifications.map((notif) => (
            <article
              key={notif.id}
              className={`rounded-2xl border p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition ${
                notif.read
                  ? 'bg-white border-slate-200'
                  : 'bg-[#f2f6fb] border-[#c8daee]'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-[#0f2942]">{notif.title}</h3>
                  {!notif.read ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0f2942] text-white">
                      غير مقروء
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                      مقروء
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{notif.description}</p>
                <p className="text-[11px] text-slate-400">{formatDateArabic(notif.createdAt)}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {notif.relatedOrderId && (
                  <button
                    type="button"
                    onClick={() => onOpenOrder(notif.relatedOrderId)}
                    className="px-3 py-1.5 rounded-xl border border-[#0f2942]/30 text-[#0f2942] hover:bg-white text-xs font-bold cursor-pointer"
                  >
                    عرض الطلب
                  </button>
                )}
                {!notif.read && (
                  <button
                    type="button"
                    onClick={() => onMarkAsRead(notif.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-xs font-bold cursor-pointer"
                  >
                    تحديد كمقروء
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
