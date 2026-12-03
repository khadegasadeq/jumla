
import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { ALL_TAIZ_AREAS_LABEL, TAIZ_AREAS } from '../../config/constants'

function getAuthErrorMessage(error, fallback) {
  const code = String(error?.code || '').toLowerCase()
  const message = String(error?.message || '')
  const normalizedMessage = message.toLowerCase()

  if (/[\u0600-\u06ff]/.test(message)) return message
  if (code.includes('invalid_credentials') || normalizedMessage.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
  }
  if (code.includes('email_not_confirmed') || normalizedMessage.includes('email not confirmed')) {
    return 'يرجى تأكيد بريدك الإلكتروني قبل تسجيل الدخول.'
  }
  if (code.includes('user_already_exists') || code.includes('user_already_registered') || normalizedMessage.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجل مسبقاً.'
  }
  if (code.includes('email_address_invalid') || normalizedMessage.includes('invalid email')) {
    return 'أدخل بريدًا إلكترونيًا صحيحًا.'
  }
  if (code.includes('weak_password') || normalizedMessage.includes('password should be at least')) {
    return 'كلمة المرور لا تستوفي متطلبات الأمان. استخدم كلمة مرور أطول.'
  }
  if (code.includes('over_email_send_rate_limit') || normalizedMessage.includes('rate limit')) {
    return 'تم تجاوز الحد المسموح للمحاولات. انتظر قليلًا ثم أعد المحاولة.'
  }
  if (/failed to fetch|network request failed|fetch failed/.test(normalizedMessage)) {
    return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم أعد المحاولة.'
  }

  return fallback
}

