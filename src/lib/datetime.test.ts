import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatDate, formatRelativeTime } from './datetime'

const day = new Date(2026, 11, 23, 12)
const ethiopian = { dateFormat: 'ethiopian' } as const

describe('dates in each interface language', () => {
  it('ends Ethiopian dates in ዓ.ም., A.L.I. or E.C., never AM', () => {
    expect(formatDate(day, 'am', ethiopian)).toBe('ታኅሣሥ 14 ቀን 2019 ዓ.ም.')
    expect(formatDate(day, 'om', ethiopian)).toBe('Tahsas 14, 2019 A.L.I.')
    expect(formatDate(day, 'en', ethiopian)).toBe('Tahsas 14, 2019 E.C.')
  })

  it('writes Gregorian dates with Afaan Oromoo month names', () => {
    expect(formatDate(day, 'om')).toBe('Muddee 23, 2026')
    expect(formatDate(day, 'en')).toBe('December 23, 2026')
  })
})

describe('relative time in Afaan Oromoo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(day)
  })
  afterEach(() => vi.useRealTimers())

  it.each([
    [0, 'amma'],
    [-5 * 60_000, 'daqiiqaa 5 dura'],
    [-2 * 3_600_000, "sa'aatii 2 dura"],
    [-24 * 3_600_000, 'kaleessa'],
    [-3 * 86_400_000, 'guyyaa 3 dura'],
    [2 * 86_400_000, 'guyyaa 2 booda'],
  ])('%i ms away', (offset, text) => {
    expect(formatRelativeTime(new Date(day.getTime() + offset), 'om')).toBe(text)
  })
})
