import './calculators.css'

import { useState } from 'react'
import { env } from '../../config/env'
import { CALCULATORS, calculatorPath } from '../../content/calculators/catalog'
import { useI18n } from '../../i18n'
import { bandIndexFor, EMPLOYMENT_TAX_BANDS, payroll } from '../../lib/tax/ethiopia'
import { InfoLayout } from '../info/InfoLayout'
import { amountOf, calculatorJsonLd } from './figures'
import { Faq, Watch } from './page-parts'
import { Answer, Money, MoneyInput, RelatedTemplates, ResultRow } from './parts'

const whole = (value: number) => value.toLocaleString('en-US')

/**
 * /calculators/salary-income-tax — monthly employment income tax, pension and
 * net pay from the current bands, for a visitor with no account. The example
 * it starts with is the one the page answers in words, so the page as built
 * already shows a worked result.
 */
export default function PayrollCalculatorPage() {
  const { t, locale } = useI18n()
  const [basic, setBasic] = useState('10000')
  const [taxableAllowances, setTaxableAllowances] = useState('')
  const [otherAllowances, setOtherAllowances] = useState('')
  const [otherDeductions, setOtherDeductions] = useState('')
  const [pension, setPension] = useState(true)

  const result = payroll({
    basic: amountOf(basic),
    taxableAllowances: amountOf(taxableAllowances),
    otherAllowances: amountOf(otherAllowances),
    otherDeductions: amountOf(otherDeductions),
    pension,
  })
  const activeBand = result.taxable > 0 ? bandIndexFor(result.taxable) : -1
  const slug = CALCULATORS[0].slug
  const path = calculatorPath(slug)
  const faqs = [1, 2, 3] as const

  return (
    <InfoLayout
      title={t('calc.payroll.pageTitle', { app: env.appName })}
      description={t('calc.payroll.description')}
      path={path}
      jsonLd={calculatorJsonLd({ locale, path, name: t('calc.payroll.title'), description: t('calc.payroll.description'), prefix: 'calc.payroll', faqs })}
    >
      <div className="calc">
        <header>
          <h1 className="info-page__title">{t('calc.payroll.title')}</h1>
          <Answer>{t('calc.payroll.answer')}</Answer>
        </header>

        <section className="info-card">
          <h2>{t('calc.payroll.inputsTitle')}</h2>
          <div className="calc__grid">
            <MoneyInput label={t('calc.payroll.basic')} value={basic} onChange={setBasic} />
            <MoneyInput label={t('calc.payroll.taxable')} hint={t('calc.payroll.taxableHint')} value={taxableAllowances} onChange={setTaxableAllowances} />
            <MoneyInput label={t('calc.payroll.other')} hint={t('calc.payroll.otherHint')} value={otherAllowances} onChange={setOtherAllowances} />
            <MoneyInput label={t('calc.payroll.deductions')} hint={t('calc.payroll.deductionsHint')} value={otherDeductions} onChange={setOtherDeductions} />
          </div>
          <label className="calc__check">
            <input type="checkbox" checked={pension} onChange={(event) => setPension(event.target.checked)} />
            <span>
              {t('calc.payroll.pension')}
              <span className="calc-result__note">{t('calc.payroll.pensionHint')}</span>
            </span>
          </label>
        </section>

        <section className="info-card" aria-labelledby="calc-results">
          <h2 id="calc-results">{t('calc.payroll.resultsTitle')}</h2>
          <table className="calc-result">
            <tbody>
              <ResultRow label={t('calc.payroll.rowTaxable')} value={<Money value={result.taxable} />} />
              {result.otherAllowances > 0 ? <ResultRow label={t('calc.payroll.rowGross')} value={<Money value={result.gross} />} /> : null}
              <ResultRow label={t('calc.payroll.rowTax')} value={<Money value={result.incomeTax} />} />
              {pension ? <ResultRow label={t('calc.payroll.rowEmployeePension')} value={<Money value={result.employeePension} />} /> : null}
              {result.otherDeductions > 0 ? <ResultRow label={t('calc.payroll.rowDeductions')} value={<Money value={result.otherDeductions} />} /> : null}
              <ResultRow label={t('calc.payroll.rowNet')} value={<Money value={result.net} />} strong />
              {pension ? <ResultRow label={t('calc.payroll.rowEmployerPension')} value={<Money value={result.employerPension} />} /> : null}
              <ResultRow label={t('calc.payroll.rowEmployerCost')} value={<Money value={result.employerCost} />} />
            </tbody>
          </table>
        </section>

        <section className="info-card" aria-labelledby="calc-bands">
          <h2 id="calc-bands">{t('calc.payroll.bandsTitle')}</h2>
          <div className="info-table-wrap">
            <table className="info-table" aria-labelledby="calc-bands">
              <thead>
                <tr>
                  <th scope="col">{t('calc.payroll.bandsIncome')}</th>
                  <th scope="col">{t('calc.payroll.bandsRate')}</th>
                </tr>
              </thead>
              <tbody>
                {EMPLOYMENT_TAX_BANDS.map(([upper, rate], index) => {
                  const previous = index === 0 ? 0 : EMPLOYMENT_TAX_BANDS[index - 1][0]
                  const range =
                    index === 0
                      ? t('calc.payroll.bandFirst', { upper: whole(upper) })
                      : Number.isFinite(upper)
                        ? t('calc.payroll.bandRange', { lower: whole(previous + 1), upper: whole(upper) })
                        : t('calc.payroll.bandLast', { lower: whole(previous) })
                  return (
                    <tr key={rate} className={index === activeBand ? 'calc-band--active' : undefined}>
                      <th scope="row">
                        {range}
                        {index === activeBand ? <span className="calc-result__note">{t('calc.payroll.bandThis')}</span> : null}
                      </th>
                      <td>{rate}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <Watch prefix="calc.payroll" />
        <Faq prefix="calc.payroll" items={faqs} />
        <RelatedTemplates slugs={CALCULATORS[0].related} />

        <section className="info-card">
          <h2>{t('calc.sources')}</h2>
          <p>{t('calc.payroll.sources')}</p>
          <p className="calc-note">{t('calc.disclaimer')}</p>
        </section>
      </div>
    </InfoLayout>
  )
}
