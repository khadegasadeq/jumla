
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

  useEffect(() => {
    savePersistedSeedData(appData)
  }, [appData])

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

  if (!currentUser) {
    return (
      <AuthScreen
        onLogin={loginWithEmail}
        onRegister={handleRegister}
        notice={authNotice}
      />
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
