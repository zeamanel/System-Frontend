import { describe, expect, it } from 'vitest'
import { tForLocale } from '../../i18n/translate'
import type { MessageKey } from '../../i18n'
import { templateTags } from './template-tags'

const tags = (documentTypeId: string, locale: 'en' | 'am' | 'om') =>
  templateTags({ documentTypeId, language: 'om', region: undefined }, locale, (key: MessageKey) => tForLocale(locale, key))

describe('template tags', () => {
  it('names the type and the language in words', () => {
    expect(tags('contract', 'en')).toEqual({ documentType: 'Contract & agreement', language: 'Afaan Oromoo', region: null })
    expect(tags('vat_monthly_report', 'en').documentType).toBe('VAT monthly report')
  })

  it('leaves out a type that has no name in the interface language', () => {
    expect(tags('contract', 'am').documentType).toBe(tForLocale('am', 'templates.docType.contract'))
    expect(tags('vat_monthly_report', 'am').documentType).toBeNull()
    expect(tags('vat_monthly_report', 'om').documentType).toBeNull()
  })
})
