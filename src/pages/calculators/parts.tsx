import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Input } from '../../components/ui'
import { templateName } from '../../content/templates/names'
import { templatePath } from '../../content/templates/paths'
import { useI18n } from '../../i18n'
import { birr } from '../../lib/tax/ethiopia'
import { localizedPath } from '../../seo/site'

/**
 * Pieces the calculator pages share: the plain answer at the top (what an
 * answer engine quotes), a money input, the result rows, and the links to the
 * templates that put the number into a document.
 */

/** The one-paragraph answer, first thing on the page and first thing a crawler reads. */
export function Answer({ children }: { children: ReactNode }) {
  return <p className="calc__answer">{children}</p>
}

/** A birr amount the visitor types. Empty means zero, and nothing is ever negative. */
export function MoneyInput({
  label,
  hint,
  value,
  onChange,
}: {
  label: string
  hint?: string
  value: string
  onChange: (next: string) => void
}) {
  return (
    <Input
      label={label}
      hint={hint}
      // Shown under the box rather than behind an ⓘ: the explanation is part of
      // the answer, so it belongs in the page a crawler reads, and the ⓘ relies
      // on a layout effect that does nothing while the page is being built.
      hintMode="always"
      inputMode="decimal"
      // A plain text box, so a typed thousands separator or a stray letter is
      // simply ignored rather than silently emptying a number input.
      value={value}
      onChange={(event) => onChange(event.target.value)}
      autoComplete="off"
      spellCheck={false}
    />
  )
}

/** "12,345.67" with its currency, or a dash when there is nothing to show. */
export function Money({ value, zeroDash = false }: { value: number; zeroDash?: boolean }) {
  const { t } = useI18n()
  if (zeroDash && value === 0) return <span aria-hidden="true">—</span>
  return <>{t('calc.birr', { amount: birr(value) })}</>
}

export function ResultRow({
  label,
  value,
  strong = false,
  note,
}: {
  label: string
  value: ReactNode
  strong?: boolean
  note?: string
}) {
  return (
    <tr className={strong ? 'calc-result__row calc-result__row--total' : 'calc-result__row'}>
      <th scope="row">
        {label}
        {note ? <span className="calc-result__note">{note}</span> : null}
      </th>
      <td>{value}</td>
    </tr>
  )
}

/** The templates that use this calculation — the reason to come across from a chat answer. */
export function RelatedTemplates({ slugs }: { slugs: readonly string[] }) {
  const { t, locale } = useI18n()
  const templates = slugs.map((slug) => ({ slug, name: templateName(slug, locale) })).filter((template) => template.name !== null)
  if (templates.length === 0) return null
  return (
    <section className="info-card" aria-labelledby="calc-related">
      <h2 id="calc-related">{t('calc.useIt')}</h2>
      <p>{t('calc.useItText')}</p>
      <ul className="calc-related">
        {templates.map((template) => (
          <li key={template.slug}>
            <Link to={localizedPath(templatePath(template.slug), locale)}>{template.name}</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
