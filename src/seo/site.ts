import { DEFAULT_LOCALE, LOCALES, type Locale } from '../i18n/locales'

/**
 * Public addresses and languages for search engines.
 *
 * English pages have no prefix (/faq); Amharic and Afaan Oromoo pages carry
 * theirs (/am/faq, /om/faq), so each language is its own page a search engine
 * can list. The app behind sign-in keeps plain addresses.
 */

/** The address the site is served from: canonical links, the sitemap and share previews use it. */
export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || 'https://seneddesk.com').replace(/\/+$/, '')

/** Languages with their own address prefix (English has none). */
const PREFIXED: readonly Locale[] = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE)

/** The language a public address is in, and the address without it: '/am/faq' → { locale: 'am', path: '/faq' }. */
export function splitLocale(pathname: string): { locale: Locale | null; path: string } {
  const match = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname)
  if (match && (PREFIXED as readonly string[]).includes(match[1])) {
    return { locale: match[1] as Locale, path: match[2] || '/' }
  }
  return { locale: null, path: pathname || '/' }
}

/** The address of a public page in a language: ('/faq', 'am') → '/am/faq'; ('/', 'am') → '/am'. */
export function localizedPath(path: string, locale: Locale): string {
  const { path: bare } = splitLocale(path)
  if (locale === DEFAULT_LOCALE) return bare
  return bare === '/' ? `/${locale}` : `/${locale}${bare}`
}

export const absoluteUrl = (path: string): string => `${SITE_URL}${path === '/' ? '/' : path}`

/** Open Graph locale names. */
export const OG_LOCALE: Record<Locale, string> = { en: 'en_US', am: 'am_ET', om: 'om_ET' }

/** The picture shown when a page is shared (1200 × 630). */
export const SHARE_IMAGE = '/og-image.png'
