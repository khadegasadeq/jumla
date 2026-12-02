import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_PLATFORM_SETTINGS } from '../../config/constants'
import {
  fetchAdminProducts,
  fetchAdminUsers,
  savePlatformSettings,
  toggleProductStatus,
  toggleUserAccountStatus,
  updateSupplierReviewStatus,
} from '../../services/adminService'
import {
  fetchGroupOrdersBundle,
  fetchOrderMessages,
  fetchPlatformSettings,
} from '../../services/marketplaceService'
import { subscribeToRealtimeTables } from '../../services/realtimeService'
import AppShell from '../layout/AppShell'
import AdminHomePage from './pages/AdminHomePage'
import AdminOrdersPage from './pages/AdminOrdersPage'
import AdminProductsPage from './pages/AdminProductsPage'
import AdminReportsPage from './pages/AdminReportsPage'
import AdminSettingsPage from './pages/AdminSettingsPage'
import AdminSupplierReviewPage from './pages/AdminSupplierReviewPage'
import AdminUsersPage from './pages/AdminUsersPage'

export default function AdminDashboard({ currentUser, onLogout }) {
  const [activePage, setActivePage] = useState('home')
  const [users, setUsers] = useState([])
  const [products, setProducts] = useState([])
  const [groupOrders, setGroupOrders] = useState([])
  const [supplierOffers, setSupplierOffers] = useState([])
  const [messages, setMessages] = useState([])
  const [settings, setSettings] = useState(DEFAULT_PLATFORM_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const fetchAllAdminState = useCallback(async () => {
    const [
      nextUsers,
      nextProducts,
      bundle,
      nextSettings,
    ] = await Promise.all([
      fetchAdminUsers(),
      fetchAdminProducts(),
      fetchGroupOrdersBundle(currentUser),
      fetchPlatformSettings(),
    ])

    const allOrderIds = bundle.groupOrders.map((o) => o.id)
    const nextMessages = allOrderIds.length
      ? await fetchOrderMessages(allOrderIds, currentUser)
      : []

    return {
      nextUsers,
      nextProducts,
      groupOrders: bundle.groupOrders,
      supplierOffers: bundle.supplierOffers,
      nextSettings,
      nextMessages,
    }
  }, [currentUser])

  const applyAdminState = useCallback((result) => {
    setUsers(result.nextUsers)
    setProducts(result.nextProducts)
    setGroupOrders(result.groupOrders)
    setSupplierOffers(result.supplierOffers)
    setSettings(result.nextSettings)
    setMessages(result.nextMessages)
    setLoadError('')
  }, [])

  const loadAdminData = useCallback(
    async ({ silent = false } = {}) => {
      if (!currentUser.id) return
      if (!silent) setLoading(true)

      try {
        const result = await fetchAllAdminState()
        applyAdminState(result)
      } catch (error) {
        console.error('Admin data loading error:', error)
        setLoadError(
          error?.message || 'تعذر تحميل بيانات لوحة الإدارة من Supabase.',
        )
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [currentUser.id, fetchAllAdminState, applyAdminState],
  )

  useEffect(() => {
    let active = true
    if (!currentUser?.id) return undefined

    fetchAllAdminState()
      .then((result) => {
        if (!active) return
        applyAdminState(result)
      })
      .catch((error) => {
        if (!active) return
        console.error('Admin data loading error:', error)
        setLoadError(
          error?.message || 'تعذر تحميل بيانات لوحة الإدارة من Supabase.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [currentUser?.id, fetchAllAdminState, applyAdminState])

  useEffect(() => {
    if (!currentUser?.id) return undefined

    return subscribeToRealtimeTables({
      channelName: `admin-live-${currentUser.id}`,
      tables: [
        'profiles',
        'suppliers',
        'products',
        'group_orders',
        'group_order_members',
        'supplier_offers',
        'orders',
        'messages',
        'settings',
      ],
      onChange: () => {
        void loadAdminData({ silent: true })
      },
    })
  }, [currentUser?.id, loadAdminData])

  const appData = useMemo(
    () => ({
      city: settings.city,
      currency: settings.currency,
      currencyLabel: settings.currencyLabel,
      settings,
      users,
      products,
      groupOrders,
      supplierOffers,
      messages,
    }),
    [settings, users, products, groupOrders, supplierOffers, messages],
  )

  const pendingSuppliersCount = useMemo(
    () =>
      users.filter(
        (u) => u.role === 'supplier' && u.accountStatus === 'pending_review',
      ).length,
    [users],
  )

  const navItems = [
    { id: 'home', label: 'الرئيسية', shortLabel: 'الرئيسية', icon: '🏠' },
    { id: 'users', label: 'إدارة المستخدمين', shortLabel: 'المستخدمون', icon: '👥' },
    {
      id: 'supplier-review',
      label: 'مراجعة الموردين',
      shortLabel: 'الموردون',
      icon: '✅',
      badge: pendingSuppliersCount,
    },
    { id: 'products', label: 'إدارة المنتجات', shortLabel: 'المنتجات', icon: '📦' },
    { id: 'orders', label: 'إدارة الطلبات', shortLabel: 'الطلبات', icon: '🛒' },
    { id: 'reports', label: 'التقارير والإحصائيات', shortLabel: 'التقارير', icon: '📊' },
    { id: 'settings', label: 'الإعدادات', shortLabel: 'الإعدادات', icon: '⚙️' },
  ]

  async function handleToggleUserStatus(userId, nextStatus) {
    await toggleUserAccountStatus({ userId, nextStatus })
    await loadAdminData({ silent: true })
  }

  async function handleApproveSupplier(supplierId) {
    await updateSupplierReviewStatus({
      supplierProfileId: supplierId,
      approvalStatus: 'approved',
      rejectionReason: null,
      reviewedBy: currentUser.id,
    })

    await loadAdminData({ silent: true })
  }

  async function handleRejectSupplier(supplierId, reason) {
    await updateSupplierReviewStatus({
      supplierProfileId: supplierId,
      approvalStatus: 'rejected',
      rejectionReason: reason,
      reviewedBy: currentUser.id,
    })

    await loadAdminData({ silent: true })
  }

  async function handleToggleProductStatus(productId, nextStatus) {
    await toggleProductStatus(productId, nextStatus)
    await loadAdminData({ silent: true })
  }

  async function handleSaveSettings(nextSettings) {
    await savePlatformSettings(nextSettings)
    await loadAdminData({ silent: true })
  }

  function renderPage() {
    if (loading) {
      return (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <div className="w-9 h-9 border-4 border-[#d8e4f1] border-t-[#0f2942] rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-600">جارٍ تحميل بيانات الإدارة...</p>
        </div>
      )
    }

    switch (activePage) {
      case 'home':
        return (
          <AdminHomePage
            currentUser={currentUser}
            appData={appData}
            onNavigate={setActivePage}
          />
        )
      case 'users':
        return (
          <AdminUsersPage
            currentUser={currentUser}
            appData={appData}
            onToggleUserStatus={handleToggleUserStatus}
          />
        )
      case 'supplier-review':
        return (
          <AdminSupplierReviewPage
            appData={appData}
            onApproveSupplier={handleApproveSupplier}
            onRejectSupplier={handleRejectSupplier}
          />
        )
      case 'products':
        return (
          <AdminProductsPage
            appData={appData}
            onToggleProductStatus={handleToggleProductStatus}
          />
        )
      case 'orders':
        return <AdminOrdersPage appData={appData} />
      case 'reports':
        return <AdminReportsPage appData={appData} />
      case 'settings':
        return (
          <AdminSettingsPage
            key={`${settings.city}-${settings.commissionRate}-${settings.minOrderDurationDays}-${settings.maxOrderDurationDays}`}
            appData={appData}
            onSaveSettings={handleSaveSettings}
          />
        )
      default:
        return null
    }
  }

  return (
    <AppShell
      currentUser={currentUser}
      roleLabel="إدارة"
      navItems={navItems}
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={onLogout}
    >
      {loadError && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between gap-3"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="px-3 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {renderPage()}
    </AppShell>
  )
}
