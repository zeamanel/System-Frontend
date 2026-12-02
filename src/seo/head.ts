import { LOCALES, type Locale } from '../i18n/locales'
import { absoluteUrl, localizedPath, OG_LOCALE, SHARE_IMAGE } from './site'

/** What a public page tells search engines and share previews about itself. */
export interface PageHead {
  title: string
  description: string
  /** The page's address without a language prefix ('/faq'). */
  path: string
  locale: Locale
  /** Not to be listed (private links, the app behind sign-in). */
  noindex?: boolean
  /** schema.org data (JSON-LD). */
  jsonLd?: Array<Record<string, unknown>>
  siteName: string
}

export interface HeadTag {
  tag: 'meta' | 'link' | 'script'
  attrs: Record<string, string>
  /** Text inside the tag (JSON-LD). */
  text?: string
}

/** The tags for a page's <head>, besides its <title>. */
export function headTags(head: PageHead): HeadTag[] {
  const url = absoluteUrl(localizedPath(head.path, head.locale))
  const tags: HeadTag[] = [{ tag: 'meta', attrs: { name: 'description', content: head.description } }]
  if (head.noindex) {
    tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } })
    return tags
  }
  tags.push({ tag: 'link', attrs: { rel: 'canonical', href: url } })
  for (const locale of LOCALES) {
    tags.push({ tag: 'link', attrs: { rel: 'alternate', hreflang: locale, href: absoluteUrl(localizedPath(head.path, locale)) } })
  }
  tags.push({ tag: 'link', attrs: { rel: 'alternate', hreflang: 'x-default', href: absoluteUrl(localizedPath(head.path, 'en')) } })
  const image = absoluteUrl(SHARE_IMAGE)
  tags.push(
    { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
    { tag: 'meta', attrs: { property: 'og:site_name', content: head.siteName } },
    { tag: 'meta', attrs: { property: 'og:title', content: head.title } },
    { tag: 'meta', attrs: { property: 'og:description', content: head.description } },
    { tag: 'meta', attrs: { property: 'og:url', content: url } },
    { tag: 'meta', attrs: { property: 'og:image', content: image } },
    { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
    { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
    { tag: 'meta', attrs: { property: 'og:locale', content: OG_LOCALE[head.locale] } },
    ...LOCALES.filter((locale) => locale !== head.locale).map((locale) => ({
      tag: 'meta' as const,
      attrs: { property: 'og:locale:alternate', content: OG_LOCALE[locale] },
    })),
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
  )
  for (const data of head.jsonLd ?? []) {
    tags.push({ tag: 'script', attrs: { type: 'application/ld+json' }, text: JSON.stringify(data) })
  }
  return tags
}

const escapeAttr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** JSON inside <script>: "</script>" and "<!--" cannot end or confuse it. */
const escapeJson = (value: string) => value.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')

/** The <title> and tags as HTML, for pages written at build time. */
export function headHtml(head: PageHead): string {
  const tags = headTags(head).map(({ tag, attrs, text }) => {
    const attributes = Object.entries(attrs)
      .map(([name, value]) => ` ${name}="${escapeAttr(value)}"`)
      .join('')
    if (tag === 'script') return `<script${attributes}>${escapeJson(text ?? '')}</script>`
    return `<${tag}${attributes}>`
  })
  return [`<title>${escapeText(head.title)}</title>`, ...tags].join('\n    ')
}
