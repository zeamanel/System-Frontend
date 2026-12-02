import './public-templates.css'

import { Link } from 'react-router-dom'
import { env } from '../../config/env'
import { PUBLIC_TEMPLATES, TEMPLATE_PAGES_PATH, templatePath, templatesByCategory } from '../../content/templates/catalog'
import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import { absoluteUrl, localizedPath } from '../../seo/site'
import { InfoLayout } from '../info/InfoLayout'

/** /document-templates: every public template, by category, each linking to its own page. */
export default function TemplateCatalogPage() {
  const { t, locale } = useI18n()
  const app = env.appName
  const groups = templatesByCategory()
  const count = PUBLIC_TEMPLATES.length

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: t('publicTemplates.title'),
      inLanguage: locale,
      url: absoluteUrl(localizedPath(TEMPLATE_PAGES_PATH, locale)),
      hasPart: PUBLIC_TEMPLATES.map((template) => ({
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
          <p className="ptpl__count">{t('publicTemplates.count', { count })}</p>
        </header>
        {groups.map(({ category, templates }) => (
          <section key={category} id={category} className="ptpl-group" aria-labelledby={`cat-${category}`}>
            <h2 id={`cat-${category}`}>{t(`category.${category}` as MessageKey)}</h2>
            <ul className="ptpl-grid">
              {templates.map((template) => (
                <li key={template.slug}>
                  <Link className="ptpl-card" to={localizedPath(templatePath(template.slug), locale)}>
                    <span className="ptpl-card__title">{template.title[locale]}</span>
                    <span className="ptpl-card__text">{template.description[locale]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </InfoLayout>
  )
}
