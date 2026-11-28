import { useMemo, useState } from 'react'

const STATUS_BADGES = {
  approved: { label: 'مفعل', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  active: { label: 'مفعل', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending_review: { label: 'قيد المراجعة', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  suspended: { label: 'موقوف', tone: 'bg-red-50 text-red-700 border-red-200' },
  rejected: { label: 'مرفوض', tone: 'bg-slate-100 text-slate-600 border-slate-300' },
}

const ROLE_LABELS = {
  merchant: 'تاجر',
  supplier: 'مورد',
  admin: 'إدارة',
}

export default function AdminUsersPage({ currentUser, appData, onToggleUserStatus }) {
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (appData.users || []).filter((user) => {
      const matchQuery =
        !q ||
        user.name.toLowerCase().includes(q) ||
        user.businessName.toLowerCase().includes(q) ||
        user.phone.includes(q) ||
        (user.area || '').toLowerCase().includes(q)
      const matchRole = roleFilter === 'all' || user.role === roleFilter
      const effectiveStatus = user.accountStatus || 'approved'
      const matchStatus =
        statusFilter === 'all' ||
        effectiveStatus === statusFilter ||
        (statusFilter === 'approved' && effectiveStatus === 'active')
      return matchQuery && matchRole && matchStatus
    })
  }, [appData.users, search, roleFilter, statusFilter])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">إدارة المستخدمين</h2>
        <p className="text-sm text-slate-600">
          عرض جميع حسابات التجار والموردين والإدارة مع التصفية وتفعيل الحسابات أو إيقافها.
        </p>
      </div>

      {/* البحث والتصفية */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث بالاسم، النشاط، الجوال، المنطقة..."
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20"
        />

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">جميع الأدوار</option>
          <option value="merchant">التجار</option>
          <option value="supplier">الموردون</option>
          <option value="admin">الإدارة</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">جميع الحالات</option>
          <option value="approved">مفعل</option>
          <option value="pending_review">قيد المراجعة</option>
          <option value="suspended">موقوف</option>
          <option value="rejected">مرفوض</option>
        </select>
      </section>

      {/* جدول المستخدمين */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-bold">النشاط التجاري / الاسم</th>
                <th className="py-3 px-4 font-bold">الدور</th>
                <th className="py-3 px-4 font-bold">رقم الجوال</th>
                <th className="py-3 px-4 font-bold">المنطقة</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
                <th className="py-3 px-4 font-bold">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((user) => {
                const status = user.accountStatus || 'approved'
                const badge = STATUS_BADGES[status] || STATUS_BADGES.approved
                const isSelf = user.id === currentUser.id
                const isSuspended = status === 'suspended'

                return (
                  <tr key={user.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#0f2942]">{user.businessName}</div>
                      <div className="text-slate-500">{user.name}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      {ROLE_LABELS[user.role] || user.roleLabel}
                    </td>
                    <td className="py-3 px-4" dir="ltr">
                      {user.phone}
                    </td>
                    <td className="py-3 px-4">{user.area}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.tone}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {isSelf ? (
                        <span className="text-slate-400">الحساب الحالي</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleUserStatus(user.id, isSuspended ? 'approved' : 'suspended')
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            isSuspended
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                          }`}
                        >
                          {isSuspended ? 'تفعيل الحساب' : 'إيقاف الحساب'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
