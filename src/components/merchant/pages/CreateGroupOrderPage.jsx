import { useMemo, useState } from 'react'
import { TAIZ_AREAS } from '../../../data/seedData'
import { formatYER } from '../../../domain/calculations'
import { getApprovedSupplierIds } from '../merchantHelpers'

function addDaysToDate(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function CreateGroupOrderPage({
  currentUser,
  appData,
  initialProductId,
  onPublishOrder,
  onCancel,
}) {
  const approvedSupplierIds = useMemo(
    () => getApprovedSupplierIds(appData.users),
    [appData.users],
  )

  const approvedProducts = useMemo(
    () =>
      (appData.products || []).filter(
        (product) =>
          approvedSupplierIds.has(product.supplierId) && product.status !== 'suspended',
      ),
    [appData.products, approvedSupplierIds],
  )

  const defaultProduct =
    approvedProducts.find((p) => p.id === initialProductId) || approvedProducts[0] || null

  const [productId, setProductId] = useState(defaultProduct?.id || '')
  const [quantity, setQuantity] = useState(10)
  const [minimumQuantity, setMinimumQuantity] = useState(defaultProduct?.minGroupQuantity || 30)
  const [deliveryArea, setDeliveryArea] = useState(currentUser.area || TAIZ_AREAS[0])
  const [durationDays, setDurationDays] = useState(7)
  const [paymentMethod, setPaymentMethod] = useState('الدفع عند الاستلام (نقداً أو إيداع الكريمي)')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  const selectedProduct = approvedProducts.find((p) => p.id === productId) || null

  function handleProductChange(nextProductId) {
    setProductId(nextProductId)
    const found = approvedProducts.find((p) => p.id === nextProductId)
    if (found?.minGroupQuantity) {
      setMinimumQuantity(found.minGroupQuantity)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!selectedProduct) {
      setError('يرجى اختيار منتج من قائمة الموردين المعتمدين.')
      return
    }

    const numQty = Number(quantity)
    const numMin = Number(minimumQuantity)
    const numDays = Number(durationDays)

    if (!Number.isFinite(numQty) || numQty <= 0) {
      setError('يرجى إدخال كمية مشاركة صالحة أكبر من صفر.')
      return
    }

    if (!Number.isFinite(numMin) || numMin < numQty) {
      setError('يجب أن يكون الحد الأدنى للطلب الجماعي أكبر من أو يساوي كميتك المبدئية.')
      return
    }

    if (!Number.isFinite(numDays) || numDays < 1 || numDays > 60) {
      setError('يرجى تحديد مدة صالحة بين 1 و60 يوماً.')
      return
    }

    onPublishOrder({
      product: selectedProduct,
      quantity: Math.round(numQty),
      minimumQuantity: Math.round(numMin),
      deliveryArea,
      deadline: addDaysToDate(Math.round(numDays)),
      paymentMethod,
      notes: notes.trim(),
    })
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">إنشاء طلب شراء جماعي جديد</h2>
        <p className="text-sm text-slate-600">
          أنشئ إعلان شراء جماعي لتجار تعز ليتم تجميع الكميات والوصول إلى سعر الجملة.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5"
      >
        {error && (
          <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="create-product" className="block text-sm font-semibold text-slate-700 mb-1.5">
            المنتج الغذائي (من موردين معتمدين)
          </label>
          <select
            id="create-product"
            value={productId}
            onChange={(e) => handleProductChange(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
          >
            {approvedProducts.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name} — {product.unit} ({formatYER(product.targetWholesalePrice)})
              </option>
            ))}
          </select>
          {selectedProduct && (
            <p className="text-xs text-slate-500 mt-1.5">
              المورد المرجعي: {selectedProduct.supplierName} • السعر المستهدف للوحدة:{' '}
              {formatYER(selectedProduct.targetWholesalePrice)}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="create-qty" className="block text-sm font-semibold text-slate-700 mb-1.5">
              كميتك المبدئية ({selectedProduct?.unit || 'وحدة'})
            </label>
            <input
              id="create-qty"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>

          <div>
            <label htmlFor="create-min" className="block text-sm font-semibold text-slate-700 mb-1.5">
              الحد الأدنى لاكتمال الطلب
            </label>
            <input
              id="create-min"
              type="number"
              min="1"
              value={minimumQuantity}
              onChange={(e) => setMinimumQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="create-area" className="block text-sm font-semibold text-slate-700 mb-1.5">
              الموقع ونقطة التسليم في تعز
            </label>
            <select
              id="create-area"
              value={deliveryArea}
              onChange={(e) => setDeliveryArea(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            >
              {TAIZ_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="create-duration" className="block text-sm font-semibold text-slate-700 mb-1.5">
              مدة التجميع (بالأيام)
            </label>
            <select
              id="create-duration"
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
            >
              <option value={3}>3 أيام</option>
              <option value={5}>5 أيام</option>
              <option value={7}>7 أيام (أسبوع)</option>
              <option value={10}>10 أيام</option>
              <option value={14}>14 يوماً (أسبوعان)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="create-payment" className="block text-sm font-semibold text-slate-700 mb-1.5">
            اتفاق الدفع المقترح
          </label>
          <input
            id="create-payment"
            type="text"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
          />
        </div>

        <div>
          <label htmlFor="create-notes" className="block text-sm font-semibold text-slate-700 mb-1.5">
            ملاحظات للتجار والموردين
          </label>
          <textarea
            id="create-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: تفاصيل مواصفات البضاعة أو وقت التفريغ المناسب في المنطقة..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] text-white text-sm font-bold transition cursor-pointer"
          >
            نشر الطلب الجماعي فوراً
          </button>
        </div>
      </form>
    </div>
  )
}
