import { DEFAULT_PLATFORM_SETTINGS } from '../config/constants.js'
import { supabase } from './supabaseClient.js'

const STATUS_LABELS = {
  open: 'مفتوح للتجميع',
  minimum_met: 'مكتمل الحد الأدنى',
  sent_to_supplier: 'أُرسل للمورد',
  in_progress: 'قيد التنفيذ',
  shipped: 'تم الشحن / التوصيل',
  delivered: 'تم الاستلام بالكامل',
  cancelled: 'ملغي',
}

export async function fetchPlatformSettings() {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select(
        'id, city, currency, currency_label, commission_rate, min_order_duration_days, max_order_duration_days, support_phone, platform_notice',
      )
      .eq('id', 1)
      .maybeSingle()

    if (error || !data) {
      return { ...DEFAULT_PLATFORM_SETTINGS }
    }

    return {
      city: data.city || DEFAULT_PLATFORM_SETTINGS.city,
      currency: data.currency || DEFAULT_PLATFORM_SETTINGS.currency,
      currencyLabel: data.currency_label || DEFAULT_PLATFORM_SETTINGS.currencyLabel,
      commissionRate: Number(data.commission_rate ?? DEFAULT_PLATFORM_SETTINGS.commissionRate),
      minOrderDurationDays: Number(
        data.min_order_duration_days ?? DEFAULT_PLATFORM_SETTINGS.minOrderDurationDays,
      ),
      maxOrderDurationDays: Number(
        data.max_order_duration_days ?? DEFAULT_PLATFORM_SETTINGS.maxOrderDurationDays,
      ),
      supportPhone: data.support_phone || '',
      platformNotice: data.platform_notice || '',
    }
  } catch {
    return { ...DEFAULT_PLATFORM_SETTINGS }
  }
}

/**
 * جلب أسماء العرض والنشاط التجاري بشكل يحفظ الخصوصية عبر RPC آمن.
 * إذا لم تكن الدالة مفعّلة بعد في قاعدة البيانات، يرجع خريطة احتياطية دون كسر الواجهة.
 */
export async function fetchActorDirectory(userIds = [], currentUser = null) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))]
  const directory = new Map()

  if (currentUser?.id) {
    directory.set(currentUser.id, {
      id: currentUser.id,
      displayName: currentUser.name,
      businessName: currentUser.businessName || currentUser.name,
      role: currentUser.role,
      area: currentUser.area || '',
    })
  }

  if (uniqueIds.length === 0) return directory

  try {
    const { data, error } = await supabase.rpc('get_actor_directory', {
      p_user_ids: uniqueIds,
    })

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        directory.set(row.id, {
          id: row.id,
          displayName: row.display_name || '',
          businessName: row.business_name || row.display_name || 'مستخدم مسجل',
          role: row.role || '',
          area: row.area || '',
        })
      }
    }
  } catch {
    // تجاهل في حال عدم تطبيق الهجرة 002 بعد
  }

  return directory
}

/**
 * جلب الطلبات الجماعية مع الأعضاء والعروض والتصويتات وحالات التنفيذ من Supabase.
 */
