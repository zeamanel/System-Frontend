import './answers.css'

import { Link } from 'react-router-dom'
import { env } from '../../config/env'
import { ANSWER_PAGES_PATH, ANSWER_SLUGS, answerPath } from '../../content/answers/catalog'
import { useAnswers } from '../../content/answers/pages'
import { useI18n } from '../../i18n'
import { localizedPath } from '../../seo/site'
import { InfoLayout } from '../info/InfoLayout'

/** /answers — the way in to the answer pages. */
export default function AnswerIndexPage() {
  const { t, locale } = useI18n()
  const answers = useAnswers(locale)
  return (
    <InfoLayout title={t('answers.index.pageTitle', { app: env.appName })} description={t('answers.index.description')} path={ANSWER_PAGES_PATH}>
      <div className="calc">
        <header>
          <h1 className="info-page__title">{t('answers.index.title')}</h1>
          <p className="info-page__lead">{t('answers.index.lead')}</p>
        </header>
        <ul className="calc-cards">
          {ANSWER_SLUGS.map((slug) => {
            const answer = answers[slug]
            const to = localizedPath(answerPath(slug), locale)
            return (
              <li key={slug} className="info-card">
                <h2>
                  <Link to={to}>{answer.title}</Link>
                </h2>
                <p>{answer.description}</p>
                <p>
                  <Link to={to}>{t('answers.read')}</Link>
                </p>
              </li>
            )
          })}
        </ul>
        <section className="info-card">
          <h2>{t('calc.sources')}</h2>
          <p className="calc-note">{t('answers.unverified', { app: env.appName })}</p>
        </section>
      </div>
    </InfoLayout>
  )
}
