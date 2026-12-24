import { LOCALES, type Locale } from '../i18n/locales'
import { ANSWER_PAGES_PATH, ANSWER_SLUGS, answerPath } from '../content/answers/catalog'
import { CALCULATOR_PAGES_PATH, CALCULATORS, calculatorPath } from '../content/calculators/catalog'
import { SAMPLE_SLUGS } from '../content/samples/types'
import { findPublicTemplate, PUBLIC_TEMPLATES, TEMPLATE_PAGES_PATH, templatePath } from '../content/templates/catalog'
import { absoluteUrl, localizedPath } from '../seo/site'

/**
 * The public pages written as finished HTML at build time, so search engines
 * and share previews read their text without running the app. Each is written
 * once per language (/faq, /am/faq, /om/faq).
 */
export const PRERENDERED_PATHS: readonly string[] = [
  '/',
  TEMPLATE_PAGES_PATH,
  ...PUBLIC_TEMPLATES.map((template) => templatePath(template.slug)),
  CALCULATOR_PAGES_PATH,
  ...CALCULATORS.map((calculator) => calculatorPath(calculator.slug)),
  ANSWER_PAGES_PATH,
  ...ANSWER_SLUGS.map((slug) => answerPath(slug)),
  '/about',
  '/faq',
  '/terms',
  '/privacy',
  '/verify',
]

export interface PrerenderTarget {
  /** The address ('/am/faq'). */
  url: string
  /** The page without its language ('/faq'). */
  path: string
  locale: Locale
  /** Where the HTML goes in the build ('am/faq.html'). */
  file: string
}

export function prerenderTargets(paths: readonly string[] = PRERENDERED_PATHS): PrerenderTarget[] {
  return paths.flatMap((path) =>
    LOCALES.map((locale) => {
      const url = localizedPath(path, locale)
      // /faq is served from faq.html (Cloudflare Pages drops the .html), / from index.html.
      const file = url === '/' ? 'index.html' : `${url.slice(1)}.html`
      return { url, path, locale, file }
    }),
  )
}

/** The files with a page's texts, as the build names them: what `content` in public-pages.ts downloads. */
export function contentSources(path: string, locale: Locale): string[] {
  const sources = locale === 'en' ? [] : [`src/i18n/${locale}.json`]
  const samples = `src/content/samples/${locale}.ts`
  if (path === '/') sources.push(samples)
  else if (path === TEMPLATE_PAGES_PATH) sources.push(`virtual:templates/list/${locale}`)
  else if (path.startsWith(`${TEMPLATE_PAGES_PATH}/`)) {
    const slug = path.slice(TEMPLATE_PAGES_PATH.length + 1)
    sources.push(`virtual:templates/detail/${findPublicTemplate(slug)?.category}/${locale}`)
    if ((SAMPLE_SLUGS as readonly string[]).includes(slug)) sources.push(samples)
  } else if (path === ANSWER_PAGES_PATH || path.startsWith(`${ANSWER_PAGES_PATH}/`)) sources.push(`src/content/answers/${locale}.ts`)
  return sources
}

const xml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** sitemap.xml: every page in every language, each listing its other languages. */
export function sitemapXml(paths: readonly string[] = PRERENDERED_PATHS): string {
  const entries = paths.flatMap((path) =>
    LOCALES.map((locale) => {
      const alternates = [...LOCALES.map((other) => [other, localizedPath(path, other)] as const), ['x-default', localizedPath(path, 'en')] as const]
        .map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${xml(absoluteUrl(href))}"/>`)
        .join('\n')
      return `  <url>\n    <loc>${xml(absoluteUrl(localizedPath(path, locale)))}</loc>\n${alternates}\n  </url>`
    }),
  )
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`
}

/** robots.txt: everything may be read; the app and private links say "noindex" themselves. */
export function robotsTxt(options: { preview: boolean }): string {
  if (options.preview) return 'User-agent: *\nDisallow: /\n'
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`
}
