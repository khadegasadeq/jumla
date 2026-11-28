import { useMemo, useState } from 'react'
import { TAIZ_AREAS } from '../../data/seedData'

const ROLE_LABELS = {
  merchant: 'تاجر',
  supplier: 'مورد',
  admin: 'إدارة',
}

const ROLE_BADGE_STYLES = {
  merchant: 'bg-slate-100 text-[#0f2942] border-slate-200',
  supplier: 'bg-[#e6eef7] text-[#0f2942] border-[#c8daee]',
  admin: 'bg-[#0f2942] text-white border-[#0f2942]',
}

export default function AuthScreen({ users = [], onLogin, onRegister, onResetDemoData }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'

  // حقول تسجيل الدخول
  const [loginPhone, setLoginPhone] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')

  // حقول إنشاء الحساب (تاجر أو مورد فقط)
  const [regRole, setRegRole] = useState('merchant')
  const [regName, setRegName] = useState('')
  const [regBusinessName, setRegBusinessName] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regArea, setRegArea] = useState(TAIZ_AREAS[0])
  const [regAllAreas, setRegAllAreas] = useState(false)
  const [regDeliveryAreas, setRegDeliveryAreas] = useState([TAIZ_AREAS[0]])
  const [regPassword, setRegPassword] = useState('')
  const [registerError, setRegisterError] = useState('')
  const [pendingSupplierNotice, setPendingSupplierNotice] = useState('')

  const demoAccounts = useMemo(
    () => users.filter((user) => user.isDemoAccount),
    [users],
  )

  function handleSwitchMode(nextMode) {
    setMode(nextMode)
    setLoginError('')
    setRegisterError('')
  }

  function toggleDeliveryArea(area) {
    setRegDeliveryAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area],
    )
  }

  function handleLoginSubmit(event) {
    event.preventDefault()
    setLoginError('')
    setPendingSupplierNotice('')

    const cleanPhone = loginPhone.trim()
    if (!cleanPhone || !loginPassword.trim()) {
      setLoginError('يرجى إدخال رقم الجوال وكلمة المرور.')
      return
    }

    const matchedUser = users.find((user) => user.phone === cleanPhone)
    if (!matchedUser) {
      setLoginError('رقم الجوال غير مسجل في منصة جملة. يمكنك إنشاء حساب جديد أو استخدام الدخول السريع.')
      return
    }

    if (matchedUser.accountStatus === 'suspended') {
      setLoginError('تم إيقاف هذا الحساب من قبل إدارة المنصة. يرجى التواصل مع الدعم.')
      return
    }

    if (matchedUser.role === 'supplier' && matchedUser.accountStatus === 'pending_review') {
      setLoginError('حساب المورد الخاص بك لا يزال قيد مراجعة الإدارة، وسيتم تفعيله فور الاعتماد.')
      return
    }

    if (matchedUser.role === 'supplier' && matchedUser.accountStatus === 'rejected') {
      setLoginError(
        `تم رفض طلب تسجيل المورد${
          matchedUser.rejectionReason ? `: ${matchedUser.rejectionReason}` : '.'
        }`,
      )
      return
    }

    onLogin(matchedUser)
  }

  function handleQuickLogin(demoUser) {
    setLoginError('')
    setRegisterError('')
    setPendingSupplierNotice('')
    onLogin(demoUser)
  }

  function handleRegisterSubmit(event) {
    event.preventDefault()
    setRegisterError('')
    setPendingSupplierNotice('')

    // منع اختيار دور الإدارة عند التسجيل
    if (regRole !== 'merchant' && regRole !== 'supplier') {
      setRegisterError('التسجيل العام متاح لحسابات التاجر والمورد فقط.')
      return
    }

    const cleanName = regName.trim()
    const cleanBusiness = regBusinessName.trim()
    const cleanPhone = regPhone.trim()

    if (!cleanName || !cleanBusiness || !cleanPhone || !regPassword.trim()) {
      setRegisterError('يرجى تعبئة جميع الحقول المطلوبة.')
      return
    }

    if (!/^7\d{8}$/.test(cleanPhone)) {
      setRegisterError('يرجى إدخال رقم جوال يمني صحيح مكون من 9 أرقام ويبدأ بالرقم 7.')
      return
    }

    const phoneExists = users.some((user) => user.phone === cleanPhone)
    if (phoneExists) {
      setRegisterError('رقم الجوال مسجل مسبقاً. يرجى تسجيل الدخول أو استخدام رقم آخر.')
      return
    }

    const resolvedDeliveryAreas =
      regRole === 'supplier'
        ? regAllAreas
          ? ['كل مناطق تعز']
          : regDeliveryAreas.length > 0
            ? regDeliveryAreas
            : [regArea]
        : undefined

    const newUser = {
      id: `user-${regRole}-${Date.now()}`,
      name: cleanName,
      businessName: cleanBusiness,
      role: regRole,
      roleLabel: regRole === 'merchant' ? 'تاجر تجزئة' : 'مورد جملة',
      phone: cleanPhone,
      area: regArea,
      city: 'تعز',
      ...(resolvedDeliveryAreas ? { deliveryAreas: resolvedDeliveryAreas } : {}),
      accountStatus: regRole === 'supplier' ? 'pending_review' : 'active',
      isDemoAccount: false,
    }

    onRegister(newUser)

    if (regRole === 'supplier') {
      setPendingSupplierNotice(
        `تم إنشاء طلب حساب المورد لـ «${cleanBusiness}» بنجاح. حساب المورد قيد مراجعة الإدارة حالياً وسيتم إشعاركم فور الموافقة وتفعيله.`,
      )
      setRegName('')
      setRegBusinessName('')
      setRegPhone('')
      setRegPassword('')
      setRegAllAreas(false)
      setRegDeliveryAreas([TAIZ_AREAS[0]])
      setMode('login')
      return
    }

    onLogin(newUser)
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex flex-col">
      {/* شريط علوي بسيط بهوية منصة جملة */}
      <header className="bg-[#0f2942] text-white border-b border-[#163758]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white text-[#0f2942] font-extrabold text-xl flex items-center justify-center shadow-sm">
              ج
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold leading-tight">
                جملة <span className="text-slate-300 font-medium text-sm">| Jumla</span>
              </h1>
              <p className="text-xs text-slate-300">منصة الشراء الجماعي لتجار وموردي تعز</p>
            </div>
          </div>

          {onResetDemoData && (
            <button
              type="button"
              onClick={() => {
                onResetDemoData()
                setLoginError('')
                setRegisterError('')
                setPendingSupplierNotice('')
              }}
              className="text-xs sm:text-sm px-3 py-1.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              إعادة ضبط البيانات التجريبية
            </button>
          )}
        </div>
      </header>

      {/* المحتوى الرئيسي */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* القسم التعريفي والدخول السريع */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[#e6eef7] text-[#0f2942] mb-3">
              مدينة تعز • المعاملات بالريال اليمني (ر.ي)
            </span>
            <h2 className="text-2xl font-bold text-[#0f2942] mb-2">
              تجميع الطلبات بأسعار الجملة المباشرة
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              تجمع منصة «جملة» طلبات تجار التجزئة في مدينة تعز للوصول إلى الحد الأدنى للكمية،
              ومقارنة عروض الموردين المؤهلين وتوزيع تكلفة النقل بعدالة حسب كمية كل تاجر.
            </p>
          </div>

          {/* أزرار الدخول السريع لحسابات التجربة */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#0f2942]">دخول سريع لحسابات التجربة</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  جرّب المنصة مباشرة حسب الدور من بيانات تعز التجريبية
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {demoAccounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => handleQuickLogin(account)}
                  className="w-full text-right p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-[#f2f6fb] hover:border-[#0f2942]/40 transition flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#0f2942] truncate">
                        {account.businessName}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                          ROLE_BADGE_STYLES[account.role] || ROLE_BADGE_STYLES.merchant
                        }`}
                      >
                        {ROLE_LABELS[account.role] || account.roleLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {account.name} • {account.area} • جوال: <span dir="ltr">{account.phone}</span>
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#0f2942] text-white group-hover:bg-[#163758] transition">
                    دخول
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* بطاقة تسجيل الدخول وإنشاء الحساب */}
        <section className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* التبويبات */}
            <div className="grid grid-cols-2 bg-slate-100 p-1.5 m-5 rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchMode('login')}
                className={`py-2.5 text-sm font-bold rounded-lg transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#0f2942] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0f2942]'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('register')}
                className={`py-2.5 text-sm font-bold rounded-lg transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#0f2942] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0f2942]'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            <div className="px-6 pb-7">
              {pendingSupplierNotice && (
                <div
                  role="status"
                  className="mb-5 p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm leading-relaxed"
                >
                  <p className="font-bold mb-1">حساب المورد قيد مراجعة الإدارة</p>
                  <p>{pendingSupplierNotice}</p>
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0f2942]">مرحباً بعودتك إلى جملة</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      أدخل رقم الجوال المسجل وكلمة المرور للوصول إلى لوحتك.
                    </p>
                  </div>

                  {loginError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
                    >
                      {loginError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-phone"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      رقم الجوال
                    </label>
                    <input
                      id="login-phone"
                      type="tel"
                      dir="ltr"
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value)}
                      placeholder="777412890"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-right focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      كلمة المرور
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white font-bold text-sm transition cursor-pointer shadow-sm"
                  >
                    تسجيل الدخول
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0f2942]">إنشاء حساب تاجر أو مورد</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      اختر نوع الحساب وأدخل بيانات النشاط التجاري في مدينة تعز.
                    </p>
                  </div>

                  {registerError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
                    >
                      {registerError}
                    </div>
                  )}

                  {/* اختيار الدور: تاجر أو مورد فقط */}
                  <div>
                    <span className="block text-sm font-semibold text-slate-700 mb-2">
                      نوع الحساب
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setRegRole('merchant')}
                        className={`p-3.5 rounded-xl border text-right transition cursor-pointer ${
                          regRole === 'merchant'
                            ? 'border-[#0f2942] bg-[#f2f6fb] ring-2 ring-[#0f2942]/15'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-sm text-[#0f2942]">تاجر تجزئة</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          الانضمام للطلبات الجماعية وتخفيض التكلفة
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRegRole('supplier')}
                        className={`p-3.5 rounded-xl border text-right transition cursor-pointer ${
                          regRole === 'supplier'
                            ? 'border-[#0f2942] bg-[#f2f6fb] ring-2 ring-[#0f2942]/15'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-sm text-[#0f2942]">مورد جملة</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          تقديم عروض أسعار للطلبات المكتملة
                        </div>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      ملاحظة: التسجيل متاح للتجار والموردين فقط، وحسابات الإدارة تُعتمد داخلياً.
                    </p>
                  </div>

                  {regRole === 'supplier' && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      بعد إرسال طلب تسجيل المورد، سيبقى الحساب{' '}
                      <strong className="text-[#0f2942]">قيد مراجعة الإدارة</strong> حتى التحقق
                      من بيانات المستودع والمناطق المغطاة.
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-name"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        الاسم الكامل
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="مثال: أحمد علي الصبري"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-business"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        {regRole === 'supplier' ? 'اسم الشركة / المستودع' : 'اسم البقالة / المتجر'}
                      </label>
                      <input
                        id="reg-business"
                        type="text"
                        value={regBusinessName}
                        onChange={(e) => setRegBusinessName(e.target.value)}
                        placeholder={
                          regRole === 'supplier' ? 'مثال: مؤسسة الوادي للجملة' : 'مثال: تموينات الأمل'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        رقم الجوال (تعز / اليمن)
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        dir="ltr"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="77XXXXXXX"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-right focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-area"
                        className="block text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        المنطقة في مدينة تعز
                      </label>
                      <select
                        id="reg-area"
                        value={regArea}
                        onChange={(e) => setRegArea(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      >
                        {TAIZ_AREAS.map((area) => (
                          <option key={area} value={area}>
                            {area}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {regRole === 'supplier' && (
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-700">
                          مناطق التوصيل المغطاة في تعز
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f2942] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={regAllAreas}
                            onChange={(e) => setRegAllAreas(e.target.checked)}
                            className="rounded border-slate-300 accent-[#0f2942]"
                          />
                          كل مناطق تعز
                        </label>
                      </div>

                      {!regAllAreas && (
                        <div className="flex flex-wrap gap-2">
                          {TAIZ_AREAS.map((area) => {
                            const selected = regDeliveryAreas.includes(area)
                            return (
                              <button
                                key={area}
                                type="button"
                                onClick={() => toggleDeliveryArea(area)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                                  selected
                                    ? 'bg-[#0f2942] text-white border-[#0f2942]'
                                    : 'bg-white text-slate-700 border-slate-300 hover:border-[#0f2942]/50'
                                }`}
                              >
                                {area}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      كلمة المرور
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="أنشئ كلمة مرور"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white font-bold text-sm transition cursor-pointer shadow-sm"
                  >
                    {regRole === 'supplier' ? 'إرسال طلب تسجيل المورد' : 'إنشاء حساب التاجر والدخول'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
