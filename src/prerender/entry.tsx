import { QueryClientProvider } from '@tanstack/react-query'
import type { ComponentType } from 'react'
import { renderToString } from 'react-dom/server'
import { matchPath, Route, Routes } from 'react-router-dom'
import { StaticRouter } from 'react-router-dom/server'
import { ToastProvider } from '../components/ui'
import { I18nProvider, loadLocale } from '../i18n'
import type { Locale } from '../i18n/locales'
import { createQueryClient } from '../lib/query-client'
import HomePage from '../pages/HomePage'
import AnswerIndexPage from '../pages/answers/AnswerIndexPage'
import AnswerPage from '../pages/answers/AnswerPage'
import CalculatorIndexPage from '../pages/calculators/CalculatorIndexPage'
import PayrollCalculatorPage from '../pages/calculators/PayrollCalculatorPage'
import WithholdingCalculatorPage from '../pages/calculators/WithholdingCalculatorPage'
import AboutPage from '../pages/info/AboutPage'
import FaqPage from '../pages/info/FaqPage'
import { PrivacyPage, TermsPage } from '../pages/info/LegalPage'
import VerifyPage from '../pages/VerifyPage'
import PublicTemplatePage from '../pages/public-templates/PublicTemplatePage'
import TemplateCatalogPage from '../pages/public-templates/TemplateCatalogPage'
import { PreferencesProvider } from '../preferences'
import { headHtml, type PageHead } from '../seo/head'
import { HeadCollectorContext, type HeadCollector } from '../seo/use-page-head'
import { SessionContext, type SessionContextValue } from '../session/context'

/**
 * Build-time rendering of the public pages (scripts/prerender.mjs runs this
 * after `vite build --ssr`). A visitor who is not signed in: no account, no
 * stored preferences, the language from the address.
 */
/** The public routes, as in routes.tsx (without the language prefix: the page is rendered at its address). */
const PAGES: Array<{ pattern: string; Page: ComponentType }> = [
  { pattern: '/', Page: HomePage },
  { pattern: '/document-templates', Page: TemplateCatalogPage },
  { pattern: '/document-templates/:slug', Page: PublicTemplatePage },
  { pattern: '/calculators', Page: CalculatorIndexPage },
  { pattern: '/calculators/salary-income-tax', Page: PayrollCalculatorPage },
  { pattern: '/calculators/withholding-tax', Page: WithholdingCalculatorPage },
  { pattern: '/answers', Page: AnswerIndexPage },
  { pattern: '/answers/:slug', Page: AnswerPage },
  { pattern: '/about', Page: AboutPage },
  { pattern: '/faq', Page: FaqPage },
  { pattern: '/terms', Page: TermsPage },
  { pattern: '/privacy', Page: PrivacyPage },
  { pattern: '/verify', Page: VerifyPage },
]

const signedOut: SessionContextValue = {
  state: { status: 'anonymous' },
  user: null,
  isAdmin: false,
  signIn: () => Promise.reject(new Error('Not available while building pages')),
  signOut: () => Promise.resolve(),
}

export { prerenderTargets, robotsTxt, sitemapXml } from './pages'
export { headHtml }
export { isCloudflarePreview } from '../../build-settings'

export async function renderPage(url: string, path: string, locale: Locale): Promise<{ html: string; head: PageHead }> {
  const match = PAGES.find(({ pattern }) => matchPath(pattern, path))
  if (!match) throw new Error(`No page to prerender for ${path}`)
  const { Page, pattern } = match
  const prefix = url === path ? '' : url.slice(0, url.length - (path === '/' ? 0 : path.length)).replace(/\/$/, '')
  await loadLocale(locale)
  const collector: HeadCollector = { head: null }
  const html = renderToString(
    <HeadCollectorContext.Provider value={collector}>
      <QueryClientProvider client={createQueryClient()}>
        <SessionContext.Provider value={signedOut}>
          <PreferencesProvider>
            <I18nProvider initialLocale={locale}>
              <ToastProvider>
                <StaticRouter location={url}>
                  <Routes>
                    <Route path={pattern === '/' ? prefix || '/' : `${prefix}${pattern}`} element={<Page />} />
                  </Routes>
                </StaticRouter>
              </ToastProvider>
            </I18nProvider>
          </PreferencesProvider>
        </SessionContext.Provider>
      </QueryClientProvider>
    </HeadCollectorContext.Provider>,
  )
  if (!collector.head) throw new Error(`${url} did not say its title and description (usePageHead)`)
  return { html, head: collector.head }
}
