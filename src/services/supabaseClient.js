import { appEnv } from '../config/env.js'

/**
 * عميل ووضع الاتصال بـ Supabase.
 * عند غياب إعدادات VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY،
 * يعمل التطبيق تلقائياً في وضع العرض التجريبي (Demo) مع الحفظ المحلي في localStorage،
 * ودون ادعاء حفظ البيانات على خادم Supabase.
 */

export function getSupabaseStatus(env = appEnv) {
  if (!env.isSupabaseConfigured) {
    return {
      mode: 'demo',
      isConnected: false,
      label: 'وضع العرض التجريبي (Demo)',
      storageLabel: 'الحفظ محلي في المتصفح (localStorage)',
      description:
        'إعدادات Supabase غير مفعّلة حالياً؛ يتم حفظ جميع العمليات محلياً في المتصفح فقط ولن تُرسل إلى قاعدة بيانات سحابية.',
    }
  }

  return {
    mode: 'supabase_configured',
    isConnected: true,
    label: 'إعدادات Supabase مهيأة',
    storageLabel: 'عنوان المشروع مضبوط عبر VITE_SUPABASE_URL',
    description:
      'تم اكتشاف إعدادات Supabase في البيئة. تأكد من تفعيل مزامنة الجداول والسياسات في supabase/migrations/001_jumla_schema.sql.',
  }
}

/**
 * طلب قراءة آمن من واجهة Supabase REST عند تفعيل الإعدادات فقط.
 * يعيد null في وضع Demo دون إجراء أي طلب شبكة.
 */
export async function supabaseRestRequest(path, options = {}, env = appEnv) {
  if (!env.isSupabaseConfigured) {
    return {
      ok: false,
      demoMode: true,
      data: null,
      message: 'التطبيق يعمل في وضع Demo؛ لم يتم إرسال البيانات إلى Supabase.',
    }
  }

  const baseUrl = env.supabaseUrl.replace(/\/+$/, '')
  const response = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: env.supabaseAnonKey,
      Authorization: `Bearer ${env.supabaseAnonKey}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  if (!response.ok) {
    return {
      ok: false,
      demoMode: false,
      data: null,
      message: `تعذر الاتصال بخدمة Supabase (رمز الحالة ${response.status}).`,
    }
  }

  const data = await response.json()
  return { ok: true, demoMode: false, data }
}
