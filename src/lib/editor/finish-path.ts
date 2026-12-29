import type { TemplateQuestion } from '../repositories'

/**
 * The way from an empty page to paper: answer the questions, let the draft be
 * written, check it, print or share it. The editor always offers the one next
 * step (see FinishBar).
 */
export const FINISH_STEPS = ['fill', 'draft', 'check', 'print'] as const
export type FinishStep = (typeof FINISH_STEPS)[number]

/** The free-text instructions: with no questions ("Write anything") they are the whole form. */
export const ADDITIONAL_INSTRUCTIONS_FIELD_ID = 'additional_instructions'

const isEmpty = (answers: Record<string, string>, id: string): boolean => !(answers[id] ?? '').trim()

/** The fields that must be filled before a draft can be written, in the order they are asked. */
export function missingAnswers(
  questions: ReadonlyArray<Pick<TemplateQuestion, 'id' | 'required'>>,
  answers: Record<string, string>,
): string[] {
  if (questions.length === 0) {
    return isEmpty(answers, ADDITIONAL_INSTRUCTIONS_FIELD_ID) ? [ADDITIONAL_INSTRUCTIONS_FIELD_ID] : []
  }
  return questions.filter((question) => question.required && isEmpty(answers, question.id)).map((question) => question.id)
}

export interface FinishState {
  hasContent: boolean
  missing: number
  /** The text on the page, exactly as it is now, was checked and nothing would show on paper. */
  checked: boolean
}

export function finishStep({ hasContent, missing, checked }: FinishState): FinishStep {
  // A page written or imported by hand needs no answers.
  if (!hasContent) return missing > 0 ? 'fill' : 'draft'
  return checked ? 'print' : 'check'
}
