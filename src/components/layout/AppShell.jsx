import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bell, LogOut, Menu, PlayCircle, ShoppingBasket } from 'lucide-react'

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
  onShowWelcome,
  welcomeContent,
  children,
}) {
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const pageHistoryRef = useRef([activePage])
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const logoutDialogRef = useRef(null)
  const logoutReturnFocusRef = useRef(null)
  const [tourStepIndex, setTourStepIndex] = useState(null)
  const tourStorageKey = currentUser?.id
    ? `jumla:onboarding-dismissed:${currentUser.id}`
    : null
  const [tourDismissal, setTourDismissal] = useState(() => {
    if (!tourStorageKey) return { key: null, dismissed: false }
    try {
      return { key: tourStorageKey, dismissed: window.localStorage.getItem(tourStorageKey) === 'true' }
    } catch {
      return { key: tourStorageKey, dismissed: false }
    }
  })
  const tourDismissed = tourDismissal.key === tourStorageKey && tourDismissal.dismissed

  useEffect(() => {
    const history = pageHistoryRef.current
    if (history[history.length - 1] !== activePage) history.push(activePage)
  }, [activePage])

  useEffect(() => {
    if (!logoutConfirmOpen) return undefined

    function handleDialogKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setLogoutConfirmOpen(false)
        logoutReturnFocusRef.current?.focus()
        return
      }

      if (event.key !== 'Tab' || !logoutDialogRef.current) return
      const focusable = [...logoutDialogRef.current.querySelectorAll('button:not([disabled])')]
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleDialogKeyDown)
    return () => window.removeEventListener('keydown', handleDialogKeyDown)
  }, [logoutConfirmOpen])

  const tourStepsByRole = {
    تاجر: [
      { pageId: 'products', title: 'تصفح المنتجات', description: 'راجع المنتجات المتاحة وأسعارها وحدود الطلب قبل بدء المشاركة.' },
      { pageId: 'create-order', title: 'أنشئ طلباً جماعياً', description: 'اختر المنتج وحدد احتياجك ليظهر إعلان الشراء لبقية التجار.' },
      { pageId: 'orders', title: 'تابع الطلبات والعروض', description: 'انضم إلى الطلبات المفتوحة، ثم تابع اكتمال الكمية والعروض.' },
    ],
    مورد: [
      { pageId: 'products', title: 'أدر منتجاتك', description: 'أضف منتجاتك وحدّث الأسعار والكميات ومعلومات التوصيل.' },
      { pageId: 'available-orders', title: 'استعرض الطلبات المفتوحة', description: 'راجع الطلبات المتاحة وقدّم عرضاً عند ملاءمته.' },
      { pageId: 'incoming-orders', title: 'تابع الطلبات الواردة', description: 'بعد اعتماد عرضك، راجع الطلبات المرسلة إليك وتابع تنفيذها.' },
    ],
    إدارة: [
      { pageId: 'users', title: 'إدارة الحسابات', description: 'راجع حسابات المستخدمين وحالتها من قسم المستخدمين.' },
      { pageId: 'supplier-review', title: 'مراجعة الموردين', description: 'تابع طلبات اعتماد الموردين من القسم المخصص.' },
      { pageId: 'products', title: 'مراقبة المنتجات', description: 'راجع المنتجات المنشورة وحالاتها من لوحة الإدارة.' },
    ],
  }
  const tourSteps = tourStepsByRole[roleLabel] || []
  const activeTourStep = Number.isInteger(tourStepIndex)
    ? tourSteps[tourStepIndex]
    : null

  const primaryMobileItems = navItems.slice(0, 4)
  const secondaryMobileItems = navItems.slice(4)

  const totalUnreadNotifications =
    navItems.find((item) => item.id === 'notifications')?.badge || 0

  function handleSelectPage(pageId) {
    onNavigate(pageId)
    setMobileMoreOpen(false)
  }

  function handleBack() {
    const allowedPageIds = new Set(navItems.map((item) => item.id))
    const history = pageHistoryRef.current
    const previousPage = [...history].reverse().find((pageId) => pageId !== activePage && allowedPageIds.has(pageId))
    const fallbackPage = navItems.find((item) => item.id === 'home')?.id || navItems[0]?.id
    const targetPage = previousPage || fallbackPage

    if (!targetPage || targetPage === activePage) return
    pageHistoryRef.current = previousPage
      ? history.slice(0, history.lastIndexOf(previousPage) + 1)
      : [targetPage]
    handleSelectPage(targetPage)
  }

  function openLogoutConfirmation(event) {
    logoutReturnFocusRef.current = event.currentTarget
    setLogoutConfirmOpen(true)
  }

  function closeLogoutConfirmation() {
    setLogoutConfirmOpen(false)
    logoutReturnFocusRef.current?.focus()
  }

  async function confirmLogout() {
    setLogoutConfirmOpen(false)
    await onLogout()
  }

  function startTour() {
    setMobileMoreOpen(false)
    setTourStepIndex(0)
  }

  function dismissTour() {
    setTourStepIndex(null)
    if (!tourStorageKey) return
    try {
      window.localStorage.setItem(tourStorageKey, 'true')
    } catch {
      // Keep this preference local when browser storage is available.
    }
    setTourDismissal({ key: tourStorageKey, dismissed: true })
  }

  function advanceTour() {
    if (tourStepIndex === tourSteps.length - 1) {
      dismissTour()
      return
    }
    setTourStepIndex((step) => step + 1)
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex flex-col md:flex-row">
      {/* القائمة الجانبية على الكمبيوتر والتابلت */}
      <aside inert={Boolean(welcomeContent)} className="hidden md:flex md:w-72 md:shrink-0 md:flex-col bg-[#0f2942] text-white border-l border-[#163758] sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onShowWelcome}
              aria-label="تعريف بمنصة جملة"
              className="w-10 h-10 rounded-xl bg-white text-[#0f2942] font-extrabold text-xl flex items-center justify-center shadow-sm transition hover:bg-slate-100"
            >
              ج
            </button>
            <div>
              <h1 className="text-lg font-bold leading-tight">
                جملة <span className="text-slate-300 font-medium text-xs">| Jumla</span>
              </h1>
              <p className="text-xs text-slate-300">منصة الشراء الجماعي • تعز</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onShowWelcome}
            className="group mt-4 flex min-h-16 w-full items-center gap-3 rounded-xl border border-teal-300/30 bg-gradient-to-l from-[#163f5d] to-[#0f2942] px-3 py-3 text-right text-sm font-bold text-white shadow-md transition duration-200 hover:border-teal-200/60 hover:from-[#1d5272] hover:to-[#163758] hover:shadow-lg active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f2942]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c9f2e8] text-[#0f766e] shadow-inner transition group-hover:bg-[#d9fff4]">
              <ShoppingBasket aria-hidden="true" size={20} strokeWidth={1.8} />
            </span>
            <span className="min-w-0">
              <span className="block font-extrabold">اكتشف جملة</span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-300">تعرّف على تجربة الشراء الجماعي</span>
            </span>
          </button>

          <div className="mt-4 p-3 rounded-xl bg-white/10 border border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold truncate">
                {currentUser.businessName || currentUser.name}
              </span>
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
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#0f2942] shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                } ${activeTourStep?.pageId === item.id ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-[#0f2942]' : ''}`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className={`w-8 h-8 rounded-lg inline-flex items-center justify-center text-base leading-none shrink-0 ${isActive ? 'bg-[#e6eef7]' : 'bg-white/10'}`} aria-hidden="true">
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
          <button
            type="button"
            onClick={startTour}
            className="flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-sky-300/50 bg-[#1e4973] px-3 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#285b88]"
          >
            <PlayCircle aria-hidden="true" size={20} strokeWidth={1.8} className="shrink-0" />
            الجولة التعريفية
          </button>
          <button
            type="button"
            onClick={openLogoutConfirmation}
            className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-red-950/60 hover:bg-red-900 text-red-100 transition cursor-pointer"
          >
            <span className="flex items-center justify-center gap-2">
              <LogOut aria-hidden="true" size={16} strokeWidth={1.8} className="shrink-0" />
              <span>تسجيل الخروج</span>
            </span>
          </button>
        </div>
      </aside>

      {/* الشريط العلوي على الجوال */}
      <header inert={Boolean(welcomeContent)} className="md:hidden sticky top-0 z-30 bg-[#0f2942] text-white border-b border-[#163758] px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onShowWelcome}
            aria-label="تعريف بمنصة جملة"
            className="w-9 h-9 rounded-lg bg-white text-[#0f2942] font-extrabold text-lg flex items-center justify-center shrink-0"
          >
            ج
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm truncate">
                {currentUser.businessName || currentUser.name}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/15 text-white font-semibold shrink-0">
                {roleLabel}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate">{currentUser.area} • تعز</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {navItems.some((item) => item.id === 'notifications') && (
            <button
              type="button"
              onClick={() => handleSelectPage('notifications')}
              className="relative px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold"
              aria-label="الإشعارات"
            >
              <Bell aria-hidden="true" size={18} strokeWidth={1.8} />
              {totalUnreadNotifications > 0 && (
                <span className="mr-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-[#0f2942] text-[10px] font-extrabold">
                  {totalUnreadNotifications}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={openLogoutConfirmation}
            className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <LogOut aria-hidden="true" size={14} strokeWidth={1.8} className="shrink-0" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* منطقة المحتوى الرئيسية */}
      <main inert={Boolean(welcomeContent)} className="flex-1 min-w-0 pb-24 md:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {activePage !== 'home' && activePage !== 'order-details' && navItems.some((item) => item.id === activePage) && (
            <div className="mb-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-[#0f2942] shadow-sm transition hover:border-[#94a3b8] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb] focus-visible:ring-offset-2"
                aria-label="الرجوع إلى الصفحة السابقة"
              >
                <ArrowRight aria-hidden="true" size={18} strokeWidth={1.8} />
                <span>رجوع</span>
              </button>
            </div>
          )}
          {activePage === 'home' && !tourDismissed && tourSteps.length > 0 && !activeTourStep && (
            <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#c8daee] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <h2 className="font-extrabold text-[#0f2942]">مرحباً بك في جملة</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">ابدأ جولة قصيرة للتعرّف على أقسام لوحتك، ويمكنك فتحها لاحقاً من القائمة.</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startTour}
                  className="rounded-xl bg-[#0f2942] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#163758]"
                >
                  ابدأ الجولة التعريفية
                </button>
                <button
                  type="button"
                  onClick={dismissTour}
                  className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  aria-label="إخفاء بطاقة الجولة التعريفية"
                >
                  لاحقاً
                </button>
              </div>
            </section>
          )}
          {children}
        </div>
      </main>

      {/* قائمة المزيد المنبثقة على الجوال */}
      {mobileMoreOpen && (
        <div inert={Boolean(welcomeContent)} className="md:hidden fixed inset-0 z-40 flex flex-col justify-end bg-slate-900/50">
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="flex-1 w-full"
            onClick={() => setMobileMoreOpen(false)}
          />
          <div className="max-h-[85dvh] overflow-y-auto bg-white rounded-t-2xl border-t border-slate-200 p-4 space-y-3 shadow-xl">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-[#0f2942] text-sm">جميع أقسام المنصة</h2>
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen(false)}
                  className="min-h-10 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  إغلاق
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false)
                    onShowWelcome?.()
                  }}
                  className="group flex min-h-14 items-center gap-2 rounded-xl border border-teal-300/30 bg-gradient-to-l from-[#163f5d] to-[#0f2942] px-2.5 py-2 text-right text-white shadow-sm transition duration-200 hover:border-teal-200/60 hover:from-[#1d5272] hover:to-[#163758] hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#c9f2e8] text-[#0f766e] transition group-hover:bg-[#d9fff4]">
                    <ShoppingBasket aria-hidden="true" size={16} strokeWidth={1.8} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold">اكتشف جملة</span>
                    <span className="mt-0.5 block text-[9px] leading-3 text-slate-300">تعرّف على الشراء الجماعي</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={startTour}
                  className="flex min-h-14 items-center gap-2 rounded-lg border border-sky-300 bg-[#1e4973] px-2.5 py-2 text-right text-white shadow-sm transition hover:bg-[#285b88]"
                >
                  <PlayCircle aria-hidden="true" size={20} strokeWidth={1.8} className="shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-extrabold">الجولة التعريفية</span>
                    <span className="mt-0.5 block text-[10px] leading-4 text-slate-200">تعرّف على أقسام لوحتك</span>
                  </span>
                </button>
              </div>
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
                      <span className="inline-flex shrink-0 items-center justify-center" aria-hidden="true">{item.icon}</span>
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
          </div>
        </div>
      )}

      {/* شريط التنقل السفلي على الجوال */}
      <nav
        aria-label="التنقل السفلي"
        inert={Boolean(welcomeContent)}
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0f2942] text-white border-t border-[#163758] grid grid-cols-5"
      >
        {primaryMobileItems.map((item) => {
          const isActive = activePage === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPage(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                isActive ? 'bg-white text-[#0f2942]' : 'text-slate-200'
              } ${activeTourStep?.pageId === item.id ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-[#0f2942]' : ''}`}
            >
              <span className="w-7 h-7 inline-flex items-center justify-center text-base leading-none" aria-hidden="true">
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
          aria-expanded={mobileMoreOpen}
          className={`relative py-2 px-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
            secondaryMobileItems.some((item) => item.id === activePage) || mobileMoreOpen
              ? 'bg-white text-[#0f2942]'
              : 'text-slate-200'
          }`}
        >
          <span className="w-7 h-7 inline-flex items-center justify-center text-base leading-none" aria-hidden="true">
            <Menu aria-hidden="true" size={20} strokeWidth={1.8} />
          </span>
          <span>المزيد</span>
          {secondaryMobileItems.some((item) => item.badge > 0) && (
            <span className="absolute top-1 left-2 w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>
      </nav>

      {welcomeContent && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#f4f6f9]">
          {welcomeContent}
        </div>
      )}

      {activeTourStep && (
        <section
          aria-label="جولة تعريفية"
          aria-live="polite"
          className="fixed bottom-24 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl md:bottom-6 md:right-[19rem]"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-500">
              جولة {tourStepIndex + 1} من {tourSteps.length}
            </span>
            <button
              type="button"
              onClick={dismissTour}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              تخطي الجولة
            </button>
          </div>
          <h2 className="mt-2 font-extrabold text-[#0f2942]">{activeTourStep.title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{activeTourStep.description}</p>
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={tourStepIndex === 0}
              onClick={() => setTourStepIndex((step) => Math.max(0, step - 1))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              السابق
            </button>
            <button
              type="button"
              onClick={advanceTour}
              className="rounded-lg bg-[#0f2942] px-3 py-2 text-xs font-bold text-white hover:bg-[#163758]"
            >
              {tourStepIndex === tourSteps.length - 1 ? 'إنهاء' : 'التالي'}
            </button>
          </div>
        </section>
      )}

      {logoutConfirmOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4">
          <section
            ref={logoutDialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logout-dialog-title"
            aria-describedby="logout-dialog-description"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
                <LogOut aria-hidden="true" size={21} strokeWidth={1.8} />
              </span>
              <div>
                <h2 id="logout-dialog-title" className="text-base font-extrabold text-[#0f2942]">
                  هل أنت متأكد من تسجيل الخروج؟
                </h2>
                <p id="logout-dialog-description" className="mt-1 text-sm leading-6 text-slate-600">
                  ستحتاج إلى تسجيل الدخول مجدداً للوصول إلى حسابك.
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                onClick={closeLogoutConfirmation}
                className="min-h-11 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void confirmLogout()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2"
              >
                <LogOut aria-hidden="true" size={16} strokeWidth={1.8} />
                تسجيل الخروج
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
