import './calculators.css'

import { Link } from 'react-router-dom'
import { env } from '../../config/env'
import { CALCULATOR_PAGES_PATH, CALCULATORS, calculatorPath } from '../../content/calculators/catalog'
import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import { localizedPath } from '../../seo/site'
import { InfoLayout } from '../info/InfoLayout'

/** The key prefix each calculator's strings live under. */
const PREFIX: Record<string, string> = {
  'salary-income-tax': 'calc.payroll',
  'withholding-tax': 'calc.withholding',
}

/** /calculators — the way in to the calculators, and what each one answers. */
export default function CalculatorIndexPage() {
  const { t, locale } = useI18n()
  return (
    <InfoLayout
      title={t('calc.index.pageTitle', { app: env.appName })}
      description={t('calc.index.description')}
      path={CALCULATOR_PAGES_PATH}
    >
      <div className="calc">
        <header>
          <h1 className="info-page__title">{t('calc.index.title')}</h1>
          <p className="info-page__lead">{t('calc.index.lead')}</p>
        </header>
        <ul className="calc-cards">
          {CALCULATORS.map((calculator) => {
            const prefix = PREFIX[calculator.slug]
            return (
              <li key={calculator.slug} className="info-card">
                <h2>
                  <Link to={localizedPath(calculatorPath(calculator.slug), locale)}>{t(`${prefix}.title` as MessageKey)}</Link>
                </h2>
                <p>{t(`${prefix}.description` as MessageKey)}</p>
                <p>
                  <Link to={localizedPath(calculatorPath(calculator.slug), locale)}>{t('calc.openCalculator')}</Link>
                </p>
              </li>
            )
          })}
        </ul>
        <section className="info-card">
          <h2>{t('calc.sources')}</h2>
          <p className="calc-note">{t('calc.disclaimer')}</p>
        </section>
      </div>
    </InfoLayout>
  )
}
