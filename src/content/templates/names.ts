import { NAMES, POPULAR } from 'virtual:templates/links'
import type { Locale } from '../../i18n/locales'

/** The most used templates, for the home page. */
export const POPULAR_TEMPLATES = POPULAR

/** A template's name, for the templates other pages link to (see template-modules.ts); null for the rest. */
export function templateName(slug: string, locale: Locale): string | null {
  return NAMES[slug]?.[locale] ?? null
}
