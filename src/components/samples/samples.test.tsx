import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { findPublicTemplate } from '../../content/templates/catalog'
import { findSample, SAMPLES, SAMPLE_SLUGS } from '../../content/samples'
import { I18nProvider } from '../../i18n'
import { LOCALES } from '../../i18n/locales'
import { SamplePage } from './SamplePage'

describe('sample documents', () => {
  it('belong to public templates and have the same parts in every language', () => {
    const shape = (locale: (typeof LOCALES)[number], slug: (typeof SAMPLE_SLUGS)[number]) =>
      SAMPLES[locale][slug].body.map((block) => {
        const [kind, value] = Object.entries(block)[0]
        if (kind === 'table') return `table ${value.head.length}x${value.rows.length}`
        return Array.isArray(value) ? `${kind} ${value.length}` : kind
      })
    for (const slug of SAMPLE_SLUGS) {
      expect(findPublicTemplate(slug), slug).not.toBeNull()
      for (const locale of LOCALES) expect(shape(locale, slug), `${locale} ${slug}`).toEqual(shape('en', slug))
    }
    expect(findSample('en', 'leave-request')).toBeNull()
  })

  it('has totals that add up', () => {
    const amount = (text: string) => Number(text.replace(/,/g, ''))
    for (const locale of LOCALES) {
      const table = (slug: (typeof SAMPLE_SLUGS)[number]) => {
        const tables = SAMPLES[locale][slug].body.flatMap((block) => ('table' in block && block.table.numeric ? [block.table] : []))
        return tables[0].rows.map((row) => row.slice(1).map(amount))
      }
      const invoice = table('proforma-invoice')
      const [subtotal, vat, total] = invoice.slice(-3).map((row) => row[2])
      const items = invoice.slice(0, -3)
      for (const [quantity, price, sum] of items) expect(quantity * price).toBe(sum)
      expect(items.reduce((sum, row) => sum + row[2], 0)).toBe(subtotal)
      expect(vat).toBe(subtotal * 0.15)
      expect(total).toBe(subtotal + vat)
      for (const slug of ['loan-agreement', 'operational-status-report'] as const) {
        const rows = table(slug).map((row) => row[0])
        expect(rows.slice(0, -1).reduce((a, b) => a + b, 0)).toBe(rows.at(-1))
      }
    }
  })

  it('opens in a larger view that says it is made up', () => {
    render(
      <I18nProvider initialLocale="en">
        <SamplePage sample={SAMPLES.en['loan-agreement']} />
      </I18nProvider>,
    )
    expect(screen.queryByText(/made-up names/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /View larger.*Money loan agreement/ }))
    expect(screen.getByRole('dialog', { name: 'Sample document' })).toHaveTextContent(/made-up names/)
  })
})
