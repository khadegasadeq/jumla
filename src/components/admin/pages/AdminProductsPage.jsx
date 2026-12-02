import { useMemo, useState } from 'react'
import { formatYER } from '../../../domain/calculations'

export default function AdminProductsPage({ appData, onToggleProductStatus }) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [busyProductId, setBusyProductId] = useState('')
  const [actionError, setActionError] = useState('')
  const [feedback, setFeedback] = useState('')

  const supplierMap = useMemo(() => {
    const map = new Map()
    ;(appData.users || []).forEach((u) => map.set(u.id, u))
    return map
  }, [appData.users])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (appData.products || []).filter((product) => {
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        (product.supplierName || '').toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q)
      const status = product.status === 'suspended' ? 'suspended' : 'active'
      const matchesStatus = statusFilter === 'all' || status === statusFilter
      return matchesQuery && matchesStatus
    })
  }, [appData.products, search, statusFilter])

  async function handleToggle(product, nextStatus) {
    setActionError('')
    setFeedback('')
    setBusyProductId(product.id)
    try {
      await onToggleProductStatus(product.id, nextStatus)
      setFeedback(
        nextStatus === 'suspended'
          ? `تم إيقاف المنتج «${product.name}».`
          : `تمت إعادة تفعيل المنتج «${product.name}».`,
      )
    } catch (err) {
      setActionError(err?.message || 'تعذر تحديث حالة المنتج.')
    } finally {
      setBusyProductId('')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">إدارة المنتجات</h2>
        <p className="text-sm text-slate-600">
          مراجعة المنتجات المنشورة وإيقاف المنتجات المخالفة أو إعادة تفعيلها فوراً.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#f2f6fb] border border-[#c8daee] text-[#0f2942] text-sm font-semibold">
          {feedback}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold"
        >
          {actionError}
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم المنتج أو المورد أو الفئة..."
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">جميع المنتجات</option>
          <option value="active">نشطة</option>
          <option value="suspended">موقوفة</option>
        </select>
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-bold">المنتج</th>
                <th className="py-3 px-4 font-bold">المورد وحالة اعتماده</th>
                <th className="py-3 px-4 font-bold">السعر / المتاح</th>
                <th className="py-3 px-4 font-bold">حالة المنتج</th>
                <th className="py-3 px-4 font-bold">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((product) => {
                const supplier = supplierMap.get(product.supplierId)
                const isSuspended = product.status === 'suspended'
                const isBusy = busyProductId === product.id

                return (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#0f2942]">{product.name}</div>
                      <div className="text-slate-500">
                        {product.category} • {product.unit}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{product.supplierName}</div>
                      <div className="text-[11px] text-slate-500">
                        اعتماد المورد:{' '}
                        {(supplier?.accountStatus || product.supplierApprovalStatus) === 'approved'
                          ? 'معتمد'
                          : 'غير معتمد'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#0f2942]">
                        {formatYER(product.targetWholesalePrice)}
                      </div>
                      <div className="text-slate-500">المتاح: {product.availableQuantity}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          isSuspended
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {isSuspended ? 'موقوف للمخالفة' : 'نشط'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleToggle(product, isSuspended ? 'active' : 'suspended')
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60 ${
                          isSuspended
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-red-50 hover:bg-red-100 text-red-700 border border-red-200'
                        }`}
                      >
                        {isBusy
                          ? 'جارٍ الحفظ...'
                          : isSuspended
                            ? 'إعادة التفعيل'
                            : 'إيقاف المخالفة'}
                      </button>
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
