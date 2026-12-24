import { QueryClientProvider } from '@tanstack/react-query'
import { renderToString } from 'react-dom/server'
import { Route, Routes } from 'react-router-dom'
import { StaticRouter } from 'react-router-dom/server'
import { ToastProvider } from '../components/ui'
import { I18nProvider, loadLocale } from '../i18n'
import type { Locale } from '../i18n/locales'
import { createQueryClient } from '../lib/query-client'
import { PreferencesProvider } from '../preferences'
import { findPublicPage, loadPublicPage } from '../public-pages'
import { headHtml, type PageHead } from '../seo/head'
import { HeadCollectorContext, type HeadCollector } from '../seo/use-page-head'
import { SessionContext, type SessionContextValue } from '../session/context'

/**
 * Build-time rendering of the public pages (scripts/prerender.mjs runs this
 * after `vite build --ssr`). A visitor who is not signed in: no account, no
 * stored preferences, the language from the address.
 */
const signedOut: SessionContextValue = {
  state: { status: 'anonymous' },
  user: null,
  isAdmin: false,
  signIn: () => Promise.reject(new Error('Not available while building pages')),
  signOut: () => Promise.resolve(),
}

export { contentSources, prerenderTargets, robotsTxt, sitemapXml } from './pages'
export { headHtml }
export { isCloudflarePreview } from '../../build-settings'

export async function renderPage(url: string, path: string, locale: Locale): Promise<{ html: string; head: PageHead }> {
  const page = findPublicPage(path)
  if (!page) throw new Error(`No page to prerender for ${path}`)
  const { Page, path: pattern } = page
  const prefix = url === path ? '' : url.slice(0, url.length - (path === '/' ? 0 : path.length)).replace(/\/$/, '')
  await Promise.all([loadLocale(locale), loadPublicPage(path, locale)])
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
