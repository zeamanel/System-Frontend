import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CALCULATORS, calculatorPath } from '../../content/calculators/catalog'
import { I18nProvider, loadLocale } from '../../i18n'
import { PreferencesProvider } from '../../preferences'
import { PRERENDERED_PATHS, sitemapXml } from '../../prerender/pages'
import { SessionContext, type SessionContextValue } from '../../session/context'
import CalculatorIndexPage from './CalculatorIndexPage'
import PayrollCalculatorPage from './PayrollCalculatorPage'
import WithholdingCalculatorPage from './WithholdingCalculatorPage'

const visitor: SessionContextValue = {
  state: { status: 'anonymous' },
  user: null,
  isAdmin: false,
  signIn: () => Promise.reject(new Error()),
  signOut: () => Promise.resolve(),
}

function show(page: ReactElement, locale: 'en' | 'am' | 'om' = 'en', path = '/') {
  return render(
    <SessionContext.Provider value={visitor}>
      <PreferencesProvider>
        <I18nProvider initialLocale={locale}>
          <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
        </I18nProvider>
      </PreferencesProvider>
    </SessionContext.Provider>,
  )
}

/** The value shown beside a row label in a results table. */
function row(label: string): string {
  const cells = screen.getByRole('rowheader', { name: new RegExp(`^${label}`) }).closest('tr')
  return cells?.querySelector('td')?.textContent?.trim() ?? ''
}

