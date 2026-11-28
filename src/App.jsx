import { useEffect, useState } from 'react'
import AdminDashboard from './components/admin/AdminDashboard'
import AuthScreen from './components/auth/AuthScreen'
import MerchantDashboard from './components/merchant/MerchantDashboard'
import SupplierDashboard from './components/supplier/SupplierDashboard'
import {
  AUTH_STORAGE_KEY,
  loadPersistedSeedData,
  resetSeedData,
  savePersistedSeedData,
} from './data/seedData'

function getInitialUserId(users) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null
  }
  try {
    const savedId = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!savedId) return null
    const found = users.find((u) => u.id === savedId)
    if (!found || found.accountStatus === 'suspended') return null
    return found.id
  } catch {
    return null
  }
}

function App() {
  const [appData, setAppData] = useState(() => loadPersistedSeedData())
  const [currentUserId, setCurrentUserId] = useState(() =>
    getInitialUserId(appData.users),
  )

  useEffect(() => {
    savePersistedSeedData(appData)
  }, [appData])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
      return
    }
    try {
      if (currentUserId) {
        window.localStorage.setItem(AUTH_STORAGE_KEY, currentUserId)
      } else {
        window.localStorage.removeItem(AUTH_STORAGE_KEY)
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }
  }, [currentUserId])

  const currentUser =
    appData.users.find((user) => user.id === currentUserId) || null

  function handleLogin(user) {
    setCurrentUserId(user.id)
  }

  function handleRegister(newUser) {
    const nowIso = new Date().toISOString()
    setAppData((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      ...(newUser.role === 'supplier'
        ? {
            notifications: [
              {
                id: `notif-reg-${Date.now()}`,
                targetRole: 'admin',
                userId: null,
                title: `طلب تسجيل مورد جديد: ${newUser.businessName}`,
                description: `تقدّم ${newUser.name} بطلب تسجيل كمورد في ${newUser.area} وهو بانتظار المراجعة.`,
                type: 'warning',
                relatedOrderId: null,
                read: false,
                createdAt: nowIso,
              },
              ...(prev.notifications || []),
            ],
          }
        : {}),
    }))
  }

  function handleLogout() {
    setCurrentUserId(null)
  }

  function handleResetDemoData() {
    const freshData = resetSeedData()
    setAppData(freshData)
    setCurrentUserId(null)
  }

  if (!currentUser) {
    return (
      <AuthScreen
        users={appData.users}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onResetDemoData={handleResetDemoData}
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

export default App
