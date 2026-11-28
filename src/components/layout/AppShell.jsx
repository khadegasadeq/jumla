import { useState } from 'react'

/**
 * الهيكل المتجاوب العام للتطبيق:
 * - قائمة جانبية ثابتة على الشاشات المتوسطة والكبيرة (md+) بالهوية الكحلية والبيضاء.
 * - شريط علوي مدمج + شريط تنقل سفلي ثابت على الجوال، مع قائمة منبثقة لباقي الصفحات.
 */
export default function AppShell({
  currentUser,
  roleLabel,
  navItems = [],
  activePage,
  onNavigate,
  onLogout,
  onResetDemoData,
  children,
}) {
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)

  // أهم 4 عناصر في الشريط السفلي على الجوال + زر "المزيد" للوصول لبقية الصفحات التسع
  const primaryMobileItems = navItems.slice(0, 4)
  const secondaryMobileItems = navItems.slice(4)

  const totalUnreadNotifications =
    navItems.find((item) => item.id === 'notifications')?.badge || 0

  function handleSelectPage(pageId) {
    onNavigate(pageId)
    setMobileMoreOpen(false)
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex flex-col md:flex-row">
      {/* القائمة الجانبية على الكمبيوتر والتابلت */}
      <aside className="hidden md:flex md:w-72 md:shrink-0 md:flex-col bg-[#0f2942] text-white border-l border-[#163758] sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white text-[#0f2942] font-extrabold text-xl flex items-center justify-center shadow-sm">
              ج
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">
                جملة <span className="text-slate-300 font-medium text-xs">| Jumla</span>
              </h1>
              <p className="text-xs text-slate-300">منصة الشراء الجماعي • تعز</p>
            </div>
          </div>

          <div className="mt-4 p-3 rounded-xl bg-white/10 border border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold truncate">{currentUser.businessName}</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-white text-[#0f2942] font-bold shrink-0">
                {roleLabel}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1 truncate">
              {currentUser.name} • {currentUser.area}
            </p>
          </div>
        </div>

        <nav aria-label="التنقل الرئيسي" className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activePage === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#0f2942] shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className="text-base leading-none" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge > 0 && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      isActive
                        ? 'bg-[#0f2942] text-white'
                        : 'bg-amber-400 text-[#0f2942]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          {onResetDemoData && (
            <button
              type="button"
              onClick={onResetDemoData}
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold border border-white/20 bg-white/5 hover:bg-white/15 text-slate-100 transition cursor-pointer"
            >
              إعادة ضبط البيانات التجريبية
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-white/15 hover:bg-white text-white hover:text-[#0f2942] transition cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* الشريط العلوي على الجوال */}
      <header className="md:hidden sticky top-0 z-30 bg-[#0f2942] text-white border-b border-[#163758] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white text-[#0f2942] font-extrabold text-lg flex items-center justify-center shrink-0">
            ج
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm truncate">{currentUser.businessName}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-white font-semibold shrink-0">
                {roleLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate">{currentUser.area} • تعز</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectPage('notifications')}
            className="relative px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold"
            aria-label="الإشعارات"
          >
            🔔
            {totalUnreadNotifications > 0 && (
              <span className="mr-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#0f2942] text-[10px] font-extrabold">
                {totalUnreadNotifications}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-2.5 py-1.5 rounded-lg bg-white text-[#0f2942] text-xs font-bold"
          >
            خروج
          </button>
        </div>
      </header>

      {/* منطقة المحتوى الرئيسية */}
      <main className="flex-1 min-w-0 pb-24 md:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">{children}</div>
      </main>

      {/* قائمة المزيد المنبثقة على الجوال */}
      {mobileMoreOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex flex-col justify-end bg-slate-900/50">
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="flex-1 w-full"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="bg-white rounded-t-2xl border-t border-slate-200 p-4 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-[#0f2942] text-sm">جميع أقسام المنصة</h2>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold"
              >
                إغلاق
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {secondaryMobileItems.map((item) => {
                const isActive = activePage === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPage(item.id)}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-xs font-bold transition ${
                      isActive
                        ? 'bg-[#0f2942] text-white border-[#0f2942]'
                        : 'bg-slate-50 text-[#0f2942] border-slate-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span>{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0f2942] text-[10px]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {onResetDemoData && (
              <button
                type="button"
                onClick={() => {
                  onResetDemoData()
                  setMobileMoreOpen(false)
                }}
                className="w-full py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-slate-50"
              >
                إعادة ضبط البيانات التجريبية
              </button>
            )}
          </div>
        </div>
      )}

      {/* شريط التنقل السفلي على الجوال */}
      <nav
        aria-label="التنقل السفلي"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0f2942] text-white border-t border-[#163758] grid grid-cols-5"
      >
        {primaryMobileItems.map((item) => {
          const isActive = activePage === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPage(item.id)}
              className={`relative py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                isActive ? 'bg-white text-[#0f2942]' : 'text-slate-200'
              }`}
            >
              <span className="text-base leading-none" aria-hidden="true">
                {item.icon}
              </span>
              <span className="truncate max-w-full">{item.shortLabel || item.label}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 left-2 px-1 rounded-full bg-amber-400 text-[#0f2942] text-[9px] font-extrabold">
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen((prev) => !prev)}
          className={`relative py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
            secondaryMobileItems.some((item) => item.id === activePage) || mobileMoreOpen
              ? 'bg-white text-[#0f2942]'
              : 'text-slate-200'
          }`}
        >
          <span className="text-base leading-none" aria-hidden="true">
            ☰
          </span>
          <span>المزيد</span>
          {secondaryMobileItems.some((item) => item.badge > 0) && (
            <span className="absolute top-1 left-2 w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>
      </nav>
    </div>
  )
}
