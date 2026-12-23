import en from '../../i18n/en.json'
import type { MessageKey } from '../../i18n'
import { regionDisplayName } from '../../lib/geo'
import type { TemplateSummary } from '../../lib/repositories'

const hasMessage = (key: string): key is MessageKey => Object.prototype.hasOwnProperty.call(en, key)

const ABBREVIATIONS = new Set(['vat', 'plc', 'cv', 'cso', 'id', 'ai'])

/** "vat_monthly_report" → "VAT monthly report": a readable name for a type that has none. */
export function humanizeType(id: string): string {
  const words = id
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
    .split(' ')
    .map((word) => (ABBREVIATIONS.has(word) ? word.toUpperCase() : word))
    .join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * A template's document type, language and region in words. The type is null
 * where the interface language has no name for it: an English word among
 * Amharic or Afaan Oromoo ones helps nobody, and the title says it already.
 */
export function templateTags(
  template: Pick<TemplateSummary, 'documentTypeId' | 'language' | 'region'>,
  locale: string,
  t: ((key: MessageKey) => string) | undefined,
): { documentType: string | null; language: string; region: string | null } {
  const typeKey = `templates.docType.${template.documentTypeId}`
  const languageKey = `language.${template.language}`
  return {
    documentType: t && hasMessage(typeKey) ? t(typeKey) : locale === 'en' ? humanizeType(template.documentTypeId) : null,
    language: t && hasMessage(languageKey) ? t(languageKey) : template.language.toUpperCase(),
    region: template.region ? regionDisplayName(template.region, locale) : null,
  }
}
