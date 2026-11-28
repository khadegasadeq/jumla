/**
 * قراءة إعدادات البيئة الآمنة لمتصفح العميل (Vite).
 * ملاحظة أمنية: مفتاح GEMINI_API_KEY لا يُقرأ في الواجهة الأمامية إطلاقاً،
 * بل يُستخدم على الخادم الخلفي عبر نقطة النهاية VITE_AI_ANALYSIS_ENDPOINT.
 */

function readViteEnv() {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    return import.meta.env
  }
  return {}
}

export function getAppEnv(envSource = readViteEnv()) {
  const supabaseUrl = String(envSource.VITE_SUPABASE_URL || '').trim()
  const supabaseAnonKey = String(envSource.VITE_SUPABASE_ANON_KEY || '').trim()
  const aiAnalysisEndpoint = String(envSource.VITE_AI_ANALYSIS_ENDPOINT || '').trim()

  const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
  const isAiEndpointConfigured = Boolean(aiAnalysisEndpoint)

  return {
    supabaseUrl,
    supabaseAnonKey,
    aiAnalysisEndpoint,
    isSupabaseConfigured,
    isAiEndpointConfigured,
    isDemoMode: !isSupabaseConfigured,
  }
}

export const appEnv = getAppEnv()
