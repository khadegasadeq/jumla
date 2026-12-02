import { supabase } from './supabaseClient.js'

/**
 * إنشاء طلب شراء جماعي جديد وتسجيل مشاركة منشئه الأولى.
 */
export async function createGroupOrder({
  product,
  quantity,
  minimumQuantity,
  deliveryArea,
  deadline,
  paymentMethod,
  notes,
  creatorId,
}) {
  if (!product?.id || !creatorId) {
    throw new Error('بيانات الطلب الجماعي غير مكتملة.')
  }

  const nowIso = new Date().toISOString()
  const orderCode = `JML-${Date.now()}`
  const isMet = quantity >= minimumQuantity

  const { data: insertedOrder, error: orderError } = await supabase
    .from('group_orders')
    .insert({
      code: orderCode,
      title: `شراء جماعي: ${product.name}`,
      product_id: product.id,
      created_by: creatorId,
      delivery_area: deliveryArea,
      minimum_quantity: minimumQuantity,
      target_quantity: Math.max(minimumQuantity + 20, quantity),
      deadline,
      notes: notes || null,
      payment_method: paymentMethod || null,
      delivery_location: `${deliveryArea}، تعز`,
      expected_window: 'خلال 48 ساعة من اختيار المورد',
      agreement_notes: notes || null,
      status: isMet ? 'minimum_met' : 'open',
    })
    .select('id, code, title, status, created_at')
    .single()

  if (orderError) {
    throw new Error(`تعذر حفظ الطلب الجماعي: ${orderError.message}`)
  }

  const { error: memberError } = await supabase
    .from('group_order_members')
    .insert({
      group_order_id: insertedOrder.id,
      merchant_id: creatorId,
      quantity,
      joined_at: nowIso,
    })

  if (memberError) {
    await supabase.from('group_orders').delete().eq('id', insertedOrder.id)
    throw new Error(`تعذر حفظ مشاركتك الأولى في الطلب: ${memberError.message}`)
  }

  return insertedOrder
}

/**
 * الانضمام لطلب جماعي أو تحديث كمية المشاركة عبر RPC آمن.
 */
export async function joinOrUpdateGroupOrder(groupOrderId, quantity) {
  const { error } = await supabase.rpc('join_or_update_group_order', {
    p_group_order_id: groupOrderId,
    p_quantity: Math.round(Number(quantity)),
  })

  if (error) {
    throw new Error(error.message || 'تعذر تسجيل المشاركة في الطلب الجماعي.')
  }
}

/**
 * التراجع عن المشاركة في الطلب الجماعي قبل إرساله للمورد.
 */
export async function withdrawFromGroupOrder(groupOrderId) {
  const { error } = await supabase.rpc('withdraw_from_group_order', {
    p_group_order_id: groupOrderId,
  })

  if (error) {
    throw new Error(error.message || 'تعذر سحب المشاركة من الطلب.')
  }
}

/**
 * التصويت الاستشاري لأحد عروض الموردين.
 */
export async function voteForOffer(groupOrderId, merchantId, offerId) {
  const { error } = await supabase
    .from('offer_votes')
    .upsert(
      {
        group_order_id: groupOrderId,
        merchant_id: merchantId,
        offer_id: offerId,
      },
      { onConflict: 'group_order_id,merchant_id' },
    )

  if (error) {
    throw new Error(error.message || 'تعذر تسجيل صوتك على العرض.')
  }
}

/**
 * الاعتماد النهائي لعرض المورد وإنشاء الطلب التنفيذي وتوزيع النقل ذرياً في قاعدة البيانات.
 */
export async function finalizeGroupOrderOffer(groupOrderId, offerId) {
  const { data, error } = await supabase.rpc('finalize_group_order_offer', {
    p_group_order_id: groupOrderId,
    p_offer_id: offerId,
  })

  if (error) {
    throw new Error(error.message || 'تعذر اعتماد العرض النهائي وإرسال الطلب للمورد.')
  }

  return data
}

/**
 * تحديث اتفاق الدفع والتسليم من قبل صاحب الإعلان قبل الاعتماد النهائي.
 */
export async function updateGroupOrderAgreement(groupOrderId, agreement) {
  const { error } = await supabase
    .from('group_orders')
    .update({
      payment_method: agreement.paymentMethod || '',
      delivery_location: agreement.deliveryLocation || '',
      expected_window: agreement.expectedWindow || '',
      agreement_notes: agreement.notes || '',
    })
    .eq('id', groupOrderId)

  if (error) {
    throw new Error(error.message || 'تعذر تحديث اتفاق الدفع والتسليم.')
  }
}

/**
 * تأكيد استلام التاجر لحصته من البضائع.
 */
export async function confirmGroupOrderDelivery(groupOrderId) {
  const { data, error } = await supabase.rpc('confirm_order_delivery', {
    p_group_order_id: groupOrderId,
  })

  if (error) {
    throw new Error(error.message || 'تعذر تأكيد استلام البضائع.')
  }

  return data
}

/**
 * تمديد مدة الطلب الجماعي.
 */
export async function extendGroupOrderDeadline(groupOrderId, extraDays = 7) {
  const { data, error } = await supabase.rpc('extend_group_order_deadline', {
    p_group_order_id: groupOrderId,
    p_extra_days: Math.round(Number(extraDays)),
  })

  if (error) {
    throw new Error(error.message || 'تعذر تمديد مدة الطلب.')
  }

  return data
}

/**
 * إلغاء الطلب الجماعي قبل إرساله للمورد.
 */
export async function cancelGroupOrder(groupOrderId) {
  const { error } = await supabase.rpc('cancel_group_order', {
    p_group_order_id: groupOrderId,
  })

  if (error) {
    throw new Error(error.message || 'تعذر إلغاء الطلب.')
  }
}
