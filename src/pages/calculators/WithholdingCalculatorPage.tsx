import './calculators.css'

import { useState } from 'react'
import { env } from '../../config/env'
import { CALCULATORS, calculatorPath } from '../../content/calculators/catalog'
import { useI18n } from '../../i18n'
import { withholding } from '../../lib/tax/ethiopia'
import { InfoLayout } from '../info/InfoLayout'
import { amountOf, calculatorJsonLd } from './figures'
import { Faq, Watch } from './page-parts'
import { Answer, Money, MoneyInput, RelatedTemplates, ResultRow } from './parts'

const whole = (value: number) => value.toLocaleString('en-US')

/**
 * /calculators/withholding-tax — the 3% withheld from a supplier payment, the
 * thresholds that decide whether anything is withheld at all, and the VAT a
 * government buyer keeps back. Starts on the example the page answers in words.
 */
export default function WithholdingCalculatorPage() {
  const { t, locale } = useI18n()
  const [amount, setAmount] = useState('50000')
  const [kind, setKind] = useState<'goods' | 'services'>('services')
  const [vatRegistered, setVatRegistered] = useState(false)
  const [governmentBuyer, setGovernmentBuyer] = useState(false)

  const result = withholding({ amount: amountOf(amount), kind, vatRegistered, governmentBuyer })
  const calculator = CALCULATORS[1]
  const path = calculatorPath(calculator.slug)
  const faqs = [1, 2, 3] as const

  return (
    <InfoLayout
      title={t('calc.withholding.pageTitle', { app: env.appName })}
      description={t('calc.withholding.description')}
      path={path}
      jsonLd={calculatorJsonLd({
        locale,
        path,
        name: t('calc.withholding.title'),
        description: t('calc.withholding.description'),
        prefix: 'calc.withholding',
        faqs,
      })}
    >
      <div className="calc">
        <header>
          <h1 className="info-page__title">{t('calc.withholding.title')}</h1>
          <Answer>{t('calc.withholding.answer')}</Answer>
        </header>

        <section className="info-card">
          <h2>{t('calc.withholding.inputsTitle')}</h2>
          <div className="calc__grid">
            <MoneyInput label={t('calc.withholding.amount')} value={amount} onChange={setAmount} />
            <fieldset className="calc__kind">
              <legend>{t('calc.withholding.kind')}</legend>
              {(['services', 'goods'] as const).map((option) => (
                <label key={option} className="calc__check">
                  <input type="radio" name="withholding-kind" value={option} checked={kind === option} onChange={() => setKind(option)} />
                  <span>{option === 'goods' ? t('calc.withholding.kindGoods') : t('calc.withholding.kindServices')}</span>
                </label>
              ))}
            </fieldset>
          </div>
          <label className="calc__check">
            <input type="checkbox" checked={vatRegistered} onChange={(event) => setVatRegistered(event.target.checked)} />
            <span>
              {t('calc.withholding.vatRegistered')}
              <span className="calc-result__note">{t('calc.withholding.vatHint')}</span>
            </span>
          </label>
          <label className="calc__check">
            <input type="checkbox" checked={governmentBuyer} onChange={(event) => setGovernmentBuyer(event.target.checked)} />
            <span>
              {t('calc.withholding.government')}
              <span className="calc-result__note">{t('calc.withholding.governmentHint')}</span>
            </span>
          </label>
        </section>

        <section className="info-card" aria-labelledby="calc-results">
          <h2 id="calc-results">{t('calc.withholding.resultsTitle')}</h2>
          <table className="calc-result">
            <tbody>
              <ResultRow label={t('calc.withholding.rowAmount')} value={<Money value={result.amount} />} />
              {vatRegistered ? (
                <>
                  <ResultRow label={t('calc.withholding.rowVat')} value={<Money value={result.vat} />} />
                  <ResultRow label={t('calc.withholding.rowInvoice')} value={<Money value={result.amount + result.vat} />} />
                </>
              ) : null}
              <ResultRow label={t('calc.withholding.rowWithheld')} value={<Money value={result.withheld} zeroDash />} />
              {governmentBuyer && vatRegistered ? (
                <ResultRow label={t('calc.withholding.rowVatWithheld')} value={<Money value={result.vatWithheld} />} />
              ) : null}
              <ResultRow label={t('calc.withholding.rowReceived')} value={<Money value={result.received} />} strong />
            </tbody>
          </table>
          {result.belowThreshold && result.amount > 0 ? (
            <p className="calc-note">
              {t('calc.withholding.below', {
                threshold: whole(result.threshold),
                kind: (kind === 'goods' ? t('calc.withholding.kindGoods') : t('calc.withholding.kindServices')).toLocaleLowerCase(locale),
              })}
            </p>
          ) : null}
        </section>

        <section className="info-card">
          <h2>{t('calc.withholding.thresholdsTitle')}</h2>
          <ul>
            <li>{t('calc.withholding.thresholdServices')}</li>
            <li>{t('calc.withholding.thresholdGoods')}</li>
          </ul>
          <p className="calc-note">{t('calc.withholding.thresholdNote')}</p>
        </section>

        <Watch prefix="calc.withholding" />
        <Faq prefix="calc.withholding" items={faqs} />
        <RelatedTemplates slugs={calculator.related} />

        <section className="info-card">
          <h2>{t('calc.sources')}</h2>
          <p>{t('calc.withholding.sources')}</p>
          <p className="calc-note">{t('calc.disclaimer')}</p>
        </section>
      </div>
    </InfoLayout>
  )
}
