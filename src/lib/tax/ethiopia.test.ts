import { describe, expect, it } from 'vitest'
import { employmentTax, payroll, withholding } from './ethiopia'

describe('Ethiopian employment income tax', () => {
  // The same worked examples the backend pins (system-backend: derived.test.ts).
  it('matches the backend band for band', () => {
    expect(employmentTax(2_000)).toBe(0)
    expect(employmentTax(3_000)).toBe(150)
    expect(employmentTax(5_000)).toBe(500)
    expect(employmentTax(8_000)).toBe(1_150)
    expect(employmentTax(12_000)).toBe(2_250)
    expect(employmentTax(20_000)).toBe(4_950)
    expect(employmentTax(0)).toBe(0)
    expect(employmentTax(-5)).toBe(0)
  })

  it('works a payslip the way the payroll sheet does', () => {
    expect(payroll({ basic: 12_000, taxableAllowances: 1_000, otherAllowances: 600, otherDeductions: 500 })).toMatchObject({
      taxable: 13_000,
      gross: 13_600,
      incomeTax: 2_550,
      employeePension: 840,
      employerPension: 1_320,
      net: 9_710,
      employerCost: 14_920,
    })
    expect(payroll({ basic: 5_000, pension: false })).toMatchObject({ incomeTax: 500, employeePension: 0, net: 4_500 })
  })
})

describe('withholding on a payment', () => {
  it('withholds 3% only at or above the threshold for that kind', () => {
    expect(withholding({ amount: 50_000, kind: 'services' })).toMatchObject({ rate: 3, withheld: 1_500, net: 48_500, belowThreshold: false })
    expect(withholding({ amount: 8_000, kind: 'services' })).toMatchObject({ rate: 0, withheld: 0, belowThreshold: true })
    expect(withholding({ amount: 15_000, kind: 'goods' })).toMatchObject({ withheld: 0, belowThreshold: true, threshold: 20_000 })
    expect(withholding({ amount: 20_000, kind: 'goods' })).toMatchObject({ withheld: 600, belowThreshold: false })
  })

  it('shows what a VAT-registered supplier receives, and what a government buyer holds back', () => {
    const plain = withholding({ amount: 100_000, kind: 'services', vatRegistered: true })
    expect(plain).toMatchObject({ vat: 15_000, vatWithheld: 0, withheld: 3_000, received: 112_000 })
    const government = withholding({ amount: 100_000, kind: 'services', vatRegistered: true, governmentBuyer: true })
    expect(government).toMatchObject({ vat: 15_000, vatWithheld: 7_500, received: 104_500 })
  })
})