describe('salary income tax calculator', () => {
  it('answers the salary it starts with, so the built page shows a worked result', () => {
    show(<PayrollCalculatorPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Salary income tax calculator')
    // 10,000 birr: nothing, 300, 600, 750 — the figure the page's own FAQ gives.
    expect(row('Income tax')).toBe('1,650.00 birr')
    expect(row('Employee pension')).toBe('700.00 birr')
    expect(row('Net pay')).toBe('7,650.00 birr')
    expect(row('Employer pension')).toBe('1,100.00 birr')
    expect(screen.getByText(/1,650 birr of income tax/)).toBeInTheDocument()
  })

  it('recalculates as the salary and allowances are typed', async () => {
    const user = userEvent.setup()
    show(<PayrollCalculatorPage />)
    const basic = screen.getByLabelText(/Basic salary per month/)
    await user.clear(basic)
    await user.type(basic, '12000')
    await user.type(screen.getByLabelText(/Taxable allowances/), '1,000')

    expect(row('Taxable income')).toBe('13,000.00 birr')
    expect(row('Income tax')).toBe('2,550.00 birr')
    // Pension is on basic salary only: 7% of 12,000, not of 13,000.
    expect(row('Employee pension')).toBe('840.00 birr')
  })

  it('leaves out the pension rows when no scheme applies', async () => {
    const user = userEvent.setup()
    show(<PayrollCalculatorPage />)
    await user.click(screen.getByRole('checkbox', { name: /Pension applies/ }))

    expect(screen.queryByRole('rowheader', { name: /Employee pension/ })).not.toBeInTheDocument()
    expect(row('Net pay')).toBe('8,350.00 birr')
  })

  it('marks the band the salary falls in', () => {
    show(<PayrollCalculatorPage />)
    const bands = screen.getByRole('table', { name: /Monthly income tax bands/ })
    const active = within(bands).getByRole('rowheader', { name: /this salary/ })
    // 10,000 is the top of the 25% band.
    expect(active).toHaveTextContent('7,001 to 10,000 birr')
    expect(active.closest('tr')?.querySelector('td')?.textContent).toBe('25%')
  })

  it('cites the laws the rates come from, and says it is not advice', () => {
    show(<PayrollCalculatorPage />)
    expect(screen.getByText(/979\/2016/)).toHaveTextContent('1395/2025')
    expect(screen.getByText(/715\/2011/)).toHaveTextContent('714/2011')
    expect(screen.getByText(/not tax advice/)).toBeInTheDocument()
  })

  it('offers the templates that use the figures', () => {
    show(<PayrollCalculatorPage />)
    expect(screen.getByRole('link', { name: 'Monthly Payroll Sheet' })).toHaveAttribute('href', '/document-templates/monthly-payroll-sheet')
  })
})

describe('withholding tax calculator', () => {
  it('withholds 3% of the payment it starts with', () => {
    show(<WithholdingCalculatorPage />)
    expect(row('Withheld at 3%')).toBe('1,500.00 birr')
    expect(row('Paid to the supplier')).toBe('48,500.00 birr')
  })

  it('withholds nothing below the threshold, and says which threshold', async () => {
    const user = userEvent.setup()
    show(<WithholdingCalculatorPage />)
    const amount = screen.getByLabelText(/Payment before VAT/)
    await user.clear(amount)
    await user.type(amount, '8000')

    expect(screen.getByText(/below the 10,000 birr threshold for services/)).toBeInTheDocument()
    expect(row('Paid to the supplier')).toBe('8,000.00 birr')

    // Goods carry a higher threshold, so 8,000 is still below it.
    await user.click(screen.getByRole('radio', { name: 'Goods' }))
    expect(screen.getByText(/below the 20,000 birr threshold for goods/)).toBeInTheDocument()
  })

  it('shows what a government buyer holds back of the VAT', async () => {
    const user = userEvent.setup()
    show(<WithholdingCalculatorPage />)
    const amount = screen.getByLabelText(/Payment before VAT/)
    await user.clear(amount)
    await user.type(amount, '100000')
    await user.click(screen.getByRole('checkbox', { name: /Supplier charges VAT/ }))

    expect(row('VAT at 15%')).toBe('15,000.00 birr')
    expect(row('Paid to the supplier')).toBe('112,000.00 birr')

    await user.click(screen.getByRole('checkbox', { name: /The buyer is a government body/ }))
    expect(row('VAT withheld by the buyer')).toBe('7,500.00 birr')
    expect(row('Paid to the supplier')).toBe('104,500.00 birr')
  })

  it('says plainly that 2% is out of date', () => {
    show(<WithholdingCalculatorPage />)
    expect(screen.getByText(/quoting 2% is out of date/)).toBeInTheDocument()
  })

  it('offers the receipt the buyer has to issue', () => {
    show(<WithholdingCalculatorPage />)
    expect(screen.getByRole('link', { name: 'Withholding Tax Receipt' })).toHaveAttribute('href', '/document-templates/withholding-tax-receipt')
  })
})

describe('the calculator pages as pages', () => {
  it('say their title, description and the questions they answer', () => {
    show(<PayrollCalculatorPage />)
    expect(document.title).toBe('Ethiopian salary income tax calculator — SenedDesk')
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('7% employee pension')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://seneddesk.com/calculators/salary-income-tax')
    const data = [...document.querySelectorAll('script[type="application/ld+json"]')].map((tag) => tag.textContent ?? '').join('')
    expect(data).toContain('"WebApplication"')
    expect(data).toContain('"FAQPage"')
    expect(data).toContain('How much tax is paid on a 10,000 birr salary in Ethiopia?')
  })

  it('are listed from the index page, in the reader’s language', async () => {
    await loadLocale('am')
    show(<CalculatorIndexPage />, 'am', '/am/calculators')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('የኢትዮጵያ ታክስ ማስያዎች')
    expect(screen.getByRole('link', { name: 'የደመወዝ ግብር ማስያ' })).toHaveAttribute('href', '/am/calculators/salary-income-tax')
    expect(screen.getByRole('link', { name: 'የቅድመ ግብር ማስያ' })).toHaveAttribute('href', '/am/calculators/withholding-tax')
  })

  it('are built as HTML and listed in the sitemap', () => {
    const sitemap = sitemapXml()
    for (const calculator of CALCULATORS) {
      const path = calculatorPath(calculator.slug)
      expect(PRERENDERED_PATHS).toContain(path)
      for (const prefix of ['', '/am', '/om']) {
        expect(sitemap).toContain(`<loc>https://seneddesk.com${prefix}${path}</loc>`)
      }
    }
    expect(PRERENDERED_PATHS).toContain('/calculators')
  })
})
