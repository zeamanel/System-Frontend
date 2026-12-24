import details, { CATEGORY_OF } from 'virtual:templates/detail'
import lists from 'virtual:templates/list'
import type { Locale } from '../../i18n/locales'
import { onDemand } from '../../lib/on-demand'

/** What the public template pages show, in one language, downloaded when a page needs it. */

const list = onDemand(async (locale) => (await lists[locale]()).default)
const detail = onDemand(async (key) => (await details[key]()).default)

export const loadTemplateList = (locale: Locale) => list.load(locale)
/** Every category in its order with its templates, most used first. */
export const useTemplateList = (locale: Locale) => list.use(locale)

const detailKey = (slug: string | undefined, locale: Locale) =>
  slug && Object.hasOwn(CATEGORY_OF, slug) ? `${CATEGORY_OF[slug]}/${locale}` : null

export async function loadTemplate(slug: string | undefined, locale: Locale): Promise<void> {
  const key = detailKey(slug, locale)
  if (key) await detail.load(key)
}

/** A template and others of its kind (for the links at the end of its page); null when there is no such template. */
export function useTemplate(slug: string | undefined, locale: Locale, related = 6) {
  const key = detailKey(slug, locale)
  if (!key) return null
  const sameKind = detail.use(key)
  const template = sameKind.find((candidate) => candidate.slug === slug)
  return template ? { template, related: sameKind.filter((other) => other !== template).slice(0, related) } : null
}
