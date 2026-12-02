import { useMemo, useState } from 'react'
import { formatYER } from '../../../domain/calculations'

export default function MerchantProductsPage({
  appData,
  onCreateOrderFromProduct,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedSupplierId, setSelectedSupplierId] = useState('all')
  const [maxPrice, setMaxPrice] = useState('')

  // عرض منتجات الموردين المعتمدين والمنتجات النشطة فقط
  const approvedProducts = useMemo(
    () =>
      (appData.products || []).filter(
        (product) =>
          product.status !== 'suspended' &&
          product.supplierApprovalStatus !== 'suspended' &&
          product.supplierApprovalStatus !== 'rejected' &&
          product.supplierApprovalStatus !== 'pending_review',
      ),
    [appData.products],
  )

  const categories = useMemo(
    () => Array.from(new Set(approvedProducts.map((product) => product.category))),
    [approvedProducts],
  )

  const approvedSuppliers = useMemo(() => {
    const map = new Map()
    approvedProducts.forEach((product) => {
      if (product.supplierId && !map.has(product.supplierId)) {
        map.set(product.supplierId, {
          id: product.supplierId,
          businessName: product.supplierName || 'مورد معتمد',
        })
      }
    })
    return Array.from(map.values())
  }, [approvedProducts])

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const maxPriceNum = maxPrice.trim() ? Number(maxPrice) : null

    return approvedProducts.filter((product) => {
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        (product.description || '').toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query)

      const matchesCategory =
        selectedCategory === 'all' || product.category === selectedCategory

      const matchesSupplier =
        selectedSupplierId === 'all' || product.supplierId === selectedSupplierId

      const matchesPrice =
        maxPriceNum === null ||
        !Number.isFinite(maxPriceNum) ||
        product.targetWholesalePrice <= maxPriceNum

      return matchesQuery && matchesCategory && matchesSupplier && matchesPrice
    })
  }, [approvedProducts, searchQuery, selectedCategory, selectedSupplierId, maxPrice])

  function resetFilters() {
    setSearchQuery('')
    setSelectedCategory('all')
    setSelectedSupplierId('all')
    setMaxPrice('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0f2942]">دليل المنتجات الغذائية</h2>
          <p className="text-sm text-slate-600">
            تُعرض منتجات الموردين المعتمدين من الإدارة فقط ({approvedProducts.length} منتج متاح).
          </p>
        </div>
      </div>

      {/* شريط البحث والتصفية */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="product-search" className="block text-xs font-semibold text-slate-600 mb-1">
              البحث بالاسم
            </label>
            <input
              id="product-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن أرز، سكر، زيت..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>

          <div>
            <label htmlFor="product-category" className="block text-xs font-semibold text-slate-600 mb-1">
              الفئة
            </label>
            <select
              id="product-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            >
              <option value="all">جميع الفئات</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="product-supplier" className="block text-xs font-semibold text-slate-600 mb-1">
              المورد المعتمد
            </label>
            <select
              id="product-supplier"
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            >
              <option value="all">جميع الموردين المعتمدين</option>
              {approvedSuppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.businessName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="product-max-price" className="block text-xs font-semibold text-slate-600 mb-1">
              أقصى سعر جملة (ر.ي)
            </label>
            <input
              id="product-max-price"
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="مثال: 30000"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>
        </div>

        {(searchQuery || selectedCategory !== 'all' || selectedSupplierId !== 'all' || maxPrice) && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500">
              النتائج المطابقة: {filteredProducts.length}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-[#0f2942] hover:underline cursor-pointer"
            >
              مسح الفلاتر
            </button>
          </div>
        )}
      </section>

      {/* شبكة المنتجات */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد منتجات مطابقة لمعايير البحث الحالية.
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((product) => {
            const unitSaving = Math.max(
              0,
              product.referenceRetailPrice - product.targetWholesalePrice,
            )

            return (
              <article
                key={product.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e6eef7] text-[#0f2942]">
                      {product.category}
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      مورد معتمد
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#0f2942]">{product.name}</h3>
                  {product.description && (
                    <p className="text-xs text-slate-600 leading-relaxed">{product.description}</p>
                  )}

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">المورد:</span>
                      <span className="font-semibold text-slate-800">{product.supplierName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">الوحدة:</span>
                      <span className="font-semibold text-slate-800">{product.unit}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">سعر الجملة التقديري:</span>
                      <span className="font-extrabold text-[#0f2942]">
                        {formatYER(product.targetWholesalePrice)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">سعر التجزئة المرجعي:</span>
                      <span className="line-through text-slate-400">
                        {formatYER(product.referenceRetailPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">التوفير لكل وحدة:</span>
                      <span className="font-bold text-emerald-700">{formatYER(unitSaving)}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateOrderFromProduct(product.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-sm font-bold transition cursor-pointer"
                >
                  إنشاء طلب جماعي
                </button>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
