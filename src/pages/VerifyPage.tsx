import '../components/reviews/reviews.css'
import '../components/final/final.css'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useI18n } from '../i18n'
import { formatDate } from '../lib/datetime'
import { verifyDocument, type VerifyResult } from '../lib/finals/client'
import { Logo } from '../components/layout/Logo'
import { RegionMenu } from '../components/layout/RegionMenu'
import { Button, Input, PanelLoading } from '../components/ui'
import { env } from '../config/env'
import { usePageHead } from '../seo/use-page-head'

/**
 * Public page (no sign-in): checks a verification code printed on a final
 * document — the QR opens it with the code — and shows what the code stands
 * for, with the text as it was made final when the issuer allowed it.
 */
export default function VerifyPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const { code: codeParam } = useParams<'code'>()
  const [typed, setTyped] = useState(codeParam ?? '')
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [checking, setChecking] = useState(false)
  // The checking page is public; a page for one code is a private result, not for search engines.
  usePageHead({
    title: `${t('verify.title')} — ${env.appName}`,
    description: t('seo.verify.description', { app: env.appName }),
    path: '/verify',
    locale,
    noindex: Boolean(codeParam),
  })

  useEffect(() => {
    if (!codeParam) {
      setResult(null)
      return
    }
    let cancelled = false
    setTyped(codeParam)
    setChecking(true)
    void verifyDocument(codeParam).then((answer) => {
      if (cancelled) return
      setResult(answer)
      setChecking(false)
    })
    return () => {
      cancelled = true
    }
  }, [codeParam])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const code = typed.trim().toUpperCase().replace(/\s+/g, '')
    if (code) navigate(`/verify/${encodeURIComponent(code)}`)
  }

  const date = (iso: string | null) => (iso ? formatDate(new Date(iso), locale) : '')

  return (
    <div className="review-page" data-testid="verify-page">
      <header className="review-page__bar">
        <Logo />
        <RegionMenu />
      </header>
      <main className="verify-page__main">
        <h1 className="review-page__title">{t('verify.title')}</h1>
        <p className="review-page__lead">{t('verify.intro')}</p>
        <form className="verify-page__form" onSubmit={submit}>
          <Input
            id="verify-code"
            label={t('verify.code')}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="ABCD-EFGH-JKMN"
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            data-testid="verify-code"
          />
          <Button type="submit" variant="primary" disabled={!typed.trim()} data-testid="verify-check">
            {t('verify.check')}
          </Button>
        </form>

        {checking ? (
          <div role="status" aria-label={t('verify.loading')}>
            <PanelLoading />
          </div>
        ) : null}

        {!checking && result?.kind === 'not-found' ? (
          <section className="verify-page__status verify-page__status--missing" role="status" data-testid="verify-missing">
            <p>{t('verify.notFound')}</p>
          </section>
        ) : null}
        {!checking && (result?.kind === 'demo' || result?.kind === 'failed') ? (
          <section className="verify-page__status" role="status">
            <p>{t(result.kind === 'demo' ? 'verify.demo' : 'verify.failed')}</p>
          </section>
        ) : null}

        {!checking && result?.kind === 'found' ? (
          <>
            <section
              className={`verify-page__status verify-page__status--${result.verification.status}`}
              role="status"
              data-testid="verify-result"
              data-status={result.verification.status}
            >
              <div>
                <h2>{t(result.verification.status === 'final' ? 'verify.statusFinal' : 'verify.statusSuperseded')}</h2>
                {result.verification.status === 'superseded' ? <p>{t('verify.supersededNote')}</p> : null}
              </div>
            </section>
            <dl className="verify-page__facts">
              <dt>{t('verify.docTitle')}</dt>
              <dd dir="auto">{result.verification.title}</dd>
              {result.verification.issuedBy ? (
                <>
                  <dt>{t('verify.issuedBy')}</dt>
                  <dd dir="auto">
                    {result.verification.issuedBy}
                    <small className="verify-page__issuer-note" data-testid="verify-issuer-note">
                      {t('verify.issuerNote')}
                    </small>
                  </dd>
                </>
              ) : null}
              <dt>{t('verify.finalizedAt')}</dt>
              <dd>{date(result.verification.finalizedAt)}</dd>
              {result.verification.supersededAt ? (
                <>
                  <dt>{t('verify.supersededAt')}</dt>
                  <dd>{date(result.verification.supersededAt)}</dd>
                </>
              ) : null}
              <dt>{t('verify.code')}</dt>
              <dd className="final-view__code">{result.verification.code}</dd>
              <dt>{t('verify.fingerprint')}</dt>
              <dd className="final-view__code">{result.verification.fingerprint}</dd>
            </dl>
            {result.verification.text ? (
              <>
                <p className="review-page__lead">{t('verify.compare')}</p>
                <article className="verify-page__text" lang={result.verification.language} dir="auto" data-testid="verify-text">
                  {result.verification.text.map((block, index) =>
                    block.type === 'heading' ? (
                      <h3 key={index}>{block.texts.join(' ')}</h3>
                    ) : (
                      block.texts.map((text, part) => <p key={`${index}-${part}`}>{text}</p>)
                    ),
                  )}
                </article>
              </>
            ) : (
              <p className="review-page__lead">{t('verify.noText')}</p>
            )}
          </>
        ) : null}
      </main>
    </div>
  )
}
