import { useMemo, useState } from 'react'
import {
  fetchAdminUsers,
  updateSupplierReviewStatus,
} from '../../services/adminService'
import AppShell from '../layout/AppShell'
import AdminHomePage from './pages/AdminHomePage'
import AdminOrdersPage from './pages/AdminOrdersPage'
import AdminProductsPage from './pages/AdminProductsPage'
import AdminReportsPage from './pages/AdminReportsPage'
import AdminSettingsPage from './pages/AdminSettingsPage'
import AdminSupplierReviewPage from './pages/AdminSupplierReviewPage'
import AdminUsersPage from './pages/AdminUsersPage'

export default function AdminDashboard({
  currentUser,
  appData,
  onUpdateAppData,
  onLogout,
  onResetDemoData,
}) {
  const [activePage, setActivePage] = useState('home')

  const pendingSuppliersCount = useMemo(
    () =>
      (appData.users || []).filter(
        (u) => u.role === 'supplier' && u.accountStatus === 'pending_review',
      ).length,
    [appData.users],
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

  function handleToggleUserStatus(userId, nextStatus) {
    onUpdateAppData((prev) => ({
      ...prev,
      users: (prev.users || []).map((user) =>
        user.id === userId ? { ...user, accountStatus: nextStatus } : user,
      ),
    }))
  }

  async function handleApproveSupplier(supplierId) {
    const existingTarget = (appData.users || []).find((u) => u.id === supplierId)

    await updateSupplierReviewStatus({
      supplierProfileId: supplierId,
      approvalStatus: 'approved',
      rejectionReason: null,
      reviewedBy: currentUser.id,
    })

    const refreshedUsers = await fetchAdminUsers()
    const nowIso = new Date().toISOString()

    onUpdateAppData((prev) => {
      const target =
        refreshedUsers.find((u) => u.id === supplierId) || existingTarget
      const approvalTitle = 'تم اعتماد حساب المورد الخاص بك'
      const alreadyNotified = (prev.notifications || []).some(
        (n) =>
          n.userId === supplierId &&
          n.title === approvalTitle &&
          !n.read,
      )

      const nextNotifications =
        existingTarget?.accountStatus !== 'approved' && !alreadyNotified
          ? [
              {
                id: `notif-${Date.now()}`,
                targetRole: 'supplier',
                userId: supplierId,
                title: approvalTitle,
                description: `مرحباً ${target?.businessName || ''}، اعتمدت الإدارة حسابكم ويمكنكم الآن إضافة المنتجات للتجار.`,
                type: 'success',
                relatedOrderId: null,
                read: false,
                createdAt: nowIso,
              },
              ...(prev.notifications || []),
            ]
          : prev.notifications || []

      return {
        ...prev,
        users: refreshedUsers,
        notifications: nextNotifications,
      }
    })
  }

  async function handleRejectSupplier(supplierId, reason) {
    await updateSupplierReviewStatus({
      supplierProfileId: supplierId,
      approvalStatus: 'rejected',
      rejectionReason: reason,
      reviewedBy: currentUser.id,
    })

    const refreshedUsers = await fetchAdminUsers()

    onUpdateAppData((prev) => ({
      ...prev,
      users: refreshedUsers,
    }))
  }

  function handleToggleProductStatus(productId, nextStatus) {
    onUpdateAppData((prev) => ({
      ...prev,
      products: (prev.products || []).map((product) =>
        product.id === productId ? { ...product, status: nextStatus } : product,
      ),
    }))
  }

  function handleSaveSettings(nextSettings) {
    onUpdateAppData((prev) => ({
      ...prev,
      city: nextSettings.city || prev.city,
      settings: nextSettings,
    }))
  }

  function renderPage() {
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
        return <AdminSettingsPage appData={appData} onSaveSettings={handleSaveSettings} />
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
      onResetDemoData={onResetDemoData}
    >
      {renderPage()}
    </AppShell>
  )
}
