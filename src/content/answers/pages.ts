import type { Locale } from '../../i18n/locales'
import { onDemand } from '../../lib/on-demand'
import { ANSWER_SLUGS, type AnswerContent, type AnswerSlug } from './catalog'

/** The answer pages in one language, downloaded when one is opened. */
const LOADERS: Record<Locale, () => Promise<Record<AnswerSlug, AnswerContent>>> = {
  en: async () => (await import('./en')).ANSWERS_EN,
  am: async () => (await import('./am')).ANSWERS_AM,
  om: async () => (await import('./om')).ANSWERS_OM,
}
const answers = onDemand((locale) => LOADERS[locale as Locale]())

export const loadAnswers = (locale: Locale) => answers.load(locale)

export const useAnswers = (locale: Locale) => answers.use(locale)

/** One answer; null when there is no such page. */
export function useAnswer(slug: string | undefined, locale: Locale): AnswerContent | null {
  const pages = answers.use(locale)
  return (ANSWER_SLUGS as readonly (string | undefined)[]).includes(slug) ? pages[slug as AnswerSlug] : null
}
