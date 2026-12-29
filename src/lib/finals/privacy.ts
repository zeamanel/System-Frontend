import type { TemplateCategory } from '../repositories'

/** Kinds of document about one person: salary, health, family, schooling. */
const PERSONAL_CATEGORIES = new Set<TemplateCategory>(['employment_hr', 'personal_social', 'education', 'personal'])

/** Personal documents that sit in other categories. */
const PERSONAL_TYPES = new Set([
  'recommendation_letter',
  'visa_invitation_letter',
  'national_id_application',
  'bank_loan_application',
  'performance_feedback_letter',
  'sworn_affidavit_declaration',
  'last_will_and_testament',
  'spousal_property_consent',
  'marriage_property_contract',
  'divorce_settlement_agreement',
  'child_custody_maintenance',
  'succession_certificate_petition',
])

/**
 * Whether the document is of a kind that usually holds someone's private
 * details. Its text is then kept off the public verification page unless the
 * owner chooses to show it.
 */
export function isPersonalDocument(documentTypeId?: string | null, category?: TemplateCategory | null): boolean {
  return Boolean((category && PERSONAL_CATEGORIES.has(category)) || (documentTypeId && PERSONAL_TYPES.has(documentTypeId)))
}
