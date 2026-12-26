import type { Locale } from '../i18n/locales'
import { ETHIOPIAN_MONTHS_AM, ETHIOPIAN_MONTHS_EN, gregorianMonthName, gregorianToEthiopian } from './ethiopian/calendar'
import { toGeezNumeral } from './ethiopian/numerals'
import { resolveLocaleTag, type LanguageCode } from './languages'
import type { FormattingPreferences } from '../types/api'

export function intlLocale(
  locale: Locale,
  formatting?: Partial<FormattingPreferences>,
): string {
  const baseTag = resolveLocaleTag(locale as LanguageCode)
  if (baseTag.includes('-u-')) {
    if (formatting?.dateFormat === 'ethiopian') {
      return baseTag.replace('ca-gregory', 'ca-ethiopic')
    }
    return baseTag
  }
  const calendar = formatting?.dateFormat === 'ethiopian' ? '-u-ca-ethiopic' : ''
  return `${baseTag}${calendar}`
}

/**
 * Localized long date, e.g. "February 14, 2026", "ታኅሣሥ 14 ቀን 2019 ዓ.ም.".
 * Ethiopian dates and Afaan Oromoo are written here: browsers end an Ethiopian
 * date with "AM", and have no Afaan Oromoo at all (they answer in English).
 * With Ge'ez numerals chosen in Settings, the day and year are written in them.
 */
export function formatDate(
  date: Date,
  locale: Locale,
  formatting?: Partial<FormattingPreferences>,
): string {
  const text = longDate(date, locale, formatting)
  return formatting?.numberFormat === 'ethi' ? text.replace(/\d+/g, (digits) => toGeezNumeral(Number(digits))) : text
}

function longDate(date: Date, locale: Locale, formatting?: Partial<FormattingPreferences>): string {
  const day = { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
  if (Number.isFinite(day.year)) {
    if (formatting?.dateFormat === 'ethiopian') {
      const ec = gregorianToEthiopian(day)
      if (locale === 'am') return `${ETHIOPIAN_MONTHS_AM[ec.month - 1]} ${ec.day} ቀን ${ec.year} ዓ.ም.`
      return `${ETHIOPIAN_MONTHS_EN[ec.month - 1]} ${ec.day}, ${ec.year} ${locale === 'om' ? 'A.L.I.' : 'E.C.'}`
    }
    if (locale === 'om') return `${gregorianMonthName(day.month, 'om')} ${day.day}, ${day.year}`
  }
  try {
    return new Intl.DateTimeFormat(intlLocale(locale, formatting), {
      dateStyle: 'long',
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

const RELATIVE_UNITS_OM = { second: 'sekondii', minute: 'daqiiqaa', hour: "sa'aatii", day: 'guyyaa' } as const

/** Relative time in one unit; Afaan Oromoo is written here because browsers do not have it. */
function relative(value: number, unit: keyof typeof RELATIVE_UNITS_OM, locale: Locale): string {
  if (locale !== 'om') return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(value, unit)
  if (value === 0) return unit === 'day' ? "har'a" : 'amma'
  if (unit === 'day' && value === -1) return 'kaleessa'
  if (unit === 'day' && value === 1) return 'bor'
  return `${RELATIVE_UNITS_OM[unit]} ${Math.abs(value)} ${value < 0 ? 'dura' : 'booda'}`
}

/** Localized relative time, e.g. "2 hours ago" / "ከ2 ሰዓት በፊት" / "sa'aatii 2 dura". */
export function formatRelativeTime(value: Date | string, locale: Locale): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  const diff = date.getTime() - Date.now()
  try {
    const minutes = Math.round(diff / 60_000)
    if (Math.abs(minutes) < 1) return relative(Math.round(diff / 1000), 'second', locale)
    if (Math.abs(minutes) < 60) return relative(minutes, 'minute', locale)
    const hours = Math.round(diff / 3_600_000)
    if (Math.abs(hours) < 24) return relative(hours, 'hour', locale)
    return relative(Math.round(diff / 86_400_000), 'day', locale)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}
