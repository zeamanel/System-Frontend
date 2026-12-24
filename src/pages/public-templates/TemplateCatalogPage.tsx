import './public-templates.css'

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SearchInput } from '../../components/ui'
import { env } from '../../config/env'
import { useTemplateList } from '../../content/templates/pages'
import { TEMPLATE_PAGES_PATH, templatePath } from '../../content/templates/paths'
import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import { createSearchMatcher } from '../../lib/search/text'
import { absoluteUrl, localizedPath } from '../../seo/site'
import { InfoLayout } from '../info/InfoLayout'

/** On a phone a category starts with this many templates (the CSS hides the rest until "Show all"). */
const SHORT_LIST = 5

/** /document-templates: every public template, by category, each linking to its own page. */
export default function TemplateCatalogPage() {
  const { t, locale } = useI18n()
  const app = env.appName
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const matches = useMemo(() => createSearchMatcher(query), [query])
  const allGroups = useTemplateList(locale)
  // Titles in every language: an English word finds the template on the Amharic page too.
  const groups = useMemo(
    () =>
      matches
        ? allGroups
            .map((group) => ({
              ...group,
              templates: group.templates.filter((template) => matches(...Object.values(template.title), template.description)),
            }))
            .filter((group) => group.templates.length > 0)
        : allGroups,
    [allGroups, matches],
  )
  const found = groups.reduce((sum, group) => sum + group.templates.length, 0)
  const templates = allGroups.flatMap((group) => group.templates)
  const count = templates.length

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: t('publicTemplates.title'),
      inLanguage: locale,
      url: absoluteUrl(localizedPath(TEMPLATE_PAGES_PATH, locale)),
      hasPart: templates.map((template) => ({
        '@type': 'WebPage',
        name: template.title[locale],
        url: absoluteUrl(localizedPath(templatePath(template.slug), locale)),
      })),
    },
  ]

  return (
    <InfoLayout
      title={t('publicTemplates.pageTitle', { app })}
      description={t('publicTemplates.description', { app, count })}
      path={TEMPLATE_PAGES_PATH}
      jsonLd={jsonLd}
    >
      <article className="ptpl">
        <header className="ptpl__header">
          <h1 className="info-page__title">{t('publicTemplates.title')}</h1>
          <p className="info-page__lead">{t('publicTemplates.lead', { app })}</p>
          <div className="ptpl__search">
            <SearchInput
              id="template-search"
              value={query}
              onChange={setQuery}
              placeholder={t('templates.searchPlaceholder')}
              ariaLabel={t('templates.searchPlaceholder')}
              clearLabel={t('info.faq.clear')}
            />
          </div>
          <p className="ptpl__count" role="status">
            {matches ? t('publicTemplates.found', { count: found, total: count }) : t('publicTemplates.count', { count })}
          </p>
          {matches ? null : (
            <nav className="ptpl__categories" aria-label={t('publicTemplates.categories')}>
              {allGroups.map(({ category, templates }) => (
                <a key={category} className="ptpl__category" href={`#${category}`}>
                  {t(`category.${category}` as MessageKey)} <span>{templates.length}</span>
                </a>
              ))}
            </nav>
          )}
        </header>
        {matches && found === 0 ? <p className="ptpl__none">{t('publicTemplates.none', { query: query.trim() })}</p> : null}
        {groups.map(({ category, templates }) => {
          const short = !matches && !expanded.has(category) && templates.length > SHORT_LIST
          return (
            <section key={category} id={category} className={short ? 'ptpl-group ptpl-group--short' : 'ptpl-group'} aria-labelledby={`cat-${category}`}>
              <h2 id={`cat-${category}`}>{t(`category.${category}` as MessageKey)}</h2>
              <ul className="ptpl-grid">
                {templates.map((template) => (
                  <li key={template.slug}>
                    <Link className="ptpl-card" to={localizedPath(templatePath(template.slug), locale)}>
                      <span className="ptpl-card__title">{template.title[locale]}</span>
                      <span className="ptpl-card__text">{template.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {short ? (
                <button type="button" className="btn btn--secondary btn--md ptpl-group__all" onClick={() => setExpanded((previous) => new Set(previous).add(category))}>
                  {t('publicTemplates.showAll', { count: templates.length })}
                </button>
              ) : null}
            </section>
          )
        })}
      </article>
    </InfoLayout>
  )
}
