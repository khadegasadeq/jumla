import { supabase } from './supabaseClient.js'
import { ALL_TAIZ_AREAS_LABEL } from '../config/constants.js'

function normalizeEmail(email) {
  const cleanEmail = String(email).trim().toLowerCase()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('أدخل بريدًا إلكترونيًا صحيحًا.')
  }

  return cleanEmail
}

function normalizeDeliveryAreas(areas = []) {
  if (!Array.isArray(areas) || areas.length === 0) return []
  return areas
    .map((item) => {
      const clean = String(item || '').trim()
      if (clean === 'All areas of Taiz') return ALL_TAIZ_AREAS_LABEL
      return clean
    })
    .filter(Boolean)
}

export async function loginWithEmail(email, password, expectedRole) {
  if (!password) {
    throw new Error('أدخل كلمة المرور.')
  }

  if (!['merchant', 'supplier', 'admin'].includes(expectedRole)) {
    throw new Error('حدد نوع الحساب الذي تريد الدخول به.')
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
  })

  if (error) throw error

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, account_status, rejection_reason')
    .eq('id', data.user.id)
    .single()

  if (profileError) {
    await supabase.auth.signOut()
    throw new Error('تعذر التحقق من بيانات الحساب. حاول مرة أخرى.')
  }

  if (profile.role !== expectedRole) {
    await supabase.auth.signOut()
    throw new Error('نوع الحساب المختار لا يطابق صلاحية هذا المستخدم.')
  }

  if (profile.account_status === 'suspended') {
    await supabase.auth.signOut()
    throw new Error('تم إيقاف هذا الحساب من إدارة المنصة.')
  }

  if (profile.account_status === 'pending_review') {
    await supabase.auth.signOut()
    throw new Error('هذا الحساب ما زال قيد مراجعة الإدارة وسيتم تفعيله بعد الاعتماد.')
  }

  if (profile.account_status === 'rejected') {
    await supabase.auth.signOut()
    throw new Error(
      profile.rejection_reason
        ? `تم رفض طلب تسجيل الحساب: ${profile.rejection_reason}`
        : 'تم رفض طلب تسجيل الحساب. يرجى مراجعة إدارة المنصة.',
    )
  }

  if (profile.account_status !== 'approved') {
    await supabase.auth.signOut()
    throw new Error('هذا الحساب غير معتمد حالياً.')
  }

  return data
}

export async function registerWithEmail({
  name,
  businessName,
  email,
  password,
  role,
  area,
  deliveryAreas = [],
}) {
  if (!['merchant', 'supplier'].includes(role)) {
    throw new Error('نوع الحساب غير مسموح.')
  }

  if (!String(name || '').trim()) {
    throw new Error('أدخل الاسم الكامل.')
  }

  if (!String(businessName || '').trim()) {
    throw new Error('أدخل اسم النشاط التجاري.')
  }

  if (!String(area || '').trim()) {
    throw new Error('حدد المنطقة.')
  }

  if (!password || password.length < 6) {
    throw new Error('كلمة المرور يجب ألا تقل عن 6 أحرف.')
  }

  const normalizedAreas =
    role === 'supplier' ? normalizeDeliveryAreas(deliveryAreas) : []

  const { data, error } = await supabase.auth.signUp({
    email: normalizeEmail(email),
    password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        full_name: name.trim(),
        business_name: businessName.trim(),
        role,
        area: area.trim(),
        city: 'تعز',
        delivery_areas: normalizedAreas,
      },
    },
  })

  if (error) throw error

  if (!data?.user?.id) {
    throw new Error('تعذر إنشاء الحساب في نظام المصادقة: لم يتم إرجاع معرف المستخدم.')
  }

  if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error('لم يتم إنشاء هوية جديدة لهذا الحساب. قد يكون البريد الإلكتروني مستخدماً مسبقاً.')
  }

  return data
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
