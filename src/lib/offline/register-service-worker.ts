let asked = false

/** Built app only: a service worker keeps the app's files, so it opens with no connection. */
export function registerServiceWorker(): void {
  if (asked || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
  asked = true
  const register = () => void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  // After the page itself, so the two do not compete.
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
