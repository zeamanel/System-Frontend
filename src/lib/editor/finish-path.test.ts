import { describe, expect, it } from 'vitest'
import { finishStep, missingAnswers } from './finish-path'

describe('the way to paper', () => {
  it('counts only required questions left empty, in the order they are asked', () => {
    const questions = [
      { id: 'a', required: true },
      { id: 'b', required: false },
      { id: 'c', required: true },
    ]
    expect(missingAnswers(questions, { a: '  ', c: '' })).toEqual(['a', 'c'])
    expect(missingAnswers(questions, { a: 'x', c: 'y' })).toEqual([])
  })

  it('asks for the instructions where there are no questions', () => {
    expect(missingAnswers([], {})).toEqual(['additional_instructions'])
    expect(missingAnswers([], { additional_instructions: 'A letter' })).toEqual([])
  })

  it('goes from answers to draft to check to print', () => {
    expect(finishStep({ hasContent: false, missing: 2, checked: false })).toBe('fill')
    expect(finishStep({ hasContent: false, missing: 0, checked: false })).toBe('draft')
    // Written by hand: the unanswered questions do not hold it back.
    expect(finishStep({ hasContent: true, missing: 2, checked: false })).toBe('check')
    expect(finishStep({ hasContent: true, missing: 0, checked: true })).toBe('print')
  })
})
