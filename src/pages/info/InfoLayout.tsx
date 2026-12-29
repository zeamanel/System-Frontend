import './info.css'

import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { env } from '../../config/env'
import { INFO_PAGES, INFO_PATHS } from '../../content/info/inline'
import { useI18n } from '../../i18n'
import { useSession } from '../../session'
import { InstallButton } from '../../components/install/InstallButton'
import { Logo } from '../../components/layout/Logo'
import { RegionMenu } from '../../components/layout/RegionMenu'
import { localizedPath } from '../../seo/site'
import { ANSWER_PAGES_PATH } from '../../content/answers/catalog'
import { CALCULATOR_PAGES_PATH } from '../../content/calculators/catalog'
import { TEMPLATE_PAGES_PATH } from '../../content/templates/paths'
import { usePageHead } from '../../seo/use-page-head'

/**
 * Frame of the public About / FAQs / Terms / Privacy pages. They work signed in
 * or out (the sign-in page, Google and the Telegram bot link to them), so they
 * sit outside the app shell with a light header of their own.
 */
export function InfoLayout({
  title,
  description,
  path,
  jsonLd,
  noindex,
  children,
}: {
  title: string
  /** One or two sentences for search results and share previews. */
  description: string
  /** The page's address without a language prefix ('/faq'). */
  path: string
  jsonLd?: Array<Record<string, unknown>>
  /** Keep the page out of search results (an address that does not exist). */
  noindex?: boolean
  children: ReactNode
}) {
  const { t, locale } = useI18n()
  const { state } = useSession()
  const { hash } = useLocation()
  const signedIn = state.status === 'authenticated'

  // "About SenedDesk" already names the app.
  usePageHead({ title: title.includes(env.appName) ? title : `${title} — ${env.appName}`, description, path, locale, jsonLd, noindex })

  // A link such as /faq#payments or /privacy#keep scrolls to its place once the page is drawn.
  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(decodeURIComponent(hash.slice(1)))
    target?.scrollIntoView({ block: 'start' })
  }, [hash, children])

  return (
    <div className="info">
      <a className="skip-link" href="#info-main">
        {t('nav.skipToContent')}
      </a>
      <header className="info__bar">
        <div className="info__bar-inner">
          <Logo />
          <nav className="info__tabs" aria-label={t('info.nav.label')}>
            <NavLink to={localizedPath(TEMPLATE_PAGES_PATH, locale)} className={({ isActive }) => (isActive ? 'info__tab info__tab--active' : 'info__tab')}>
              {t('publicTemplates.nav')}
            </NavLink>
            <NavLink to={localizedPath(CALCULATOR_PAGES_PATH, locale)} className={({ isActive }) => (isActive ? 'info__tab info__tab--active' : 'info__tab')}>
              {t('calc.nav')}
            </NavLink>
            <NavLink to={localizedPath(ANSWER_PAGES_PATH, locale)} className={({ isActive }) => (isActive ? 'info__tab info__tab--active' : 'info__tab')}>
              {t('answers.nav')}
            </NavLink>
            {/* Terms and Privacy are in the footer only; on a phone About is too. */}
            <NavLink to={localizedPath(INFO_PATHS.faq, locale)} className={({ isActive }) => (isActive ? 'info__tab info__tab--active' : 'info__tab')}>
              {t('info.nav.faq')}
            </NavLink>
            <NavLink
              to={localizedPath(INFO_PATHS.about, locale)}
              className={({ isActive }) => (isActive ? 'info__tab info__tab--wide-only info__tab--active' : 'info__tab info__tab--wide-only')}
            >
              {t('info.nav.about')}
            </NavLink>
          </nav>
          <div className="info__actions">
            <RegionMenu />
            <Link className="btn btn--primary btn--sm" to={signedIn ? '/' : '/login'}>
              {signedIn ? t('info.cta.open') : t('info.cta.signIn')}
            </Link>
          </div>
        </div>
      </header>
      <main id="info-main" className="info__main" tabIndex={-1}>
        {children}
      </main>
      <footer className="info__footer">
        <nav className="info__footer-nav" aria-label={t('home.footer.nav', { app: env.appName })}>
          <Link to={localizedPath('/', locale)}>{env.appName}</Link>
          <Link to={localizedPath(TEMPLATE_PAGES_PATH, locale)}>{t('publicTemplates.title')}</Link>
          <Link to={localizedPath(CALCULATOR_PAGES_PATH, locale)}>{t('calc.index.title')}</Link>
          <Link to={localizedPath(ANSWER_PAGES_PATH, locale)}>{t('answers.index.title')}</Link>
          {INFO_PAGES.map((page) => (
            <Link key={page} to={localizedPath(INFO_PATHS[page], locale)}>
              {t(`info.nav.${page}` as const)}
            </Link>
          ))}
          <Link to={localizedPath('/verify', locale)}>{t('verify.title')}</Link>
          <InstallButton className="info__footer-install">{t('install.button', { app: env.appName })}</InstallButton>
        </nav>
        <p>
          © {new Date().getFullYear()} {env.appName}
        </p>
      </footer>
    </div>
  )
}
