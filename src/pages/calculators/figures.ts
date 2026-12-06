import { env } from '../../config/env'
import { tForLocale } from '../../i18n'
import type { MessageKey } from '../../i18n'
import type { Locale } from '../../i18n/locales'
import { absoluteUrl, localizedPath } from '../../seo/site'

/** The calculators' non-rendering parts: reading a typed amount, and the page's structured data. */

export type CalculatorPrefix = 'calc.payroll' | 'calc.withholding'

/** Parse what the visitor typed: commas and spaces allowed, nothing negative. */
export function amountOf(raw: string): number {
  const value = Number(raw.replace(/[\s,]/g, ''))
  return Number.isFinite(value) && value > 0 ? value : 0
}

/**
 * schema.org for a calculator: what the page is (a free tool, so no sign-in is
 * implied) and the questions it answers, which is what gets quoted. Built
 * outside a component, so it reads the dictionary for the locale directly.
 */
export function calculatorJsonLd({
  locale,
  path,
  name,
  description,
  prefix,
  faqs,
}: {
  locale: Locale
  path: string
  name: string
  description: string
  prefix: CalculatorPrefix
  faqs: readonly number[]
}): Array<Record<string, unknown>> {
  const url = absoluteUrl(localizedPath(path, locale))
  const say = (key: string) => tForLocale(locale, key as MessageKey)
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name,
      description,
      url,
      inLanguage: locale,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'ETB' },
      publisher: { '@type': 'Organization', name: env.appName, url: absoluteUrl('/') },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: locale,
      mainEntity: faqs.map((n) => ({
        '@type': 'Question',
        name: say(`${prefix}.faq${n}q`),
        acceptedAnswer: { '@type': 'Answer', text: say(`${prefix}.faq${n}a`) },
      })),
    },
  ]
}
