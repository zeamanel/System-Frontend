import './answers.css'

import { Link, useParams } from 'react-router-dom'
import { env } from '../../config/env'
import { ANSWER_PAGES_PATH, ANSWER_TEMPLATES, answerPath, type AnswerSlug } from '../../content/answers/catalog'
import { useAnswer } from '../../content/answers/pages'
import { templateName } from '../../content/templates/names'
import { templatePath } from '../../content/templates/paths'
import { useI18n } from '../../i18n'
import { absoluteUrl, localizedPath } from '../../seo/site'
import { Blocks } from '../info/Blocks'
import { InfoLayout } from '../info/InfoLayout'
import { useInlineContext } from '../info/use-inline-context'

const MAX_DESCRIPTION = 300

/**
 * /answers/:slug — one question answered properly: the answer in a paragraph,
 * then the detail, what confident sources get wrong, the questions people ask,
 * the laws behind it, and the templates that produce the document. Built as
 * HTML like the other public pages.
 */
export default function AnswerPage() {
  const { t, locale } = useI18n()
  const { slug } = useParams<'slug'>()
  const context = useInlineContext()
  const app = env.appName
  const answer = useAnswer(slug, locale)

  if (!answer) {
    return (
      <InfoLayout title={t('answers.index.title')} description={t('answers.index.description')} path={ANSWER_PAGES_PATH}>
        <p className="info-page__lead">{t('publicTemplates.notFound')}</p>
      </InfoLayout>
    )
  }

  const path = answerPath(slug as AnswerSlug)
  const templates = ANSWER_TEMPLATES[slug as AnswerSlug].map((name) => ({ slug: name, name: templateName(name, locale) })).filter((template) => template.name !== null)
  const index = localizedPath(ANSWER_PAGES_PATH, locale)

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: answer.title,
      description: answer.description,
      inLanguage: locale,
      mainEntityOfPage: absoluteUrl(localizedPath(path, locale)),
      publisher: { '@type': 'Organization', name: app, url: absoluteUrl('/') },
      // The law the page rests on, so a reader can check it rather than take our word.
      citation: answer.sources,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: locale,
      mainEntity: answer.faqs.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ]

  return (
    <InfoLayout
      title={answer.pageTitle.replace('{app}', app)}
      description={answer.description.slice(0, MAX_DESCRIPTION)}
      path={path}
      jsonLd={jsonLd}
    >
      <article className="answer">
        <nav className="answer__crumbs" aria-label={t('publicTemplates.breadcrumb')}>
          <Link to={localizedPath('/', locale)}>{app}</Link>
          <span aria-hidden="true">/</span>
          <Link to={index}>{t('answers.index.title')}</Link>
        </nav>
        <header>
          <p className="answer__kicker">{t('answers.kicker')}</p>
          <h1 className="info-page__title">{answer.title}</h1>
          <p className="answer__lead">{answer.answer}</p>
        </header>

        {answer.sections.map((section) => (
          <section key={section.id} id={section.id} className="info-card">
            <h2>{section.title}</h2>
            <Blocks blocks={section.blocks} context={context} />
          </section>
        ))}

        <section className="info-card" aria-labelledby="answer-watch">
          <h2 id="answer-watch">{t('calc.watchTitle')}</h2>
          <Blocks blocks={answer.watch} context={context} />
        </section>

        <section className="info-card" aria-labelledby="answer-faq">
          <h2 id="answer-faq">{t('info.nav.faq')}</h2>
          {answer.faqs.map((item) => (
            <div key={item.q}>
              <h3 className="calc-faq__q">{item.q}</h3>
              <p className="calc-faq__a">{item.a}</p>
            </div>
          ))}
        </section>

        {templates.length > 0 ? (
          <section className="info-card" aria-labelledby="answer-templates">
            <h2 id="answer-templates">{t('calc.useIt')}</h2>
            <ul className="calc-related">
              {templates.map((template) => (
                <li key={template.slug}>
                  <Link to={localizedPath(templatePath(template.slug), locale)}>{template.name}</Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="info-card">
          <h2>{t('calc.sources')}</h2>
          <p>{answer.sources}</p>
          <p className="calc-note">{t('answers.unverified', { app })}</p>
        </section>
      </article>
    </InfoLayout>
  )
}
