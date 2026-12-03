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

  const orderCode = `JML-${Date.now()}`
  const { data, error } = await supabase.rpc('create_group_order_with_creator', {
    p_code: orderCode,
    p_title: `شراء جماعي: ${product.name}`,
    p_product_id: product.id,
    p_delivery_area: deliveryArea,
    p_minimum_quantity: minimumQuantity,
    p_target_quantity: Math.max(minimumQuantity + 20, quantity),
    p_deadline: deadline,
    p_notes: notes || null,
    p_payment_method: paymentMethod || null,
    p_delivery_location: `${deliveryArea}، تعز`,
    p_expected_window: 'خلال 48 ساعة من اختيار المورد',
    p_agreement_notes: notes || null,
    p_quantity: quantity,
  })

  if (error) {
    throw new Error(`تعذر إنشاء الطلب الجماعي: ${error.message}`)
  }

  return data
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
