import { render, screen, within } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeAll, describe, expect, it } from 'vitest'
import { ANSWERS, ANSWER_SLUGS, answerPath } from '../../content/answers'
import { loadAnswers } from '../../content/answers/pages'
import { I18nProvider, loadLocale } from '../../i18n'
import { LOCALES } from '../../i18n/locales'
import { PreferencesProvider } from '../../preferences'
import { PRERENDERED_PATHS, sitemapXml } from '../../prerender/pages'
import { SessionContext, type SessionContextValue } from '../../session/context'
import AnswerIndexPage from './AnswerIndexPage'
import AnswerPage from './AnswerPage'

const visitor: SessionContextValue = {
  state: { status: 'anonymous' },
  user: null,
  isAdmin: false,
  signIn: () => Promise.reject(new Error()),
  signOut: () => Promise.resolve(),
}

// The page's texts arrive before it is drawn, as in main.tsx.
beforeAll(() => Promise.all(LOCALES.map((locale) => loadAnswers(locale))))

function show(page: ReactElement, path: string, locale: 'en' | 'am' | 'om' = 'en') {
  return render(
    <SessionContext.Provider value={visitor}>
      <PreferencesProvider>
        <I18nProvider initialLocale={locale}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/answers" element={page} />
              <Route path="/answers/:slug" element={page} />
            </Routes>
          </MemoryRouter>
        </I18nProvider>
      </PreferencesProvider>
    </SessionContext.Provider>,
  )
}

describe('the employment contract answer', () => {
  it('leads with the answer, and gets the figures older sources miss', () => {
    show(<AnswerPage />, '/answers/employment-contract')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('What an Ethiopian employment contract must contain')
    expect(screen.getByText(/1156\/2019, which repealed No. 377\/2003/)).toBeInTheDocument()
    // The 60-working-day limit is in the answer and again in its own section.
    expect(screen.getAllByText(/60 working days/).length).toBeGreaterThan(1)
    expect(within(document.getElementById('leave') as HTMLElement).getByText(/120 days in all/)).toBeInTheDocument()
    expect(within(document.getElementById('wage') as HTMLElement).getByText(/no national minimum wage for the private sector/)).toBeInTheDocument()
  })

  it('shows the notice periods, and says which tier is not from the statute', () => {
    show(<AnswerPage />, '/answers/employment-contract')
    const notice = within(document.getElementById('notice') as HTMLElement).getByRole('table')
    expect(within(notice).getByRole('rowheader', { name: /up to 1 year/i })).toBeInTheDocument()
    expect(screen.getByText(/confirm it against the gazette/)).toBeInTheDocument()
  })

  it('offers the contract itself', () => {
    show(<AnswerPage />, '/answers/employment-contract')
    expect(screen.getByRole('link', { name: 'Standard Employment Contract' })).toHaveAttribute('href', '/document-templates/employment-contract')
  })
})

describe('the power of attorney answer', () => {
  it('says authentication is what makes it work, and names the law', () => {
    show(<AnswerPage />, '/answers/power-of-attorney')
    expect(within(document.getElementById('authenticate') as HTMLElement).getByText(/Proclamation No. 922\/2015 requires to be authenticated/)).toBeInTheDocument()
    expect(screen.getAllByText(/general power of attorney covers managing/).length).toBeGreaterThan(0)
    expect(screen.getByText(/It is void from the moment of death/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Power of Attorney Revocation' })).toBeInTheDocument()
  })
})

describe('the inheritance answer', () => {
  it('names the certificate of heir and the articles it comes from', () => {
    show(<AnswerPage />, '/answers/inheritance')
    expect(screen.getAllByText(/Articles 996–998/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Inheritance (Certificate of Heir) Petition' })).toBeInTheDocument()
  })

  it('refuses to repeat a spouse’s share it cannot source', () => {
    show(<AnswerPage />, '/answers/inheritance')
    expect(screen.getByText(/cannot be traced to the Civil Code/)).toBeInTheDocument()
    expect(screen.getByText(/this page does not repeat them/)).toBeInTheDocument()
  })
})

describe('every answer page', () => {
  it('says no lawyer has checked it yet, and names its laws', () => {
    for (const slug of ANSWER_SLUGS) {
      const view = show(<AnswerPage />, answerPath(slug))
      expect(screen.getByText(/No Ethiopian lawyer has yet checked these pages/)).toBeInTheDocument()
      expect(screen.getAllByText(/Proclamation No\./).length).toBeGreaterThan(0)
      view.unmount()
    }
  })

  it('is written in all three languages, with the same sections in each', () => {
    for (const slug of ANSWER_SLUGS) {
      const sections = LOCALES.map((locale) => ANSWERS[locale][slug].sections.map((section) => section.id))
      for (const ids of sections) expect(ids).toEqual(sections[0])
      for (const locale of LOCALES) {
        const answer = ANSWERS[locale][slug]
        expect(answer.answer.length).toBeGreaterThan(200)
        expect(answer.faqs).toHaveLength(3)
        expect(answer.watch).toHaveLength(4)
        expect(answer.pageTitle).toContain('{app}')
      }
    }
  })

  it('says its title, description and the questions it answers', async () => {
    const english = show(<AnswerPage />, '/answers/inheritance')
    expect(document.title).toBe('Inheritance in Ethiopia: the certificate of heir — SenedDesk')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://seneddesk.com/answers/inheritance')
    const data = [...document.querySelectorAll('script[type="application/ld+json"]')].map((tag) => tag.textContent ?? '').join('')
    expect(data).toContain('"FAQPage"')
    expect(data).toContain('What do you need to claim an inheritance in Ethiopia?')

    english.unmount()
    await loadLocale('am')
    show(<AnswerPage />, '/answers/inheritance', 'am')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('በኢትዮጵያ ወራሽ አንድ ነገር ከመጠየቁ በፊት ምን መሆን አለበት')
  })

  it('is listed from the index, built as HTML, and in the sitemap', () => {
    show(<AnswerIndexPage />, '/answers')
    for (const slug of ANSWER_SLUGS) {
      expect(screen.getAllByRole('link').some((link) => link.getAttribute('href') === answerPath(slug))).toBe(true)
      expect(PRERENDERED_PATHS).toContain(answerPath(slug))
      expect(sitemapXml()).toContain(`<loc>https://seneddesk.com/om${answerPath(slug)}</loc>`)
    }
    expect(PRERENDERED_PATHS).toContain('/answers')
  })
})
