import { useMemo, useState } from 'react'
import { formatDateArabic } from '../../merchant/merchantHelpers'

export default function SupplierMessagesPage({
  currentUser,
  appData,
  initialOrderId,
  onSendMessage,
}) {
  const supplierOrders = useMemo(() => {
    const myOfferedOrderIds = new Set(
      (appData.supplierOffers || [])
        .filter((offer) => offer.supplierId === currentUser.id)
        .map((offer) => offer.orderId),
    )

    return (appData.groupOrders || []).filter((order) => myOfferedOrderIds.has(order.id))
  }, [appData.groupOrders, appData.supplierOffers, currentUser.id])

  const [selectedOrderId, setSelectedOrderId] = useState(
    initialOrderId || supplierOrders[0]?.id || '',
  )
  const [messageText, setMessageText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const activeOrder =
    supplierOrders.find((order) => order.id === selectedOrderId) || supplierOrders[0] || null

  const orderMessages = useMemo(() => {
    if (!activeOrder) return []
    return (appData.messages || []).filter((msg) => msg.orderId === activeOrder.id)
  }, [appData.messages, activeOrder])

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = messageText.trim()
    if (!trimmed || !activeOrder || sending) return
    setSendError('')
    setSending(true)
    try {
      await onSendMessage({ orderId: activeOrder.id, body: trimmed })
      setMessageText('')
    } catch (err) {
      setSendError(err?.message || 'تعذر إرسال الرسالة.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2942]">محادثات طلبات المورد</h2>
        <p className="text-sm text-slate-600">
          محادثات مرتبطة فقط بالطلبات التي قدّمت فيها عروضاً أو أُرسلت إليك.
        </p>
      </div>

      {supplierOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          لا توجد طلبات مرتبطة بك للمراسلة حالياً.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2 max-h-[520px] overflow-y-auto">
            {supplierOrders.map((order) => {
              const count = (appData.messages || []).filter((m) => m.orderId === order.id).length
              const isSelected = activeOrder?.id === order.id
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`w-full text-right p-3 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#0f2942] text-white border-[#0f2942]'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-[#f2f6fb]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] opacity-80">{order.code}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        isSelected ? 'bg-white text-[#0f2942]' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {count} رسائل
                    </span>
                  </div>
                  <div className="font-bold text-xs mt-1">{order.title}</div>
                </button>
              )
            })}
          </aside>

          <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col min-h-[440px]">
            {activeOrder && (
              <>
                <div className="p-4 border-b border-slate-200">
                  <div className="text-xs text-slate-500">
                    {activeOrder.code} • {activeOrder.deliveryArea}
                  </div>
                  <h3 className="text-sm font-bold text-[#0f2942]">{activeOrder.title}</h3>
                </div>

                <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[340px] bg-slate-50/50">
                  {orderMessages.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 py-10">
                      لا توجد رسائل على هذا الطلب بعد.
                    </div>
                  ) : (
                    orderMessages.map((msg) => {
                      const isMine = msg.senderId === currentUser.id
                      return (
                        <div
                          key={msg.id}
                          className={`max-w-[85%] rounded-2xl p-3.5 text-xs shadow-sm ${
                            isMine
                              ? 'mr-auto bg-[#0f2942] text-white'
                              : 'ml-auto bg-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-1 opacity-80">
                            <span className="font-bold">{msg.senderName}</span>
                            <span className="text-[10px]">{formatDateArabic(msg.createdAt)}</span>
                          </div>
                          <p className="leading-relaxed">{msg.body}</p>
                        </div>
                      )
                    })
                  )}
                </div>

                {sendError && (
                  <div
                    role="alert"
                    className="mx-3.5 mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs"
                  >
                    {sendError}
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  className="p-3.5 border-t border-slate-200 flex items-center gap-2.5"
                >
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={`رد على الطلب ${activeOrder.code}...`}
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2942]/20 focus:border-[#0f2942]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#0f2942] hover:bg-[#163758] disabled:opacity-60 text-white text-sm font-bold cursor-pointer shrink-0"
                  >
                    {sending ? 'جارٍ الإرسال...' : 'إرسال'}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
