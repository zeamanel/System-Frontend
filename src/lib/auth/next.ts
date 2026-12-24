/** The pages of the signed-in app, by the first part of their address (src/routes.tsx). */
const APP_SECTIONS = new Set([
  'templates',
  'documents',
  'data',
  'customers',
  'telegram-files',
  'favorites',
  'organization',
  'settings',
  'billing',
  'admin',
  'search',
])

/** Where to go after signing in: a page of the app, else the workspace home. An address outside the app is never followed. */
export function safeNext(value: string | null): string {
  if (!value || !/^\/[a-z]/.test(value)) return '/'
  let url: URL
  try {
    url = new URL(value, 'https://app.invalid')
  } catch {
    return '/'
  }
  const address = url.pathname + url.search + url.hash
  // Written differently from how the browser reads it (/templates/../…, line breaks): not one of ours.
  if (url.origin !== 'https://app.invalid' || address !== value) return '/'
  return APP_SECTIONS.has(url.pathname.split('/')[1] ?? '') ? address : '/'
}

/** The sign-in page, coming back to an address of the app afterwards. */
export function loginPath(address: string): string {
  const next = safeNext(address)
  return next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`
}
