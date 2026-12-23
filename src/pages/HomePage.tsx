import './home.css'

import { Link } from 'react-router-dom'
import { SamplePage } from '../components/samples/SamplePage'
import { env } from '../config/env'
import { SAMPLES } from '../content/samples'
import { useI18n } from '../i18n'
import type { MessageKey } from '../i18n'
import { localizedPath, SITE_URL } from '../seo/site'
import { findPublicTemplate, PUBLIC_TEMPLATES, TEMPLATE_PAGES_PATH, templatePath } from '../content/templates/catalog'
import { InfoLayout } from './info/InfoLayout'

const FEATURES = ['templates', 'ai', 'editor', 'check', 'verify', 'review', 'business', 'telegram'] as const
const STEPS = ['1', '2', '3'] as const
const AUDIENCES = ['shops', 'business', 'legal', 'people'] as const
/** Finished documents shown under the introduction. */
const SHOWN_SAMPLES = ['proforma-invoice', 'employment-contract', 'cover-letter-generic'] as const
/** Most used templates linked from the home page. */
const POPULAR = 12

/** Feature glyphs: simple outlined icons drawn with the text colour. */
const ICONS: Record<(typeof FEATURES)[number], string> = {
  templates: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  ai: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z',
  editor: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  verify: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z',
  review: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  business: 'M4 20V8l8-4 8 4v12M9 20v-5h6v5M8 11h2M14 11h2',
  telegram: 'M21 4L3 11l6 2.5M21 4l-3 16-9-6.5M21 4L9 13.5V19l3.5-3.5',
}

/**
 * The public home page (/, /am, /om) for people who are not signed in: what
 * SenedDesk does, for whom, and how to start. Written as HTML at build time
 * for search engines; signed-in people see their dashboard at / instead.
 */
export default function HomePage() {
  const { t, locale } = useI18n()
  const app = env.appName
  const text = (key: string) => t(key as MessageKey, { app })

  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'Organization', name: app, url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png` },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: app, url: `${SITE_URL}/`, inLanguage: ['en', 'am', 'om'] },
  ]

  return (
    <InfoLayout title={t('home.title', { app })} description={t('home.description')} path="/" jsonLd={jsonLd}>
      <div className="home" lang={locale}>
        <section className="home-hero" aria-labelledby="home-title">
          <h1 id="home-title" className="home-hero__title">
            {t('home.hero.title')}
          </h1>
          <p className="home-hero__lead">{t('home.hero.lead', { app })}</p>
          <div className="home-hero__cta">
            <Link className="btn btn--primary btn--lg" to="/login">
              {t('home.cta.start')}
            </Link>
            <Link className="btn btn--secondary btn--lg" to={localizedPath(TEMPLATE_PAGES_PATH, locale)}>
              {t('home.cta.templates')}
            </Link>
          </div>
        </section>

        <section className="home-section" aria-labelledby="home-samples">
          <h2 id="home-samples" className="home-section__title">
            {t('home.samples.title')}
          </h2>
          <ul className="home-samples">
            {SHOWN_SAMPLES.map((slug) => (
              <li key={slug}>
                <SamplePage sample={SAMPLES[locale][slug]} />
                <Link to={localizedPath(templatePath(slug), locale)}>{findPublicTemplate(slug)?.title[locale]}</Link>
              </li>
            ))}
          </ul>
          <p className="home-samples__note">{t('samples.note')}</p>
        </section>

        <section className="home-section" aria-labelledby="home-features">
          <h2 id="home-features" className="home-section__title">
            {t('home.features.title')}
          </h2>
          <ul className="home-features">
            {FEATURES.map((feature) => (
              <li key={feature} className="home-feature">
                <svg className="home-feature__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d={ICONS[feature]} />
                </svg>
                <h3>{text(`home.feature.${feature}.title`)}</h3>
                <p>{text(`home.feature.${feature}.text`)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-section" aria-labelledby="home-popular">
          <h2 id="home-popular" className="home-section__title">
            {t('home.popular.title')}
          </h2>
          <ul className="home-popular">
            {PUBLIC_TEMPLATES.slice(0, POPULAR).map((template) => (
              <li key={template.slug}>
                <Link to={localizedPath(templatePath(template.slug), locale)}>{template.title[locale]}</Link>
              </li>
            ))}
          </ul>
          <p className="home-popular__all">
            <Link to={localizedPath(TEMPLATE_PAGES_PATH, locale)}>{t('publicTemplates.all')}</Link>
          </p>
        </section>

        <section id="how" className="home-section" aria-labelledby="home-how">
          <h2 id="home-how" className="home-section__title">
            {t('home.how.title')}
          </h2>
          <ol className="home-steps">
            {STEPS.map((step) => (
              <li key={step} className="home-step">
                <span className="home-step__number" aria-hidden="true">
                  {step}
                </span>
                <h3>{text(`home.how.${step}.title`)}</h3>
                <p>{text(`home.how.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="home-section" aria-labelledby="home-who">
          <h2 id="home-who" className="home-section__title">
            {t('home.who.title')}
          </h2>
          <ul className="home-who">
            {AUDIENCES.map((audience) => (
              <li key={audience}>{text(`home.who.${audience}`)}</li>
            ))}
          </ul>
        </section>

        <section className="home-end" aria-labelledby="home-end">
          <h2 id="home-end">{t('home.end.title')}</h2>
          <p>{t('home.end.lead')}</p>
          <Link className="btn btn--primary btn--lg" to="/login">
            {t('home.cta.start')}
          </Link>
        </section>
      </div>
    </InfoLayout>
  )
}