export default function AuthScreen({
  onLogin,
  onRegister,
  notice = '',
}) {
  const [mode, setMode] = useState('register')

  // تسجيل الدخول
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginRole, setLoginRole] = useState('merchant')
  const [loginError, setLoginError] = useState('')
  const [showLoginPassword, setShowLoginPassword] = useState(false)

  // إنشاء الحساب
  const [regRole, setRegRole] = useState('merchant')
  const [regName, setRegName] = useState('')
  const [regBusinessName, setRegBusinessName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regArea, setRegArea] = useState(TAIZ_AREAS[0])
  const [regAllAreas, setRegAllAreas] = useState(false)
  const [regDeliveryAreas, setRegDeliveryAreas] = useState([
    TAIZ_AREAS[0],
  ])
  const [regPassword, setRegPassword] = useState('')
  const [showRegPassword, setShowRegPassword] = useState(false)
  const [registerError, setRegisterError] = useState('')
  const [registerNotice, setRegisterNotice] = useState('')
  const [busy, setBusy] = useState(false)

  function handleSwitchMode(nextMode) {
    setMode(nextMode)
    setLoginError('')
    setRegisterError('')
    setRegisterNotice('')
  }

  function toggleDeliveryArea(area) {
    setRegDeliveryAreas((prev) =>
      prev.includes(area)
        ? prev.filter((item) => item !== area)
        : [...prev, area],
    )
  }

  async function handleLoginSubmit(event) {
    event.preventDefault()
    setLoginError('')
    setRegisterNotice('')

    const cleanEmail = loginEmail.trim()

    if (!cleanEmail || !loginPassword) {
      setLoginError('يرجى إدخال البريد الإلكتروني وكلمة المرور.')
      return
    }

    try {
      setBusy(true)
      await onLogin(cleanEmail, loginPassword, loginRole)
    } catch (error) {
      console.error('Login request failed:', error)
      setLoginError(getAuthErrorMessage(error, 'تعذر تسجيل الدخول. تحقق من بياناتك ثم حاول مجدداً.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault()
    setRegisterError('')
    setRegisterNotice('')

    if (!['merchant', 'supplier'].includes(regRole)) {
      setRegisterError('التسجيل متاح للتجار والموردين فقط.')
      return
    }

    const cleanName = regName.trim()
    const cleanBusiness = regBusinessName.trim()
    const cleanEmail = regEmail.trim().toLowerCase()

    if (!cleanName || !cleanBusiness || !cleanEmail || !regPassword) {
      setRegisterError('يرجى تعبئة جميع الحقول المطلوبة.')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setRegisterError('أدخل بريدًا إلكترونيًا صحيحًا.')
      return
    }

    if (regPassword.length < 6) {
      setRegisterError('كلمة المرور يجب ألا تقل عن 6 أحرف.')
      return
    }

    const resolvedDeliveryAreas =
      regRole === 'supplier'
        ? regAllAreas
          ? [ALL_TAIZ_AREAS_LABEL]
          : regDeliveryAreas.length > 0
            ? regDeliveryAreas
            : [regArea]
        : []

    try {
      setBusy(true)

      const result = await onRegister({
        name: cleanName,
        businessName: cleanBusiness,
        email: cleanEmail,
        password: regPassword,
        role: regRole,
        area: regArea,
        deliveryAreas: resolvedDeliveryAreas,
      })

      if (!result?.user?.id) {
        throw new Error('تعذر تأكيد إنشاء الحساب في نظام المصادقة. يرجى المحاولة مرة أخرى.')
      }

      if (regRole === 'supplier') {
        setRegisterNotice(
          'تم إرسال طلب تسجيل المورد بنجاح. سيبقى الحساب قيد مراجعة الإدارة حتى تتم الموافقة عليه.',
        )
      } else if (!result?.session) {
        setRegisterNotice(
          'تم إنشاء الحساب. تحقق من بريدك الإلكتروني واضغط رابط التأكيد، ثم عُد لتسجيل الدخول.',
        )
      } else {
        setRegisterNotice(
          'تم إنشاء الحساب بنجاح. جارٍ تجهيز لوحة التحكم...',
        )
      }

      setRegName('')
      setRegBusinessName('')
      setRegEmail('')
      setRegPassword('')
      setShowRegPassword(false)
      setRegAllAreas(false)
      setRegDeliveryAreas([TAIZ_AREAS[0]])

      if (regRole === 'supplier' || !result?.session) {
        setMode('login')
      }
    } catch (error) {
      console.error('Registration request failed:', error)
      setRegisterError(getAuthErrorMessage(error, 'تعذر إنشاء الحساب. تحقق من البيانات ثم حاول مجدداً.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 flex flex-col">
      <header className="bg-[#0f2942] text-white border-b border-[#163758]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white text-[#0f2942] font-extrabold text-xl flex items-center justify-center shadow-sm">
            ج
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold leading-tight">
              جملة <span className="text-slate-300 font-medium text-sm">| Jumla</span>
            </h1>
            <p className="text-xs text-slate-300">
              منصة الشراء الجماعي لتجار وموردي تعز
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-[#e6eef7] text-[#0f2942] mb-3">
              مدينة تعز • المعاملات بالريال اليمني (ر.ي)
            </span>

            <h2 className="text-2xl font-bold text-[#0f2942] mb-2">
              تجميع الطلبات بأسعار الجملة المباشرة
            </h2>

            <p className="text-sm text-slate-600 leading-relaxed">
              تجمع منصة «جملة» طلبات تجار التجزئة في مدينة تعز للوصول إلى
              الحد الأدنى للكمية، ومقارنة عروض الموردين المؤهلين وتوزيع
              تكلفة النقل بعدالة حسب كمية كل تاجر.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="grid grid-cols-2 bg-slate-100 p-1.5 m-5 rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchMode('login')}
                className={`py-2.5 text-sm font-bold rounded-lg transition ${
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
                className={`py-2.5 text-sm font-bold rounded-lg transition ${
                  mode === 'register'
                    ? 'bg-[#0f2942] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0f2942]'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            <div className="px-6 pb-7">
              {(notice || registerNotice) && (
                <div
                  role="status"
                  className="mb-5 p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-sm leading-relaxed"
                >
                  {registerNotice || notice}
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0f2942]">
                      مرحباً بعودتك إلى جملة
                    </h3>

                    <p className="text-xs text-slate-500 mt-1">
                      أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى حسابك.
                    </p>

                    <div className="mt-4">
                      <span className="block text-sm font-semibold text-slate-700 mb-2">
                        الدخول بصفة
                      </span>

                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { value: 'merchant', label: 'تاجر' },
                          { value: 'supplier', label: 'مورد' },
                          { value: 'admin', label: 'مدير' },
                        ].map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() => setLoginRole(item.value)}
                            className={`py-2.5 rounded-xl border text-sm font-bold transition ${
                              loginRole === item.value
                                ? 'bg-[#0f2942] text-white border-[#0f2942]'
                                : 'bg-white text-slate-600 border-slate-300'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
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
                      htmlFor="login-email"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      البريد الإلكتروني
                    </label>

                    <input
                      id="login-email"
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      كلمة المرور
                    </label>

                    <div className="relative">
                      <input
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="أدخل كلمة المرور"
                        className="w-full px-3.5 py-2.5 pl-12 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      />

                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0f2942]"
                        aria-label={
                          showLoginPassword
                            ? 'إخفاء كلمة المرور'
                            : 'إظهار كلمة المرور'
                        }
                      >
                        {showLoginPassword
                          ? <EyeOff aria-hidden="true" size={18} strokeWidth={1.8} />
                          : <Eye aria-hidden="true" size={18} strokeWidth={1.8} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white font-bold text-sm transition shadow-sm"
                  >
                    {busy ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0f2942]">
                      إنشاء حساب تاجر أو مورد
                    </h3>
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

                  <div>
                    <span className="block text-sm font-semibold text-slate-700 mb-2">
                      نوع الحساب
                    </span>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setRegRole('merchant')}
                        className={`p-3.5 rounded-xl border text-right transition ${
                          regRole === 'merchant'
                            ? 'border-[#0f2942] bg-[#f2f6fb] ring-2 ring-[#0f2942]/15'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-sm text-[#0f2942]">
                          تاجر تجزئة
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          الانضمام للطلبات الجماعية وتخفيض التكلفة
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRegRole('supplier')}
                        className={`p-3.5 rounded-xl border text-right transition ${
                          regRole === 'supplier'
                            ? 'border-[#0f2942] bg-[#f2f6fb] ring-2 ring-[#0f2942]/15'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="font-bold text-sm text-[#0f2942]">
                          مورد جملة
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          تقديم عروض أسعار للطلبات المكتملة
                        </div>
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-500 mt-1.5">
                      التسجيل متاح للتجار والموردين فقط، وحسابات الإدارة تُعتمد داخلياً.
                    </p>
                  </div>

                  {regRole === 'supplier' && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                      بعد إرسال طلب تسجيل المورد، سيبقى الحساب{' '}
                      <strong className="text-[#0f2942]">
                        قيد مراجعة الإدارة
                      </strong>{' '}
                      حتى التحقق من بيانات النشاط والمناطق المغطاة.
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
                        autoComplete="name"
                        required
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
                        {regRole === 'supplier'
                          ? 'اسم الشركة / المستودع'
                          : 'اسم البقالة / المتجر'}
                      </label>

                      <input
                        id="reg-business"
                        type="text"
                        required
                        value={regBusinessName}
                        onChange={(e) => setRegBusinessName(e.target.value)}
                        placeholder={
                          regRole === 'supplier'
                            ? 'مثال: مؤسسة الوادي للجملة'
                            : 'مثال: تموينات الأمل'
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      البريد الإلكتروني
                    </label>

                    <input
                      id="reg-email"
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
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
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${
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

                    <div className="relative">
                      <input
                        id="reg-password"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={6}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="أنشئ كلمة مرور من 6 أحرف على الأقل"
                        className="w-full px-3.5 py-2.5 pl-12 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                      />

                      <button
                        type="button"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0f2942]"
                        aria-label={
                          showRegPassword
                            ? 'إخفاء كلمة المرور'
                            : 'إظهار كلمة المرور'
                        }
                      >
                        {showRegPassword
                          ? <EyeOff aria-hidden="true" size={18} strokeWidth={1.8} />
                          : <Eye aria-hidden="true" size={18} strokeWidth={1.8} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white font-bold text-sm transition shadow-sm"
                  >
                    {busy
                      ? 'جارٍ إنشاء الحساب...'
                      : regRole === 'supplier'
                        ? 'إرسال طلب تسجيل المورد'
                        : 'إنشاء حساب التاجر'}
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