export async function fetchGroupOrdersBundle(currentUser = null) {
  const [
    { data: groupOrdersRows, error: goError },
    { data: membersRows, error: memError },
    { data: offersRows, error: offError },
    { data: votesRows, error: votesError },
    { data: ordersRows, error: ordersError },
    { data: productsRows, error: prodError },
  ] = await Promise.all([
    supabase
      .from('group_orders')
      .select(`
        id, code, title, product_id, created_by, delivery_area,
        minimum_quantity, target_quantity, deadline, notes,
        payment_method, delivery_location, expected_window,
        agreement_notes, status, selected_offer_id,
        sent_to_supplier_at, created_at, updated_at
      `)
      .order('created_at', { ascending: false }),

    supabase
      .from('group_order_members')
      .select('id, group_order_id, merchant_id, quantity, delivery_confirmed_at, joined_at')
      .order('joined_at', { ascending: true }),

    supabase
      .from('supplier_offers')
      .select(`
        id, group_order_id, supplier_id, unit_price, transport_cost,
        min_quantity, available_quantity, delivery_areas,
        delivery_lead_days, notes, created_at,
        suppliers (
          id,
          profile_id,
          company_name,
          approval_status
        )
      `)
      .order('created_at', { ascending: true }),

    supabase
      .from('offer_votes')
      .select('id, group_order_id, merchant_id, offer_id, created_at'),

    supabase
      .from('orders')
      .select(`
        id, group_order_id, supplier_id, offer_id,
        total_quantity, unit_price, goods_cost, transport_cost,
        total_cost, commission_rate, estimated_commission,
        fulfillment_status, created_at, updated_at
      `),

    supabase
      .from('products')
      .select(`
        id, supplier_id, name, category, unit,
        wholesale_price, reference_retail_price,
        min_group_quantity, available_quantity,
        transport_cost, delivery_areas, origin, description, status
      `),
  ])

  if (goError) throw goError
  if (memError) throw memError
  if (offError) throw offError
  if (votesError) throw votesError
  if (ordersError) throw ordersError
  if (prodError) throw prodError

  const actorIds = []
  for (const row of groupOrdersRows || []) {
    if (row.created_by) actorIds.push(row.created_by)
  }
  for (const row of membersRows || []) {
    if (row.merchant_id) actorIds.push(row.merchant_id)
  }

  const actorMap = await fetchActorDirectory(actorIds, currentUser)
  const productMap = new Map((productsRows || []).map((p) => [p.id, p]))
  const fulfillmentByGroupOrderId = new Map(
    (ordersRows || []).map((o) => [o.group_order_id, o]),
  )

  const membersByOrder = new Map()
  for (const row of membersRows || []) {
    const list = membersByOrder.get(row.group_order_id) || []
    list.push(row)
    membersByOrder.set(row.group_order_id, list)
  }

  const votesByOrder = new Map()
  for (const row of votesRows || []) {
    const map = votesByOrder.get(row.group_order_id) || {}
    map[row.merchant_id] = row.offer_id
    votesByOrder.set(row.group_order_id, map)
  }

  const supplierOffers = (offersRows || []).map((offer) => {
    const supplierRel = Array.isArray(offer.suppliers)
      ? offer.suppliers[0]
      : offer.suppliers

    return {
      id: offer.id,
      orderId: offer.group_order_id,
      supplierId: supplierRel?.profile_id || offer.supplier_id,
      supplierTableId: offer.supplier_id,
      supplierName: supplierRel?.company_name || 'مورد معتمد',
      unitPrice: Number(offer.unit_price),
      transportCost: Number(offer.transport_cost || 0),
      minQuantity: Number(offer.min_quantity),
      availableQuantity: Number(offer.available_quantity),
      deliveryAreas: offer.delivery_areas || [],
      deliveryLeadDays: Number(offer.delivery_lead_days ?? 1),
      notes: offer.notes || '',
      createdAt: offer.created_at,
    }
  })

  const groupOrders = (groupOrdersRows || []).map((row) => {
    const product = productMap.get(row.product_id)
    const orderMembers = membersByOrder.get(row.id) || []
    const fulfillment = fulfillmentByGroupOrderId.get(row.id) || null

    const deliveryConfirmations = {}
    const participants = orderMembers.map((member) => {
      const actor = actorMap.get(member.merchant_id)
      if (member.delivery_confirmed_at) {
        deliveryConfirmations[member.merchant_id] = member.delivery_confirmed_at
      }
      return {
        id: member.id,
        merchantId: member.merchant_id,
        merchantName: actor?.businessName || 'تاجر مشارك',
        area: actor?.area || row.delivery_area || '',
        quantity: Number(member.quantity || 0),
        joinedAt: member.joined_at,
        deliveryConfirmedAt: member.delivery_confirmed_at || null,
      }
    })

    const effectiveStatus = fulfillment?.fulfillment_status || row.status

    return {
      id: row.id,
      code: row.code,
      title: row.title,
      productId: row.product_id,
      productName: product?.name || row.title.replace(/^شراء جماعي:\s*/, ''),
      unit: product?.unit || 'وحدة',
      deliveryArea: row.delivery_area,
      minimumQuantity: Number(row.minimum_quantity),
      targetQuantity: Number(row.target_quantity),
      status: effectiveStatus,
      statusLabel: STATUS_LABELS[effectiveStatus] || effectiveStatus,
      deadline: row.deadline,
      notes: row.notes || '',
      createdAt: row.created_at,
      createdBy: row.created_by,
      selectedOfferId: row.selected_offer_id || fulfillment?.offer_id || null,
      sentToSupplierAt: row.sent_to_supplier_at || fulfillment?.created_at || null,
      fulfillmentOrder: fulfillment
        ? {
            id: fulfillment.id,
            totalQuantity: Number(fulfillment.total_quantity),
            unitPrice: Number(fulfillment.unit_price),
            goodsCost: Number(fulfillment.goods_cost),
            transportCost: Number(fulfillment.transport_cost),
            totalCost: Number(fulfillment.total_cost),
            commissionRate: Number(fulfillment.commission_rate),
            estimatedCommission: Number(fulfillment.estimated_commission),
            fulfillmentStatus: fulfillment.fulfillment_status,
          }
        : null,
      votes: votesByOrder.get(row.id) || {},
      paymentDeliveryAgreement: {
        paymentMethod: row.payment_method || 'الدفع عند الاستلام',
        deliveryLocation: row.delivery_location || `${row.delivery_area}، تعز`,
        expectedWindow: row.expected_window || 'خلال 48 ساعة من اختيار المورد',
        notes: row.agreement_notes || '',
      },
      deliveryConfirmations,
      participants,
    }
  })

  return {
    groupOrders,
    supplierOffers,
  }
}

