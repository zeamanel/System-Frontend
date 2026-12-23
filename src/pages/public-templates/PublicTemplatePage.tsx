import './public-templates.css'

import { Link, useParams } from 'react-router-dom'
import { SamplePage } from '../../components/samples/SamplePage'
import { env } from '../../config/env'
import { findSample } from '../../content/samples'
import { findPublicTemplate, relatedTemplates, TEMPLATE_PAGES_PATH, templatePath } from '../../content/templates/catalog'
import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import { absoluteUrl, localizedPath } from '../../seo/site'
import { usePageHead } from '../../seo/use-page-head'
import { useSession } from '../../session'
import { InfoLayout } from '../info/InfoLayout'

const MAX_DESCRIPTION = 300

/**
 * /document-templates/:slug — one template for visitors: what it is, what it
 * asks, what it contains, and a button to create it (sign-in first, then
 * straight to the template). Written at build time for search engines.
 */
export default function PublicTemplatePage() {
  const { t, locale } = useI18n()
  const { slug } = useParams<'slug'>()
  const { state } = useSession()
  const app = env.appName
  const template = findPublicTemplate(slug)

  if (!template) return <MissingTemplate path={templatePath(slug ?? '')} />

  const title = template.title[locale]
  const path = templatePath(template.slug)
  const appPath = `/templates/${encodeURIComponent(template.id)}`
  const createTo = state.status === 'authenticated' ? appPath : `/login?next=${encodeURIComponent(appPath)}`
  const description = `${template.description[locale]} ${t('publicTemplates.descriptionTail', { app })}`.slice(0, MAX_DESCRIPTION)
  const languages = template.supportedLanguages
    .filter((language): language is 'en' | 'am' | 'om' => ['en', 'am', 'om'].includes(language))
    .map((language) => t(`language.${language}` as MessageKey))
  const related = relatedTemplates(template)
  const sample = findSample(locale, template.slug)
  const home = localizedPath('/', locale)
  const catalog = localizedPath(TEMPLATE_PAGES_PATH, locale)

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: app, item: absoluteUrl(home) },
        { '@type': 'ListItem', position: 2, name: t('publicTemplates.title'), item: absoluteUrl(catalog) },
        { '@type': 'ListItem', position: 3, name: title, item: absoluteUrl(localizedPath(path, locale)) },
      ],
    },
  ]

  return (
    <InfoLayout title={t('publicTemplates.templateTitle', { title, app })} description={description} path={path} jsonLd={jsonLd}>
      <article className="ptpl ptpl--one">
        <nav className="ptpl__crumbs" aria-label={t('publicTemplates.breadcrumb')}>
          <Link to={home}>{app}</Link>
          <span aria-hidden="true">/</span>
          <Link to={catalog}>{t('publicTemplates.title')}</Link>
          <span aria-hidden="true">/</span>
          <Link to={`${catalog}#${template.category}`}>{t(`category.${template.category}` as MessageKey)}</Link>
        </nav>
        <header className="ptpl__header">
          <p className="ptpl__kicker">{t('publicTemplates.kicker')}</p>
          <h1 className="info-page__title">{title}</h1>
          <p className="info-page__lead">{template.description[locale]}</p>
          <div className="ptpl__cta">
            <Link className="btn btn--primary btn--lg" to={createTo}>
              {t('publicTemplates.create')}
            </Link>
            <span className="ptpl__cta-hint">{t('publicTemplates.createHint')}</span>
          </div>
        </header>

        {sample ? (
          <section className="ptpl-sample" aria-labelledby="ptpl-sample">
            <h2 id="ptpl-sample">{t('samples.title')}</h2>
            <SamplePage sample={sample} />
            <p className="ptpl-sample__note">{t('samples.note')}</p>
          </section>
        ) : null}

        <div className="ptpl__body">
          {template.questions.length > 0 ? (
            <section className="info-card">
              <h2>{t('publicTemplates.asked')}</h2>
              <ul className="ptpl-questions">
                {template.questions.map((question, index) => (
                  <li key={index}>
                    {question.label[locale]}
                    {question.required ? null : <span className="ptpl-questions__optional"> ({t('publicTemplates.optional')})</span>}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* The section names are in English in the catalogue. */}
          {locale === 'en' && template.sections.length > 0 ? (
            <section className="info-card">
              <h2>{t('publicTemplates.sections')}</h2>
              <ol className="ptpl-sections">
                {template.sections.map((section) => (
                  <li key={section}>{section}</li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="info-card">
            <h2>{t('publicTemplates.how')}</h2>
            <p>{t('publicTemplates.howText', { app })}</p>
            {languages.length > 0 ? (
              <>
                <h3>{t('publicTemplates.languages')}</h3>
                <p>{t('publicTemplates.languagesText', { languages: languages.join(', ') })}</p>
              </>
            ) : null}
          </section>
        </div>

        {related.length > 0 ? (
          <section className="ptpl-group" aria-labelledby="ptpl-related">
            <h2 id="ptpl-related">{t('publicTemplates.related')}</h2>
            <ul className="ptpl-grid">
              {related.map((other) => (
                <li key={other.slug}>
                  <Link className="ptpl-card" to={localizedPath(templatePath(other.slug), locale)}>
                    <span className="ptpl-card__title">{other.title[locale]}</span>
                    <span className="ptpl-card__text">{other.description[locale]}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p>
              <Link to={catalog}>{t('publicTemplates.all')}</Link>
            </p>
          </section>
        ) : null}
      </article>
    </InfoLayout>
  )
}

/** An address that is not a template: said plainly, and not listed by search engines. */
function MissingTemplate({ path }: { path: string }) {
  const { t, locale } = useI18n()
  usePageHead({ title: `${t('publicTemplates.title')} — ${env.appName}`, description: t('publicTemplates.notFound'), path, locale, noindex: true })
  return (
    <div className="ptpl ptpl--missing" role="status">
      <p>{t('publicTemplates.notFound')}</p>
      <Link to={localizedPath(TEMPLATE_PAGES_PATH, locale)}>{t('publicTemplates.all')}</Link>
    </div>
  )
}
