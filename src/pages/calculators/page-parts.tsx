import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import type { CalculatorPrefix } from './figures'

/** What every calculator page ends with: the corrections, and the questions in words. */

/** The three corrections — the part of the page that is worth citing. */
export function Watch({ prefix }: { prefix: CalculatorPrefix }) {
  const { t } = useI18n()
  return (
    <section className="info-card" aria-labelledby="calc-watch">
      <h2 id="calc-watch">{t('calc.watchTitle')}</h2>
      <ul>
        {([1, 2, 3] as const).map((n) => (
          <li key={n}>{t(`${prefix}.watch${n}` as MessageKey)}</li>
        ))}
      </ul>
    </section>
  )
}

/** The questions, in the page text as well as in its structured data. */
export function Faq({ prefix, items }: { prefix: CalculatorPrefix; items: readonly number[] }) {
  const { t } = useI18n()
  return (
    <section className="info-card" aria-labelledby="calc-faq">
      <h2 id="calc-faq">{t('info.nav.faq')}</h2>
      {items.map((n) => (
        <div key={n}>
          <h3 className="calc-faq__q">{t(`${prefix}.faq${n}q` as MessageKey)}</h3>
          <p className="calc-faq__a">{t(`${prefix}.faq${n}a` as MessageKey)}</p>
        </div>
      ))}
    </section>
  )
}
