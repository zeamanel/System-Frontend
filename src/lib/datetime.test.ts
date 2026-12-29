import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toGeezNumeral } from './ethiopian/numerals'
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

describe("Ge'ez numerals", () => {
  it('writes the day and year of a date in them when chosen in Settings', () => {
    expect(formatDate(day, 'en', { ...ethiopian, numberFormat: 'ethi' })).toBe('Tahsas ፲፬, ፳፻፲፱ E.C.')
    expect(formatDate(day, 'en', { numberFormat: 'ethi' })).toBe('December ፳፫, ፳፻፳፮')
    expect(formatDate(day, 'en', { ...ethiopian, numberFormat: 'latn' })).toBe('Tahsas 14, 2019 E.C.')
  })

  it.each([
    [1, '፩'], [10, '፲'], [30, '፴'], [99, '፺፱'], [100, '፻'], [101, '፻፩'], [200, '፪፻'], [1000, '፲፻'], [1999, '፲፱፻፺፱'], [2000, '፳፻'],
    [0, '0'], [10000, '10000'], [1.5, '1.5'],
  ])('%s', (value, text) => expect(toGeezNumeral(value)).toBe(text))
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
