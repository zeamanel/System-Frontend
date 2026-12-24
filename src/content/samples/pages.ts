import type { Locale } from '../../i18n/locales'
import { onDemand } from '../../lib/on-demand'
import { SAMPLE_SLUGS, type SampleDocument, type SampleSet, type SampleSlug } from './types'

/** The sample documents in one language, downloaded when a page shows one. */
const LOADERS: Record<Locale, () => Promise<SampleSet>> = {
  en: async () => (await import('./en')).SAMPLES_EN,
  am: async () => (await import('./am')).SAMPLES_AM,
  om: async () => (await import('./om')).SAMPLES_OM,
}
const samples = onDemand((locale) => LOADERS[locale as Locale]())

const hasSample = (slug: string | undefined): slug is SampleSlug => (SAMPLE_SLUGS as readonly (string | undefined)[]).includes(slug)

export const loadSamples = (locale: Locale) => samples.load(locale)

export async function loadSampleFor(slug: string | undefined, locale: Locale): Promise<void> {
  if (hasSample(slug)) await samples.load(locale)
}

/** The sample shown on a template's page, in the reader's language; null when it has none. */
export function useSample(slug: string | undefined, locale: Locale): SampleDocument | null {
  return hasSample(slug) ? samples.use(locale)[slug] : null
}
