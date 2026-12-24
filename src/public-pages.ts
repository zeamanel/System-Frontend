import { matchPath } from 'react-router-dom'
import { loadAnswers } from './content/answers/pages'
import { loadSampleFor, loadSamples } from './content/samples/pages'
import { loadTemplate, loadTemplateList } from './content/templates/pages'
import type { Locale } from './i18n/locales'
import { onDemandPage } from './lib/on-demand'

/**
 * The public pages: their address, their code, and what they show. Used for
 * the routes, for writing the pages at build time, and to have everything a
 * page needs before it is drawn (main.tsx).
 */
export interface PublicPage {
  /** The address without its language ('/answers/:slug'). */
  path: string
  Page: ReturnType<typeof onDemandPage>
  /** Starts downloading the page's texts in one language. */
  content?: (locale: Locale, slug: string | undefined) => Promise<unknown>
}

export const HOME: PublicPage = {
  path: '/',
  Page: onDemandPage(() => import('./pages/HomePage')),
  content: (locale) => loadSamples(locale),
}

export const PUBLIC_PAGES: readonly PublicPage[] = [
  { path: '/verify', Page: onDemandPage(() => import('./pages/VerifyPage')) },
  { path: '/verify/:code', Page: onDemandPage(() => import('./pages/VerifyPage')) },
  { path: '/about', Page: onDemandPage(() => import('./pages/info/AboutPage')) },
  { path: '/faq', Page: onDemandPage(() => import('./pages/info/FaqPage')) },
  { path: '/terms', Page: onDemandPage(() => import('./pages/info/LegalPage').then((module) => ({ default: module.TermsPage }))) },
  { path: '/privacy', Page: onDemandPage(() => import('./pages/info/LegalPage').then((module) => ({ default: module.PrivacyPage }))) },
  {
    path: '/document-templates',
    Page: onDemandPage(() => import('./pages/public-templates/TemplateCatalogPage')),
    content: (locale) => loadTemplateList(locale),
  },
  {
    path: '/document-templates/:slug',
    Page: onDemandPage(() => import('./pages/public-templates/PublicTemplatePage')),
    content: (locale, slug) => Promise.all([loadTemplate(slug, locale), loadSampleFor(slug, locale)]),
  },
  { path: '/calculators', Page: onDemandPage(() => import('./pages/calculators/CalculatorIndexPage')) },
  { path: '/calculators/salary-income-tax', Page: onDemandPage(() => import('./pages/calculators/PayrollCalculatorPage')) },
  { path: '/calculators/withholding-tax', Page: onDemandPage(() => import('./pages/calculators/WithholdingCalculatorPage')) },
  { path: '/answers', Page: onDemandPage(() => import('./pages/answers/AnswerIndexPage')), content: (locale) => loadAnswers(locale) },
  { path: '/answers/:slug', Page: onDemandPage(() => import('./pages/answers/AnswerPage')), content: (locale) => loadAnswers(locale) },
]

/** The public page at an address (without its language), or null. */
export function findPublicPage(path: string): PublicPage | null {
  return [HOME, ...PUBLIC_PAGES].find((page) => matchPath(page.path, path)) ?? null
}

/** Everything the public page at an address needs, downloaded together. Nothing to do for other addresses. */
export async function loadPublicPage(path: string, locale: Locale): Promise<void> {
  const page = findPublicPage(path)
  if (!page) return
  await Promise.all([page.Page.load(), page.content?.(locale, matchPath(page.path, path)?.params.slug)])
}
