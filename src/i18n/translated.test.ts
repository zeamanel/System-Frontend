import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '../lib/languages'
import am from './am.json'
import en from './en.json'
import om from './om.json'

/** The same in every language: names, abbreviations and each language's own name. */
const SAME_EVERYWHERE = new Set([
  'language.en',
  'language.am',
  'language.om',
  'nav.telegramShort',
  'telegramLink.title',
  'organization.tin',
  'customers.tin',
  'data.field.tin',
  'editor.askAiShort',
  'fileUpload.kind.csv',
  'fileUpload.kind.pdf_text',
  'fileUpload.kind.docx',
])

/** These name the law by its number and year, in the form each language uses; the code passes both. */
const OWN_PLACEHOLDERS = new Set(['check.issue.LAW_REPEALED', 'check.issue.LAW_YEAR_MISMATCH'])

const source = en as Record<string, string>
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()

describe.each([
  ['am', am as Record<string, string>],
  ['om', om as Record<string, string>],
])('%s interface text', (code, messages) => {
  it('has no text left in English', () => {
    const untranslated = Object.keys(source).filter(
      (key) => messages[key] === source[key] && !SAME_EVERYWHERE.has(key),
    )
    expect(untranslated).toEqual([])
    expect(LANGUAGES[code as 'am' | 'om'].uiTranslated).toBe(true)
  })

  it('keeps every {placeholder} of the English text', () => {
    const broken = Object.keys(source).filter(
      (key) =>
        !OWN_PLACEHOLDERS.has(key) && placeholders(messages[key]).join() !== placeholders(source[key]).join(),
    )
    expect(broken).toEqual([])
  })

  it('calls each language by its own name', () => {
    expect([messages['language.en'], messages['language.am'], messages['language.om']]).toEqual([
      'English',
      'አማርኛ',
      'Afaan Oromoo',
    ])
  })
})

describe('Amharic wording', () => {
  it('uses one word for template (አብነት); ናሙና is a sample', () => {
    const samples = Object.keys(am).filter((key) => (am as Record<string, string>)[key].includes('ናሙና'))
    expect(samples).toEqual(['login.devNote', 'samples.dialogTitle', 'samples.note'])
  })
})
