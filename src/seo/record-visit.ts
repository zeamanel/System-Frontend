import { env } from '../config/env'

/**
 * Tells the backend, once per visit, which page was landed on and which site
 * referred it — so we can tell whether answer engines send anyone.
 *
 * It sends no identifier of any kind: no cookie, no device information, no
 * stored id. The backend keeps only daily counts per source, referring host,
 * page and language. A flag in sessionStorage stops the same visit being
 * counted twice as the person moves around; it holds nothing but "sent".
 *
 * It never blocks or breaks a page: a failure is swallowed, which is also
 * what happens while the backend is switched off.
 */

const KEY = 'docuA4.visitCounted'

/** Pages behind sign-in tell us nothing about discovery, and private links must not be reported. */
function isPublicLanding(path: string): boolean {
  if (/^\/(am|om)(\/|$)/.test(path)) return isPublicLanding(path.replace(/^\/(am|om)/, '') || '/')
  return /^\/(?:$|about|faq|terms|privacy|verify$|document-templates|answers|calculators)/.test(path)
}

export function recordVisit(options: { path?: string; referrer?: string; locale?: string } = {}): void {
  if (env.dataSource !== 'http' || typeof window === 'undefined') return
  const path = options.path ?? window.location.pathname
  if (!isPublicLanding(path)) return
  try {
    if (window.sessionStorage?.getItem(KEY)) return
    window.sessionStorage?.setItem(KEY, '1')
  } catch {
    // Storage blocked (private window): count the landing rather than lose it.
  }
  const body = JSON.stringify({ path, referrer: options.referrer ?? document.referrer ?? '', locale: options.locale ?? document.documentElement.lang ?? 'en' })
  const url = `${env.apiBaseUrl.replace(/\/+$/, '')}/visits`
  try {
    // keepalive so the call survives the visitor clicking straight through.
    void fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true, credentials: 'omit' }).catch(() => undefined)
  } catch {
    // Never let counting a visit break a page.
  }
}
