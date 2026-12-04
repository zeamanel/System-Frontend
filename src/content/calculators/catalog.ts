/**
 * The public calculators. Each one answers a question people actually search
 * for, shows the figures it used, and links to the templates that put the
 * result into a document.
 */
export const CALCULATOR_PAGES_PATH = '/calculators'

export interface PublicCalculator {
  slug: 'salary-income-tax' | 'withholding-tax'
  /** Template slugs in the public catalogue that use this calculation. */
  related: readonly string[]
}

export const CALCULATORS: readonly PublicCalculator[] = [
  {
    slug: 'salary-income-tax',
    related: ['monthly-payroll-sheet', 'employment-contract', 'salary-confirmation-letter'],
  },
  {
    slug: 'withholding-tax',
    related: ['withholding-tax-receipt', 'payment-receipt', 'vat-return-worksheet', 'monthly-vat-report'],
  },
]

export const calculatorPath = (slug: string): string => `${CALCULATOR_PAGES_PATH}/${slug}`
