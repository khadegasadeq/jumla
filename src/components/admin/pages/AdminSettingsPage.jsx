import { useState } from 'react'
import { TAIZ_AREAS } from '../../../config/constants'

export default function AdminSettingsPage({ appData, onSaveSettings }) {
  const initialSettings = appData.settings || {}
  const [city, setCity] = useState(initialSettings.city || 'تعز')
  const [commissionRate, setCommissionRate] = useState(
    String(initialSettings.commissionRate ?? 2.5),
  )
  const [minOrderDurationDays, setMinOrderDurationDays] = useState(
    String(initialSettings.minOrderDurationDays ?? 3),
  )
  const [maxOrderDurationDays, setMaxOrderDurationDays] = useState(
    String(initialSettings.maxOrderDurationDays ?? 30),
  )
  const [supportPhone, setSupportPhone] = useState(initialSettings.supportPhone || '')
  const [platformNotice, setPlatformNotice] = useState(
    initialSettings.platformNotice || '',
  )
  const [savedNotice, setSavedNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSavedNotice('')

    const rate = Number(commissionRate)
    const minDays = Number(minOrderDurationDays)
    const maxDays = Number(maxOrderDurationDays)

    if (!Number.isFinite(rate) || rate < 0 || rate > 25) {
      setError('يرجى إدخال نسبة عمولة صالحة بين 0% و25%.')
      return
    }
    if (!Number.isFinite(minDays) || minDays < 1 || !Number.isFinite(maxDays) || maxDays < minDays) {
      setError('يرجى التحقق من نطاق مدة الطلبات الجماعية بالأيام.')
      return
    }

    setSaving(true)
    try {
      await onSaveSettings({
        ...initialSettings,
        city: city.trim() || 'تعز',
        commissionRate: Math.round(rate * 100) / 100,
        minOrderDurationDays: Math.round(minDays),
        maxOrderDurationDays: Math.round(maxDays),
        supportPhone: supportPhone.trim(),
        platformNotice: platformNotice.trim(),
      })

      setSavedNotice('تم حفظ إعدادات المنصة والعمولة بنجاح في قاعدة البيانات.')
    } catch (err) {
      setError(err?.message || 'تعذر حفظ إعدادات المنصة.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">إعدادات المنصة والمدينة</h2>
        <p className="text-sm text-slate-600">
          تحديد نسبة عمولة المنصة التقديرية على الطلبات المكتملة وإعدادات التشغيل في مدينة تعز.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
      >
        {error && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        {savedNotice && (
          <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {savedNotice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-commission" className="block text-xs font-bold text-slate-700 mb-1.5">
              نسبة عمولة المنصة التقديرية (%)
            </label>
            <input
              id="set-commission"
              type="number"
              step="0.1"
              min="0"
              max="25"
              value={commissionRate}
              onChange={(e) => setCommissionRate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              تُطبق تلقائياً في تقارير العمولة للطلبات المكتملة فقط.
            </p>
          </div>

          <div>
            <label htmlFor="set-city" className="block text-xs font-bold text-slate-700 mb-1.5">
              المدينة النشطة
            </label>
            <input
              id="set-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              النطاقات المغطاة: {TAIZ_AREAS.join('، ')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              أدنى مدة للطلب (أيام)
            </label>
            <input
              type="number"
              min="1"
              value={minOrderDurationDays}
              onChange={(e) => setMinOrderDurationDays(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              أقصى مدة للطلب (أيام)
            </label>
            <input
              type="number"
              min="1"
              value={maxOrderDurationDays}
              onChange={(e) => setMaxOrderDurationDays(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              هاتف دعم الإدارة
            </label>
            <input
              type="tel"
              dir="ltr"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-right"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            تنبيه عام للمنصة
          </label>
          <textarea
            rows={2}
            value={platformNotice}
            onChange={(e) => setPlatformNotice(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
          >
            {saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
          </button>
        </div>
      </form>
    </div>
  )
}
