
import { createClient } from '@supabase/supabase-js'
import { appEnv } from '../config/env.js'

if (!appEnv.isSupabaseConfigured) {
  throw new Error('إعدادات Supabase غير مكتملة. تحققي من ملف .env.local')
}

export const supabase = createClient(
  appEnv.supabaseUrl,
  appEnv.supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
