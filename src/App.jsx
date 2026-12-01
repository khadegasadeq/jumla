
import { useEffect, useState } from 'react'
import AdminDashboard from './components/admin/AdminDashboard'
import AuthScreen from './components/auth/AuthScreen'
import MerchantDashboard from './components/merchant/MerchantDashboard'
import SupplierDashboard from './components/supplier/SupplierDashboard'
import {
  loadPersistedSeedData,
  resetSeedData,
  savePersistedSeedData,
} from './data/seedData'
import { supabase } from './services/supabaseClient'
import {
  loginWithEmail,
  registerWithEmail,
  logoutUser,
} from './services/authService'
import { fetchAdminUsers } from './services/adminService'

function App() {
  const [appData, setAppData] = useState(() => loadPersistedSeedData())
  const [currentUser, setCurrentUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authNotice, setAuthNotice] = useState('')

  // حالة تصفح الزائر
  const [showAuth, setShowAuth] = useState(false)
  const [publicProducts, setPublicProducts] = useState([])
  const [publicProductsLoading, setPublicProductsLoading] = useState(true)
  const [publicProductsError, setPublicProductsError] = useState('')

  useEffect(() => {
    savePersistedSeedData(appData)
  }, [appData])

  // تحميل المنتجات النشطة للزائر من Supabase
  useEffect(() => {
    let mounted = true

    async function loadPublicProducts() {
      setPublicProductsLoading(true)
      setPublicProductsError('')

      const { data, error } = await supabase
        .from('products')
        .select(`
          id,
          name,
          category,
          unit,
          wholesale_price,
          min_group_quantity,
          available_quantity,
          delivery_areas,
          created_at
        `)
        .eq('status', 'active')
        .order('created_at', { ascending: false })

      if (!mounted) return

      if (error) {
        console.error('Public products loading error:', error)
        setPublicProductsError('تعذر تحميل المنتجات حاليًا. حاول تحديث الصفحة.')
      } else {
        setPublicProducts(data || [])
      }

      setPublicProductsLoading(false)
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
          isDemoAccount: false,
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

        // تحميل جميع الحسابات عند دخول المدير
        if (user.role === 'admin') {
          try {
            const adminUsers = await fetchAdminUsers()

            if (!mounted || version !== sessionVersion) return
            setAppData((previous) => ({
              ...previous,
              users: adminUsers,
            }))
          } catch (adminError) {
            console.error('Admin users loading error:', adminError)
            setAuthNotice(
              'تم تسجيل دخول المدير، لكن تعذر تحميل قائمة المستخدمين. تحقق من صلاحيات قراءة جداول Supabase.',
            )
          }
        } else {
          setAppData((previous) => ({
            ...previous,
            users: [
              ...(previous.users || []).filter(
                (item) => item.id !== user.id,
              ),
              user,
            ],
          }))
        }
      } catch (error) {
        if (!mounted || version !== sessionVersion) return

        console.error('Profile loading error:', error)

        setAuthNotice(
          'تم تسجيل الدخول، لكن تعذر تحميل بيانات الحساب. تحقق من صلاحيات قراءة الجداول في Supabase.',
        )

        setCurrentUser(null)
        await logoutUser()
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

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return

      if (error) {
        console.error('Session loading error:', error)
        setAuthNotice('تعذر التحقق من جلسة الدخول. حاول تسجيل الدخول مجددًا.')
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
  }

  function handleResetDemoData() {
    setAppData(resetSeedData())
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9]">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#d8e4f1] border-t-[#0f2942] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-600">
            جارٍ التحقق من الحساب...
          </p>
        </div>
      </div>
    )
  }

  // صفحة الزائر والتسجيل
  if (!currentUser) {
    if (showAuth) {
      return (
        <div className="min-h-screen bg-[#f4f6f9]">
          <div className="max-w-6xl mx-auto px-4 pt-5">
            <button
              type="button"
              onClick={() => setShowAuth(false)}
              className="text-sm font-semibold text-[#0f2942] hover:text-[#315b7d]"
            >
              ← العودة إلى تصفح المنتجات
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

    return (
      <div dir="rtl" className="min-h-screen bg-[#f4f6f9]">
        <header className="bg-[#0f2942] text-white">
          <div className="max-w-6xl mx-auto px-5 py-5 flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold">جملة</h1>
              <p className="text-sm text-slate-300 mt-1">
                قوة الشراء معًا... لتكلفة توريد أكثر كفاءة
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAuth(true)}
              className="shrink-0 bg-white text-[#0f2942] px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-slate-100 transition"
            >
              تسجيل الدخول
            </button>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-5 py-10">
          <section className="mb-8">
            <h2 className="text-2xl font-extrabold text-[#0f2942] mb-2">
              اكتشف منتجات الجملة
            </h2>
            <p className="text-slate-600 text-sm leading-7">
              تصفح المنتجات المتاحة من الموردين وابدأ رحلتك في الشراء الجماعي.
            </p>
          </section>

          {publicProductsLoading ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
              <div className="w-9 h-9 border-4 border-[#d8e4f1] border-t-[#0f2942] rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-slate-600">
                جارٍ تحميل المنتجات...
              </p>
            </div>
          ) : publicProductsError ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-red-200">
              <p className="text-red-600 text-sm mb-4">
                {publicProductsError}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="bg-[#0f2942] text-white px-5 py-2 rounded-lg text-sm font-bold"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : publicProducts.length === 0 ? (
            <div className="bg-white rounded-2xl p-10 text-center border border-slate-200">
              <p className="text-slate-700 font-semibold mb-2">
                لا توجد منتجات متاحة حاليًا
              </p>
              <p className="text-sm text-slate-500">
                ستظهر المنتجات هنا عند إضافتها من الموردين المعتمدين.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {publicProducts.map((product) => (
                <article
                  key={product.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <h3 className="font-bold text-[#0f2942] text-lg">
                      {product.name}
                    </h3>
                    <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full shrink-0">
                      {product.category || 'منتج'}
                    </span>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">سعر الجملة</span>
                      <strong className="text-[#0f2942]">
                        {Number(product.wholesale_price).toLocaleString('en-US')} ر.ي
                      </strong>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">الوحدة</span>
                      <span className="text-slate-700">
                        {product.unit || '—'}
                      </span>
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

                  <button
                    type="button"
                    onClick={() => setShowAuth(true)}
                    className="w-full mt-5 bg-[#0f2942] text-white py-2.5 rounded-xl text-sm font-bold hover:bg-[#193d5e] transition"
                  >
                    سجل حسابك للمشاركة
                  </button>
                </article>
              ))}
            </div>
          )}

          <section className="mt-12 bg-white border border-slate-200 rounded-2xl p-7 text-center">
            <h3 className="text-xl font-extrabold text-[#0f2942] mb-2">
              هل أنت صاحب بقالة أو مورد؟
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              انضم إلى جملة واستفد من قوة الشراء الجماعي.
            </p>
            <button
              type="button"
              onClick={() => setShowAuth(true)}
              className="bg-[#0f2942] text-white px-7 py-3 rounded-xl font-bold text-sm hover:bg-[#193d5e] transition"
            >
              إنشاء حساب جديد
            </button>
          </section>
        </main>

        <footer className="text-center text-xs text-slate-500 py-6">
          جملة | منصة الشراء الجماعي للبقالات الصغيرة
        </footer>
      </div>
    )
  }

  if (currentUser.role === 'merchant') {
    return (
      <MerchantDashboard
        currentUser={currentUser}
        appData={appData}
        onUpdateAppData={setAppData}
        onLogout={handleLogout}
        onResetDemoData={handleResetDemoData}
      />
    )
  }

  if (currentUser.role === 'supplier') {
    return (
      <SupplierDashboard
        currentUser={currentUser}
        appData={appData}
        onUpdateAppData={setAppData}
        onLogout={handleLogout}
        onResetDemoData={handleResetDemoData}
      />
    )
  }

  if (currentUser.role === 'admin') {
    return (
      <AdminDashboard
        currentUser={currentUser}
        appData={appData}
        onUpdateAppData={setAppData}
        onLogout={handleLogout}
        onResetDemoData={handleResetDemoData}
      />
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] p-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md text-center">
        <h2 className="font-bold text-[#0f2942] mb-2">
          نوع الحساب غير معروف
        </h2>

        <p className="text-sm text-slate-600 mb-4">
          لا يمكن فتح لوحة التحكم لهذا الحساب. تواصل مع إدارة المنصة.
        </p>

        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 rounded-lg bg-[#0f2942] text-white"
        >
          تسجيل الخروج
        </button>
      </div>
    </div>
  )
}

export default App
