const ONES = ['', '፩', '፪', '፫', '፬', '፭', '፮', '፯', '፰', '፱']
const TENS = ['', '፲', '፳', '፴', '፵', '፶', '፷', '፸', '፹', '፺']

/**
 * A whole number in Ge'ez numerals: 14 → ፲፬, 2019 → ፳፻፲፱. There is no zero:
 * 0, negative numbers, fractions and anything above 9,999 stay as they are
 * (this is for the day and year of a date, never for money).
 */
export function toGeezNumeral(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 9999) return String(value)
  const pair = (n: number): string => TENS[Math.floor(n / 10)] + ONES[n % 10]
  const hundreds = Math.floor(value / 100)
  // One hundred is ፻, not ፩፻.
  return (hundreds > 0 ? `${hundreds === 1 ? '' : pair(hundreds)}፻` : '') + pair(value % 100)
}