/**
 * جلب رسائل المحادثات المرتبطة بالطلبات من Supabase.
 */
export async function fetchOrderMessages(orderIds = [], currentUser = null) {
  if (!Array.isArray(orderIds) || orderIds.length === 0) return []

  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, group_order_id, sender_id, body, created_at')
    .in('group_order_id', orderIds)
    .order('created_at', { ascending: true })

  if (error) throw error
  if (!data?.length) return []

  const senderIds = [...new Set(data.map((m) => m.sender_id).filter(Boolean))]
  const actorMap = await fetchActorDirectory(senderIds, currentUser)

  return data.map((msg) => {
    const actor = actorMap.get(msg.sender_id)
    return {
      id: msg.id,
      conversationId: msg.conversation_id,
      orderId: msg.group_order_id,
      senderId: msg.sender_id,
      senderName:
        actor?.businessName ||
        (msg.sender_id === currentUser?.id ? currentUser.businessName : 'مستخدم'),
      senderRole: actor?.role || '',
      body: msg.body,
      createdAt: msg.created_at,
    }
  })
}

/**
 * إرسال رسالة داخل محادثة الطلب الجماعي.
 */
export async function sendOrderMessage({ groupOrderId, senderId, body }) {
  const cleanBody = String(body || '').trim()
  if (!groupOrderId || !senderId || !cleanBody) {
    throw new Error('بيانات الرسالة غير مكتملة.')
  }

  const { data: conversation, error: convError } = await supabase
    .from('conversations')
    .select('id')
    .eq('group_order_id', groupOrderId)
    .maybeSingle()

  if (convError) throw convError
  if (!conversation) {
    throw new Error(
      'لم يتم تهيئة محادثة هذا الطلب في قاعدة البيانات بعد. تأكد من تشغيل ملف الهجرة 002_online_multiuser_fixes.sql.',
    )
  }

  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversation.id,
      group_order_id: groupOrderId,
      sender_id: senderId,
      body: cleanBody,
    })
    .select('id, conversation_id, group_order_id, sender_id, body, created_at')
    .single()

  if (error) throw error

  return {
    id: data.id,
    conversationId: data.conversation_id,
    orderId: data.group_order_id,
    senderId: data.sender_id,
    body: data.body,
    createdAt: data.created_at,
  }
}

/**
 * جلب إشعارات المستخدم الحالي من Supabase.
 */
export async function fetchUserNotifications(userId, role) {
  if (!userId) return []

  const { data, error } = await supabase
    .from('notifications')
    .select('id, user_id, target_role, title, description, type, related_order_id, is_read, created_at')
    .order('created_at', { ascending: false })
    .limit(60)

  if (error) throw error

  return (data || [])
    .filter(
      (n) =>
        n.user_id === userId ||
        (!n.user_id && role && n.target_role === role),
    )
    .map((n) => ({
      id: n.id,
      userId: n.user_id,
      targetRole: n.target_role,
      title: n.title,
      description: n.description,
      type: n.type || 'info',
      relatedOrderId: n.related_order_id,
      read: Boolean(n.is_read),
      createdAt: n.created_at,
    }))
}

export async function markNotificationAsRead(notificationId) {
  if (!notificationId) return
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)

  if (error) throw error
}

export async function markAllNotificationsAsRead(notificationIds = []) {
  const ids = notificationIds.filter(Boolean)
  if (ids.length === 0) return

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .in('id', ids)

  if (error) throw error
}
