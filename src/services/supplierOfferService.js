import { supabase } from './supabaseClient.js'

async function getApprovedSupplier(profileId) {
  if (!profileId) {
    throw new Error('معرّف حساب المورد غير صالح.')
  }

  const { data, error } = await supabase
    .from('suppliers')
    .select('id, profile_id, company_name, approval_status, delivery_areas')
    .eq('profile_id', profileId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('لم يتم العثور على سجل المورد.')
  if (data.approval_status !== 'approved') {
    throw new Error('حساب المورد غير معتمد لتقديم العروض.')
  }

  return data
}

/**
 * تقديم أو تعديل عرض المورد على طلب جماعي مفتوح.
 */
export async function submitOrUpdateSupplierOffer({
  groupOrderId,
  profileId,
  unitPrice,
  transportCost,
  minQuantity,
  availableQuantity,
  deliveryAreas,
  deliveryLeadDays,
  notes,
}) {
  const supplier = await getApprovedSupplier(profileId)

  const payload = {
    group_order_id: groupOrderId,
    supplier_id: supplier.id,
    unit_price: Math.round(Number(unitPrice)),
    transport_cost: Math.round(Number(transportCost || 0)),
    min_quantity: Math.round(Number(minQuantity)),
    available_quantity: Math.round(Number(availableQuantity)),
    delivery_areas:
      Array.isArray(deliveryAreas) && deliveryAreas.length > 0
        ? deliveryAreas
        : supplier.delivery_areas || ['كل مناطق تعز'],
    delivery_lead_days: Math.max(0, Math.round(Number(deliveryLeadDays ?? 1))),
    notes: String(notes || '').trim() || null,
  }

  if (
    !groupOrderId ||
    !Number.isFinite(payload.unit_price) ||
    payload.unit_price <= 0 ||
    !Number.isFinite(payload.min_quantity) ||
    payload.min_quantity <= 0 ||
    !Number.isFinite(payload.available_quantity) ||
    payload.available_quantity < 0
  ) {
    throw new Error('تحقق من صحة السعر والكميات في العرض.')
  }

  const { data, error } = await supabase
    .from('supplier_offers')
    .upsert(payload, { onConflict: 'group_order_id,supplier_id' })
    .select(
      'id, group_order_id, supplier_id, unit_price, transport_cost, min_quantity, available_quantity, delivery_areas, delivery_lead_days, notes, created_at',
    )
    .single()

  if (error) {
    throw new Error(error.message || 'تعذر حفظ عرض المورد.')
  }

  return data
}

/**
 * سحب عرض المورد قبل اعتماد العرض النهائي للطلب.
 */
export async function withdrawSupplierOffer(offerId, profileId) {
  if (!offerId) throw new Error('معرّف العرض غير صالح.')

  const supplier = await getApprovedSupplier(profileId)

  const { error } = await supabase
    .from('supplier_offers')
    .delete()
    .eq('id', offerId)
    .eq('supplier_id', supplier.id)

  if (error) {
    throw new Error(error.message || 'تعذر سحب العرض.')
  }
}
