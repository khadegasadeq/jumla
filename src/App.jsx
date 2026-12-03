import { useEffect, useState } from 'react'
import AdminDashboard from './components/admin/AdminDashboard'
import AuthScreen from './components/auth/AuthScreen'
import MerchantDashboard from './components/merchant/MerchantDashboard'
import SupplierDashboard from './components/supplier/SupplierDashboard'
import { supabase } from './services/supabaseClient'
import {
  loginWithEmail,
  registerWithEmail,
  logoutUser,
} from './services/authService'
import { fetchPublicProducts } from './services/productService'
import { ArrowDown, Store, Warehouse } from 'lucide-react'

function App() {
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authNotice, setAuthNotice] = useState('')

  // حالة تصفح الزائر
  const [showAuth, setShowAuth] = useState(false)
  const [showWelcome, setShowWelcome] = useState(false)
  const [publicProducts, setPublicProducts] = useState([])
  const [publicProductsLoading, setPublicProductsLoading] = useState(true)
  const [publicProductsError, setPublicProductsError] = useState('')

  // تحميل المنتجات النشطة للزائر من Supabase
  useEffect(() => {
    let mounted = true

    async function loadPublicProducts() {
      setPublicProductsLoading(true)
      setPublicProductsError('')

      try {
        const data = await fetchPublicProducts()
        if (!mounted) return
        setPublicProducts(data)
      } catch (error) {
        if (!mounted) return
        console.error('Public products loading error:', error)
        setPublicProductsError('تعذر تحميل المنتجات حالياً. حاول تحديث الصفحة.')
      } finally {
        if (mounted) {
          setPublicProductsLoading(false)
        }
      }
    }

    loadPublicProducts()

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    let mounted = true
    let sessionVersion = 0

    async function loadUserProfile(authUser, version) {
      try {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select(
            'id, full_name, email, phone, role, area, city, account_status, rejection_reason',
          )
          .eq('id', authUser.id)
          .single()

        if (profileError) throw profileError
        if (!profile) throw new Error('لم يتم العثور على بيانات الملف الشخصي.')

        let businessName = ''
        let deliveryAreas = []

        if (profile.role === 'merchant') {
          const { data: shop, error: shopError } = await supabase
            .from('shops')
            .select('shop_name')
            .eq('owner_id', authUser.id)
            .maybeSingle()

          if (shopError) throw shopError
          businessName = shop?.shop_name || ''
        } else if (profile.role === 'supplier') {
          const { data: supplier, error: supplierError } = await supabase
            .from('suppliers')
            .select(
              'company_name, delivery_areas, approval_status, rejection_reason',
            )
            .eq('profile_id', authUser.id)
            .maybeSingle()

          if (supplierError) throw supplierError

          businessName = supplier?.company_name || ''
          deliveryAreas = supplier?.delivery_areas || []
        } else if (profile.role === 'admin') {
          businessName = 'إدارة منصة جملة'
        }

        const user = {
          id: profile.id,
          name: profile.full_name,
          email: profile.email || authUser.email || '',
          phone: profile.phone || '',
          role: profile.role,
          roleLabel:
            profile.role === 'merchant'
              ? 'تاجر تجزئة'
              : profile.role === 'supplier'
                ? 'مورد جملة'
                : 'إدارة',
          businessName,
          area: profile.area,
          city: profile.city,
          deliveryAreas,
          accountStatus: profile.account_status,
          rejectionReason: profile.rejection_reason || '',
        }

        if (!mounted || version !== sessionVersion) return

        if (user.accountStatus === 'suspended') {
          setAuthNotice('تم إيقاف هذا الحساب من إدارة المنصة.')
          await logoutUser()
          return
        }

        if (user.role === 'supplier' && user.accountStatus === 'pending_review') {
          setAuthNotice(
            'حساب المورد قيد مراجعة الإدارة، وسيتم تفعيله بعد الموافقة.',
          )
          await logoutUser()
          return
        }

        if (user.role === 'supplier' && user.accountStatus === 'rejected') {
          setAuthNotice(
            user.rejectionReason
              ? `تم رفض طلب تسجيل المورد: ${user.rejectionReason}`
              : 'تم رفض طلب تسجيل المورد. يرجى مراجعة إدارة المنصة.',
          )
          await logoutUser()
          return
        }

        setAuthNotice('')
        setCurrentUser(user)
      } catch (error) {
        if (!mounted || version !== sessionVersion) return

        console.error('Profile loading error:', error)
        setAuthNotice(
          'تم تسجيل الدخول، لكن تعذر تحميل بيانات الحساب. تحقق من صلاحيات قراءة الجداول في Supabase.',
        )
        setCurrentUser(null)
        // A profile fetch failure can be transient (for example, offline).
        // Keep the persisted session and let the user retry after connectivity returns.
        setLoading(false)
      } finally {
        if (mounted && version === sessionVersion) {
          setLoading(false)
        }
      }
    }

    function handleSession(session) {
      sessionVersion += 1
      const version = sessionVersion

      if (!session?.user) {
        setCurrentUser(null)
        setLoading(false)
        return
      }

      setLoading(true)
      void loadUserProfile(session.user, version)
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSession(session)
    })

    const initialSessionVersion = sessionVersion
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      // Ignore this initial snapshot if an auth event arrived while it was pending.
      if (sessionVersion !== initialSessionVersion) return

      if (error) {
        console.error('Session loading error:', error)
        setAuthNotice('تعذر التحقق من جلسة الدخول. حاول تسجيل الدخول مجدداً.')
        setLoading(false)
        return
      }

      handleSession(data.session)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  async function handleRegister(formData) {
    const result = await registerWithEmail(formData)

    // المورد لا يدخل لوحة التحكم قبل موافقة الإدارة.
    if (formData.role === 'supplier' && result.session) {
      await logoutUser()
    }

    return result
  }

  async function handleLogout() {
    await logoutUser()
    setShowAuth(false)
    setShowWelcome(false)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#d8e4f1] border-t-[#0f2942] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-600">جارٍ التحقق من الحساب...</p>
        </div>
      </div>
    )
  }

  // صفحة الدخول للزائر تبقى كما هي، وصفحة التعريف متاحة أيضاً للمستخدم المسجل.
  if (!currentUser && showAuth) {
    return (
        <div className="min-h-screen bg-[#f4f6f9]">
          <div className="max-w-6xl mx-auto px-4 pt-5">
            <button
              type="button"
              onClick={() => setShowAuth(false)}
              className="text-sm font-semibold text-[#0f2942] hover:text-[#315b7d] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5"><span aria-hidden="true">{<ArrowDown className="rotate-90" size={16} strokeWidth={1.8} />}</span>العودة إلى تصفح المنتجات</span>
            </button>
          </div>

          <AuthScreen
            onLogin={loginWithEmail}
            onRegister={handleRegister}
            notice={authNotice}
          />
        </div>
    )
  }

  function renderWelcomePage(handleWelcomeAction) {
    const featuredProducts = publicProducts.slice(0, 3)
    const welcomeActionLabel = currentUser
      ? 'متابعة إلى لوحة التحكم'
      : 'تسجيل الدخول / حساب جديد'

    return (
      <div dir="rtl" className="min-h-screen bg-[#f4f6f9]">
        <header className="bg-gradient-to-l from-[#0f2942] to-[#163758] text-white shadow-sm">
          <div className="max-w-6xl mx-auto px-5 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold">جملة | Jumla</h1>
              <p className="text-sm text-slate-300 mt-1">
                شراء جماعي يربط تجار التجزئة بالموردين في تعز
              </p>
            </div>

            <button
              type="button"
              onClick={handleWelcomeAction}
              className="shrink-0 self-start sm:self-auto bg-white text-[#0f2942] px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-slate-100 transition cursor-pointer"
            >
              {welcomeActionLabel}
            </button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-5 py-10">
          <section className="relative mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f2942] to-[#1e4973] p-6 sm:p-10 text-white shadow-lg">
            <div className="grid lg:grid-cols-[1.15fr_0.85fr] items-center gap-8">
              <div className="max-w-2xl">
                <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-slate-100">
                  منصة الشراء الجماعي لتجار تعز
                </span>
                <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold leading-tight">
                  متاجر صغيرة، واحتياج مشترك، وطلب جماعي للمورد
                </h2>
                <p className="mt-4 text-sm sm:text-base leading-7 text-slate-200">
                  تساعد جملة المتاجر الصغيرة على جمع احتياجاتها، والوصول إلى الحد الأدنى للطلب، ومقارنة عروض الموردين وتكاليف النقل قبل اعتماد الطلب.
                </p>
                <button
                  type="button"
                  onClick={handleWelcomeAction}
                  className="mt-6 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-[#0f2942] shadow-sm transition hover:bg-slate-100"
                >
                  {currentUser ? 'متابعة إلى لوحة التحكم' : 'سجّل للمشاركة في الشراء الجماعي'}
                </button>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-5 sm:p-6">
                <figure className="mb-6 rounded-xl border border-white/15 bg-white/10 p-4">
                  <figcaption className="mb-3 text-xs font-semibold text-slate-200">
                    تصور مبسط: المتاجر تجمع احتياجاتها في طلب واحد للمورد
                  </figcaption>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {['متجر', 'متجر', 'متجر'].map((label, index) => (
                      <div key={`${label}-${index}`} className="rounded-lg bg-white p-2 text-[#0f2942]">
                        <Store aria-hidden="true" className="mx-auto h-6 w-6" strokeWidth={1.7} />
                        <span className="mt-1 block text-[11px] font-bold">{label}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-slate-200">
                    <ArrowDown aria-hidden="true" size={14} strokeWidth={1.8} />
                    <span>تجميع الاحتياجات</span>
                    <ArrowDown aria-hidden="true" size={14} strokeWidth={1.8} />
                  </div>
                  <div className="rounded-lg bg-white px-3 py-2 text-center text-xs font-extrabold text-[#0f2942]">
                    طلب شراء جماعي
                  </div>
                  <div className="flex justify-center py-2 text-slate-200"><ArrowDown aria-hidden="true" size={14} strokeWidth={1.8} /></div>
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-white/25 px-3 py-2 text-xs font-bold text-white">
                    <Warehouse aria-hidden="true" className="h-5 w-5" strokeWidth={1.7} />
                    <span>المورد</span>
                  </div>
                </figure>
                <h3 className="text-base font-bold">كيف تسير عملية الشراء الجماعي؟</h3>
                <ol className="mt-4 space-y-4">
                  {[
                    'اختر منتجاً متاحاً من مورد معتمد.',
                    'أنشئ إعلاناً أو انضم إليه، وأضف كميتك.',
                    'عند بلوغ الحد الأدنى، قارن العروض واعتمد المورد.',
                    'تابع تحديثات المورد وأكّد استلام حصتك عند وصولها.',
                  ].map((step, index) => (
                    <li key={step} className="flex items-start gap-3 text-sm leading-6 text-slate-100">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-[#0f2942]">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>

          <section className="mb-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ['كميات مجمعة', 'شارك مع متاجر أخرى للوصول إلى الحد الأدنى للطلب.'],
              ['عروض قابلة للمقارنة', 'راجع سعر البضاعة وتكلفة النقل قبل اختيار العرض.'],
              ['متابعة واضحة', 'تابع حالة الطلب وأكّد استلام حصتك بنفسك.'],
            ].map(([title, description]) => (
              <article key={title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="font-extrabold text-[#0f2942]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </section>

          {publicProductsLoading ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
              <div className="w-9 h-9 border-4 border-[#d8e4f1] border-t-[#0f2942] rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-slate-600">جارٍ تحميل المنتجات...</p>
            </div>
          ) : publicProductsError ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-red-200">
              <p className="text-red-600 text-sm mb-4">{publicProductsError}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="bg-[#0f2942] text-white px-5 py-2 rounded-lg text-sm font-bold cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : featuredProducts.length > 0 ? (
            <section>
              <div className="mb-6">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0f2942] mb-2">
                  اكتشف منتجات الجملة
                </h2>
                <p className="text-slate-600 text-sm leading-7">
                  تصفح المنتجات المتاحة من الموردين المعتمدين وابدأ رحلتك في الشراء الجماعي.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {featuredProducts.map((product) => (
                <article
                  key={product.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
                >
                  <div>
                    {product.imageUrl && (
                      <div className="mb-4 overflow-hidden rounded-xl bg-slate-100">
                        <img
                          src={product.imageUrl}
                          alt={`صورة ${product.name}`}
                          loading="lazy"
                          className="aspect-[4/3] w-full object-cover"
                          onError={(event) => { event.currentTarget.hidden = true }}
                        />
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h3 className="font-bold text-[#0f2942] text-lg">
                        {product.name}
                      </h3>
                      <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full shrink-0">
                        {product.category || 'منتج'}
                      </span>
                    </div>

                    {product.description && (
                      <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                        {product.description}
                      </p>
                    )}

                    <div className="space-y-2.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">سعر الجملة</span>
                        <strong className="text-[#0f2942]">
                          {Number(product.wholesale_price).toLocaleString('en-US')} ر.ي
                        </strong>
                      </div>

                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">الوحدة</span>
                        <span className="text-slate-700">{product.unit || '—'}</span>
                      </div>

                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">الحد الأدنى للطلب</span>
                        <span className="text-slate-700">
                          {product.min_group_quantity ?? '—'}
                        </span>
                      </div>

                      <div className="flex justify-between gap-3">
                        <span className="text-slate-500">الكمية المتاحة</span>
                        <span className="text-slate-700">
                          {product.available_quantity ?? '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleWelcomeAction}
                    className="w-full mt-5 bg-[#0f2942] text-white py-2.5 rounded-xl text-sm font-bold hover:bg-[#193d5e] shadow-sm transition cursor-pointer"
                  >
                    {currentUser ? 'متابعة إلى لوحة التحكم' : 'سجل حسابك للمشاركة'}
                  </button>
                </article>
              ))}
              </div>
            </section>
          ) : null}

          <section className="mt-12 bg-white border border-slate-200 rounded-2xl p-7 text-center">
            <h3 className="text-xl font-extrabold text-[#0f2942] mb-2">
              {currentUser ? 'أكمل استخدام جملة من لوحة التحكم' : 'هل أنت صاحب بقالة أو مورد؟'}
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              {currentUser
                ? 'تابع منتجاتك وطلباتك باستخدام أدوات الحساب الحالية.'
                : 'انضم إلى جملة واستفد من قوة الشراء الجماعي.'}
            </p>
            <button
              type="button"
              onClick={handleWelcomeAction}
              className="bg-[#0f2942] text-white px-7 py-3 rounded-xl font-bold text-sm hover:bg-[#193d5e] transition cursor-pointer"
            >
              {welcomeActionLabel}
            </button>
          </section>
        </main>

        <footer className="text-center text-xs text-slate-500 py-6">
          جملة | منصة الشراء الجماعي للبقالات الصغيرة في تعز
        </footer>
      </div>
    )
  }

  if (!currentUser) {
    return renderWelcomePage(() => setShowAuth(true))
  }

  const welcomeContent = showWelcome
    ? renderWelcomePage(() => setShowWelcome(false))
    : null

  if (currentUser.role === 'merchant') {
    return (
      <MerchantDashboard
        currentUser={currentUser}
        onLogout={handleLogout}
        onShowWelcome={() => setShowWelcome(true)}
        welcomeContent={welcomeContent}
      />
    )
  }

  if (currentUser.role === 'supplier') {
    return (
      <SupplierDashboard
        currentUser={currentUser}
        onLogout={handleLogout}
        onShowWelcome={() => setShowWelcome(true)}
        welcomeContent={welcomeContent}
      />
    )
  }

  if (currentUser.role === 'admin') {
    return (
      <AdminDashboard
        currentUser={currentUser}
        onLogout={handleLogout}
        onShowWelcome={() => setShowWelcome(true)}
        welcomeContent={welcomeContent}
      />
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] p-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md text-center">
        <h2 className="font-bold text-[#0f2942] mb-2">نوع الحساب غير معروف</h2>
        <p className="text-sm text-slate-600 mb-4">
          لا يمكن فتح لوحة التحكم لهذا الحساب. تواصل مع إدارة المنصة.
        </p>
        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 rounded-lg bg-[#0f2942] text-white cursor-pointer"
        >
          تسجيل الخروج
        </button>
      </div>
    </div>
  )
}

export default App
