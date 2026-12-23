import type { Locale } from '../../i18n/locales'
import { SAMPLES_AM } from './am'
import { SAMPLES_EN } from './en'
import { SAMPLES_OM } from './om'
import type { SampleDocument, SampleSet, SampleSlug } from './types'

export * from './types'

export const SAMPLES: Record<Locale, SampleSet> = { en: SAMPLES_EN, am: SAMPLES_AM, om: SAMPLES_OM }

/** The sample shown on a template's page, in the reader's language; null when it has none. */
export function findSample(locale: Locale, slug: string): SampleDocument | null {
  return Object.hasOwn(SAMPLES[locale], slug) ? SAMPLES[locale][slug as SampleSlug] : null
}
