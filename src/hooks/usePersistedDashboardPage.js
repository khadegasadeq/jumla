import { useEffect, useState } from 'react'

export function usePersistedDashboardPage(role, userId, allowedPages) {
  const storageKey = `jumla:dashboard-page:${role}:${userId}`
  const [activePage, setActivePage] = useState(() => {
    try {
      const savedPage = window.localStorage.getItem(storageKey)
      return allowedPages.includes(savedPage) ? savedPage : 'home'
    } catch {
      return 'home'
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, activePage)
    } catch {
      // Keep navigation usable when browser storage is unavailable.
    }
  }, [activePage, storageKey])

  function clearSavedPage() {
    try {
      window.localStorage.removeItem(storageKey)
    } catch {
      // Logout must remain usable when browser storage is unavailable.
    }
  }

  return [activePage, setActivePage, clearSavedPage]
}
