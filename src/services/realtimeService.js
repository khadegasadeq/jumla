import { supabase } from './supabaseClient.js'

/**
 * الاشتراك في التحديثات الفورية للجداول في Supabase مع تجميع الاستدعاءات (debounce).
 */
export function subscribeToRealtimeTables({
  channelName,
  tables = [],
  onChange,
  debounceMs = 300,
}) {
  if (!channelName || !Array.isArray(tables) || tables.length === 0 || typeof onChange !== 'function') {
    return () => {}
  }

  let timeoutId = null

  function triggerReload() {
    if (timeoutId) clearTimeout(timeoutId)
    timeoutId = setTimeout(() => {
      onChange()
    }, debounceMs)
  }

  const channel = supabase.channel(channelName)

  for (const table of tables) {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      triggerReload,
    )
  }

  channel.subscribe()

  return () => {
    if (timeoutId) clearTimeout(timeoutId)
    supabase.removeChannel(channel)
  }
}
