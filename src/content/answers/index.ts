import type { Locale } from '../../i18n/locales'
import type { AnswerContent, AnswerSlug } from './catalog'
import { ANSWERS_AM } from './am'
import { ANSWERS_EN } from './en'
import { ANSWERS_OM } from './om'

export * from './catalog'

/** The answer pages, by language. English is the reference the others are written from. */
export const ANSWERS: Record<Locale, Record<AnswerSlug, AnswerContent>> = {
  en: ANSWERS_EN,
  am: ANSWERS_AM,
  om: ANSWERS_OM,
}

export function findAnswer(locale: Locale, slug: string | undefined): AnswerContent | null {
  const pages = ANSWERS[locale] ?? ANSWERS.en
  return slug && slug in pages ? pages[slug as AnswerSlug] : null
}
