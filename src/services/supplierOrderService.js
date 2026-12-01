
import { supabase } from './supabaseClient.js'
import {
    normalizeSupplierStage,
    getNextSupplierStage,
} from '../components/supplier/supplierHelpers.js'

async function getSupplierRecord(profileId) {
    if (!profileId) {
        throw new Error('معرّف حساب المورد غير صالح.')
    }

    const { data, error } = await supabase
        .from('suppliers')
        .select('id, profile_id, approval_status')
        .eq('profile_id', profileId)
        .maybeSingle()

    if (error) throw error
    if (!data) throw new Error('لم يتم العثور على سجل المورد.')

    if (data.approval_status !== 'approved') {
        throw new Error('حساب المورد غير معتمد.')
    }

    return data
}

/** جلب الطلبات المسندة للمورد من Supabase */
export async function fetchSupplierAssignedOrders(profileId) {
    const supplier = await getSupplierRecord(profileId)

    const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select(`
      id,
      group_order_id,
      supplier_id,
      offer_id,
      total_quantity,
      unit_price,
      goods_cost,
      transport_cost,
      total_cost,
      fulfillment_status,
      created_at
    `)
        .eq('supplier_id', supplier.id)
        .order('created_at', { ascending: false })

    if (ordersError) throw ordersError
    if (!orders?.length) return []

    const groupOrderIds = [
        ...new Set(orders.map((item) => item.group_order_id).filter(Boolean)),
    ]

    const offerIds = [
        ...new Set(orders.map((item) => item.offer_id).filter(Boolean)),
    ]

    const { data: groupOrders, error: groupOrdersError } = await supabase
        .from('group_orders')
        .select(`
      id,
      code,
      title,
      product_id,
      delivery_area,
      deadline,
      notes,
      payment_method,
      delivery_location,
      expected_window,
      agreement_notes,
      sent_to_supplier_at,
      status
    `)
        .in('id', groupOrderIds)

    if (groupOrdersError) throw groupOrdersError

    const productIds = [
        ...new Set((groupOrders || []).map((item) => item.product_id).filter(Boolean)),
    ]

    const { data: products, error: productsError } = productIds.length
        ? await supabase
            .from('products')
            .select('id, name, unit')
            .in('id', productIds)
        : { data: [], error: null }

    if (productsError) throw productsError

    const { data: members, error: membersError } = await supabase
        .from('group_order_members')
        .select('id, group_order_id, merchant_id, quantity')
        .in('group_order_id', groupOrderIds)

    if (membersError) throw membersError

    const groupOrderMap = new Map(
        (groupOrders || []).map((item) => [item.id, item]),
    )

    const productMap = new Map(
        (products || []).map((item) => [item.id, item]),
    )

    const membersMap = new Map()

    for (const member of members || []) {
        const list = membersMap.get(member.group_order_id) || []
        list.push(member)
        membersMap.set(member.group_order_id, list)
    }

    return orders
        .map((dbOrder) => {
            const groupOrder = groupOrderMap.get(dbOrder.group_order_id)
            if (!groupOrder) return null

            const product = productMap.get(groupOrder.product_id)
            const orderMembers = membersMap.get(dbOrder.group_order_id) || []

            const participants = orderMembers.map((member) => ({
                id: member.id,
                merchantId: member.merchant_id,
                quantity: Number(member.quantity || 0),
            }))

            const collectedQuantity = participants.reduce(
                (sum, participant) => sum + participant.quantity,
                0,
            )

            const unitPrice = Number(dbOrder.unit_price || 0)
            const goodsCost = Number(
                dbOrder.goods_cost ?? unitPrice * collectedQuantity,
            )
            const transportCost = Number(dbOrder.transport_cost || 0)
            const totalCost = Number(
                dbOrder.total_cost ?? goodsCost + transportCost,
            )

            const status = dbOrder.fulfillment_status || 'sent_to_supplier'
            const stage = normalizeSupplierStage(status)
            const order = {
                id: dbOrder.group_order_id,
                fulfillmentOrderId: dbOrder.id,
                groupOrderId: dbOrder.group_order_id,
                code: groupOrder.code,
                title: groupOrder.title,
                productId: groupOrder.product_id,
                unit: product?.unit || '',
                deliveryArea: groupOrder.delivery_area || '',
                deadline: groupOrder.deadline,
                notes: groupOrder.notes || '',
                sentToSupplierAt: groupOrder.sent_to_supplier_at || dbOrder.created_at,
                status,
                participants,
                paymentDeliveryAgreement: {
                    paymentMethod: groupOrder.payment_method || 'عند الاستلام',
                    deliveryLocation: groupOrder.delivery_location || groupOrder.delivery_area || '',
                    expectedWindow: groupOrder.expected_window || '',
                    notes: groupOrder.agreement_notes || '',
                },
            }

            const offer = {
                id: dbOrder.offer_id,
                supplierId: supplier.profile_id,
                unitPrice,
                transportCost,
            }

            return {
                order,
                offer,
                collectedQuantity,
                costSummary: {
                    goodsCost,
                    transportCost,
                    totalCost,
                },
                stage,
                nextStage: getNextSupplierStage(status),
            }
        })
        .filter(Boolean)
}

/** تحديث مرحلة تنفيذ الطلب في Supabase */
export async function updateSupplierOrderStage(
    orderId,
    targetStage,
    profileId,
) {
    const supplier = await getSupplierRecord(profileId)

    if (!orderId || !targetStage) {
        throw new Error('بيانات تحديث الطلب غير مكتملة.')
    }

    const { data: currentOrder, error: fetchError } = await supabase
        .from('orders')
        .select('id, fulfillment_status')
        .eq('id', orderId)
        .eq('supplier_id', supplier.id)
        .single()

    if (fetchError) throw fetchError

    const currentStage = getNextSupplierStage(
        currentOrder.fulfillment_status,
    )

    if (!currentStage || currentStage.key !== targetStage) {
        throw new Error('لا يمكن تجاوز مراحل تنفيذ الطلب.')
    }

    const { data, error } = await supabase
        .from('orders')
        .update({
            fulfillment_status: targetStage,
            updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)
        .eq('supplier_id', supplier.id)
        .eq('fulfillment_status', currentOrder.fulfillment_status)
        .select('id, fulfillment_status')
        .maybeSingle()

    if (error) throw error

    if (!data) {
        throw new Error('لم يتم تحديث الطلب. ربما تغيرت حالته من جلسة أخرى.')
    }

    return data
}
