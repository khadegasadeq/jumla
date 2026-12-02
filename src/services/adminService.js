import { supabase } from './supabaseClient.js'
import { mapProduct } from './productService.js'

/**
 * جلب جميع المستخدمين والأنشطة التجارية للوحة الإدارة من Supabase.
 */
export async function fetchAdminUsers() {
  const [
    { data: profiles, error: profilesError },
    { data: shops, error: shopsError },
    { data: suppliers, error: suppliersError },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, full_name, email, phone, role, area, city, account_status, rejection_reason, created_at',
      )
      .order('created_at', { ascending: false }),

    supabase
      .from('shops')
      .select('owner_id, shop_name'),

    supabase
      .from('suppliers')
      .select(
        'profile_id, company_name, delivery_areas, approval_status, rejection_reason, created_at',
      ),
  ])

  if (profilesError) throw profilesError
  if (shopsError) throw shopsError
  if (suppliersError) throw suppliersError

  const shopsMap = new Map(
    (shops || []).map((shop) => [shop.owner_id, shop]),
  )

  const suppliersMap = new Map(
    (suppliers || []).map((supplier) => [
      supplier.profile_id,
      supplier,
    ]),
  )

  return (profiles || []).map((profile) => {
    const shop = shopsMap.get(profile.id)
    const supplier = suppliersMap.get(profile.id)

    return {
      id: profile.id,
      name: profile.full_name || '',
      email: profile.email || '',
      phone: profile.phone || '',
      role: profile.role,

      roleLabel:
        profile.role === 'merchant'
          ? 'تاجر تجزئة'
          : profile.role === 'supplier'
            ? 'مورد جملة'
            : 'إدارة',

      businessName:
        shop?.shop_name || supplier?.company_name || '',

      area: profile.area || '',
      city: profile.city || '',

      deliveryAreas: supplier?.delivery_areas || [],

      accountStatus: profile.account_status,

      rejectionReason:
        profile.rejection_reason ||
        supplier?.rejection_reason ||
        '',

      createdAt: supplier?.created_at || profile.created_at || null,
    }
  })
}

/**
 * تفعيل أو إيقاف حساب مستخدم في Supabase عبر RPC آمن.
 */
export async function toggleUserAccountStatus({ userId, nextStatus }) {
  if (!userId || !['approved', 'suspended'].includes(nextStatus)) {
    throw new Error('بيانات تحديث حالة الحساب غير صالحة.')
  }

  const { error } = await supabase.rpc('admin_set_user_status', {
    p_user_id: userId,
    p_next_status: nextStatus,
  })

  if (error) {
    throw new Error(error.message || 'تعذر تحديث حالة الحساب في Supabase.')
  }
}

/**
 * تحديث حالة اعتماد المورد في جدول suppliers.
 * يتولى المشغل trg_sync_supplier_profile_status مزامنة profiles.account_status و rejection_reason تلقائياً.
 */
export async function updateSupplierReviewStatus({
  supplierProfileId,
  approvalStatus,
  rejectionReason = null,
  reviewedBy = null,
}) {
  if (!supplierProfileId) {
    throw new Error('معرف المورد غير صالح.')
  }

  if (!['approved', 'rejected'].includes(approvalStatus)) {
    throw new Error('حالة مراجعة المورد غير صالحة.')
  }

  const cleanReason =
    approvalStatus === 'rejected'
      ? String(rejectionReason || '').trim()
      : null

  if (approvalStatus === 'rejected' && !cleanReason) {
    throw new Error('يرجى كتابة سبب الرفض قبل تأكيد رفض الطلب.')
  }

  const { data: updatedSupplier, error: updateError } = await supabase
    .from('suppliers')
    .update({
      approval_status: approvalStatus,
      rejection_reason: cleanReason,
      reviewed_by: reviewedBy || null,
      reviewed_at: new Date().toISOString(),
    })
    .eq('profile_id', supplierProfileId)
    .select('profile_id, approval_status, rejection_reason, reviewed_by, reviewed_at')
    .maybeSingle()

  if (updateError) throw updateError

  if (!updatedSupplier) {
    throw new Error(
      'تعذر تحديث سجل المورد في Supabase. تحقق من وجود المورد وصلاحيات الإدارة.',
    )
  }

  const { data: syncedProfile, error: profileError } = await supabase
    .from('profiles')
    .select('id, account_status, rejection_reason')
    .eq('id', supplierProfileId)
    .single()

  if (profileError) throw profileError

  if (syncedProfile?.account_status !== approvalStatus) {
    throw new Error(
      'تم تحديث حالة المورد، لكن حالة الحساب في profiles لم تتزامن تلقائياً. تحقق من تفعيل المشغل trg_sync_supplier_profile_status.',
    )
  }

  return updatedSupplier
}

/**
 * جلب جميع المنتجات (النشطة والموقوفة) للوحة الإدارة.
 */
export async function fetchAdminProducts() {
  const { data, error } = await supabase
    .from('products')
    .select(`
      id, supplier_id, name, category, unit,
      wholesale_price, reference_retail_price,
      min_group_quantity, available_quantity,
      transport_cost, delivery_areas, origin,
      description, status, created_at, updated_at,
      suppliers (
        id,
        profile_id,
        company_name,
        approval_status
      )
    `)
    .order('created_at', { ascending: false })

  if (error) throw error

  return (data || []).map((row) => mapProduct(row))
}

/**
 * إيقاف أو إعادة تفعيل منتج من قبل الإدارة.
 */
export async function toggleProductStatus(productId, nextStatus) {
  if (!productId || !['active', 'suspended'].includes(nextStatus)) {
    throw new Error('بيانات تحديث حالة المنتج غير صالحة.')
  }

  const { data, error } = await supabase
    .from('products')
    .update({
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', productId)
    .select('id, status')
    .maybeSingle()

  if (error) throw error
  if (!data) {
    throw new Error('تعذر تحديث حالة المنتج في Supabase.')
  }

  return data
}

/**
 * حفظ إعدادات المنصة والعمولة في جدول settings.
 */
export async function savePlatformSettings(nextSettings) {
  const { data, error } = await supabase
    .from('settings')
    .update({
      city: nextSettings.city || 'تعز',
      commission_rate: Number(nextSettings.commissionRate ?? 2.5),
      min_order_duration_days: Number(nextSettings.minOrderDurationDays ?? 3),
      max_order_duration_days: Number(nextSettings.maxOrderDurationDays ?? 30),
      support_phone: nextSettings.supportPhone || null,
      platform_notice: nextSettings.platformNotice || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
    .select('*')
    .single()

  if (error) throw error
  return data
}
