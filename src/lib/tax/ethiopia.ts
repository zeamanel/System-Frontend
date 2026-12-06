/**
 * Ethiopian employment income tax, pension and withholding, computed in the
 * browser so the public calculators work for a visitor who is not signed in
 * and without a round trip.
 *
 * These rates are a copy of the backend's (system-backend:
 * src/lib/generation/derived.ts). Changing one means changing both, and both
 * sides pin the same worked examples in their tests. The rates come from
 * published summaries of the 2025 amendment rather than the gazette text, so
 * every page that shows them also says they should be confirmed — see
 * docs/LEGAL-SOURCES.md in the backend.
 */

/** Monthly employment income tax bands: [upper bound in birr, rate %]. Proclamation No. 979/2016 as amended by No. 1395/2025. */
export const EMPLOYMENT_TAX_BANDS: ReadonlyArray<readonly [number, number]> = [
  [2_000, 0],
  [4_000, 15],
  [7_000, 20],
  [10_000, 25],
  [14_000, 30],
  [Number.POSITIVE_INFINITY, 35],
]

/** Pension on basic salary: Proclamations No. 715/2011 (private) and No. 714/2011 (public). */
export const EMPLOYEE_PENSION_PERCENT = 7
export const EMPLOYER_PENSION_PERCENT = 11

/** Withholding on domestic payments: Proclamation No. 1395/2025. */
export const WITHHOLDING_PERCENT = 3
export const WITHHOLDING_THRESHOLD_GOODS = 20_000
export const WITHHOLDING_THRESHOLD_SERVICES = 10_000
/** VAT, and the share a government buyer withholds (Proclamation No. 1341/2024). */
export const VAT_PERCENT = 15
export const GOVERNMENT_VAT_WITHHOLDING_PERCENT = 50

const round2 = (value: number) => Math.round(value * 100) / 100

/** Monthly income tax on taxable employment income, band by band. */
export function employmentTax(taxable: number): number {
  if (!Number.isFinite(taxable) || taxable <= 0) return 0
  let lower = 0
  let tax = 0
  for (const [upper, rate] of EMPLOYMENT_TAX_BANDS) {
    if (taxable > lower) tax += ((Math.min(taxable, upper) - lower) * rate) / 100
    lower = upper
  }
  return round2(tax)
}

/** The band a salary falls in, for showing which row applies. */
export function bandIndexFor(taxable: number): number {
  return EMPLOYMENT_TAX_BANDS.findIndex(([upper]) => taxable <= upper)
}

export interface PayrollResult {
  basic: number
  taxableAllowances: number
  otherAllowances: number
  taxable: number
  gross: number
  incomeTax: number
  employeePension: number
  employerPension: number
  otherDeductions: number
  net: number
  /** What the employer pays in total: gross plus its pension share. */
  employerCost: number
}

export interface PayrollInput {
  basic: number
  taxableAllowances?: number
  otherAllowances?: number
  otherDeductions?: number
  pension?: boolean
}

export function payroll(input: PayrollInput): PayrollResult {
  const basic = Math.max(0, input.basic || 0)
  const taxableAllowances = Math.max(0, input.taxableAllowances || 0)
  const otherAllowances = Math.max(0, input.otherAllowances || 0)
  const otherDeductions = Math.max(0, input.otherDeductions || 0)
  const pension = input.pension !== false
  const taxable = round2(basic + taxableAllowances)
  const gross = round2(taxable + otherAllowances)
  const incomeTax = employmentTax(taxable)
  const employeePension = pension ? round2((basic * EMPLOYEE_PENSION_PERCENT) / 100) : 0
  const employerPension = pension ? round2((basic * EMPLOYER_PENSION_PERCENT) / 100) : 0
  return {
    basic,
    taxableAllowances,
    otherAllowances,
    taxable,
    gross,
    incomeTax,
    employeePension,
    employerPension,
    otherDeductions,
    net: round2(gross - incomeTax - employeePension - otherDeductions),
    employerCost: round2(gross + employerPension),
  }
}

export interface WithholdingResult {
  amount: number
  kind: 'goods' | 'services'
  rate: number
  threshold: number
  belowThreshold: boolean
  withheld: number
  net: number
  vat: number
  /** What a government buyer withholds of the VAT. */
  vatWithheld: number
  /** Cash the supplier actually receives. */
  received: number
}

export interface WithholdingInput {
  amount: number
  kind?: 'goods' | 'services'
  vatRegistered?: boolean
  governmentBuyer?: boolean
}

export function withholding(input: WithholdingInput): WithholdingResult {
  const amount = Math.max(0, input.amount || 0)
  const kind = input.kind ?? 'services'
  const threshold = kind === 'goods' ? WITHHOLDING_THRESHOLD_GOODS : WITHHOLDING_THRESHOLD_SERVICES
  const belowThreshold = amount < threshold
  // Below the threshold nothing is withheld, which is the point of the threshold.
  const withheld = belowThreshold ? 0 : round2((amount * WITHHOLDING_PERCENT) / 100)
  const vat = input.vatRegistered ? round2((amount * VAT_PERCENT) / 100) : 0
  const vatWithheld = input.governmentBuyer ? round2((vat * GOVERNMENT_VAT_WITHHOLDING_PERCENT) / 100) : 0
  return {
    amount,
    kind,
    rate: belowThreshold ? 0 : WITHHOLDING_PERCENT,
    threshold,
    belowThreshold,
    withheld,
    net: round2(amount - withheld),
    vat,
    vatWithheld,
    received: round2(amount + vat - withheld - vatWithheld),
  }
}

/** 1234.5 → "1,234.50" */
export function birr(value: number): string {
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
