/** Every sample in every language, for tests. Pages use ./pages, which downloads one language. */
import type { Locale } from '../../i18n/locales'
import { SAMPLES_AM } from './am'
import { SAMPLES_EN } from './en'
import { SAMPLES_OM } from './om'
import type { SampleSet } from './types'

export * from './types'

export const SAMPLES: Record<Locale, SampleSet> = { en: SAMPLES_EN, am: SAMPLES_AM, om: SAMPLES_OM }
