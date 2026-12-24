import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadSamples } from '../content/samples/pages'
import { I18nProvider, loadLocale } from '../i18n'
import { PreferencesProvider } from '../preferences'
import { SessionContext, type SessionContextValue } from '../session/context'
import HomePage from './HomePage'

const visitor: SessionContextValue = { state: { status: 'anonymous' }, user: null, isAdmin: false, signIn: () => Promise.reject(new Error()), signOut: () => Promise.resolve() }

// The page's texts arrive before it is drawn, as in main.tsx.
beforeAll(() => Promise.all((['en', 'am', 'om'] as const).map((locale) => loadSamples(locale))))

function show(locale: 'en' | 'am' | 'om', path: string) {
  return render(
    <SessionContext.Provider value={visitor}>
      <PreferencesProvider>
        <I18nProvider initialLocale={locale}>
          <MemoryRouter initialEntries={[path]}>
            <HomePage />
          </MemoryRouter>
        </I18nProvider>
      </PreferencesProvider>
    </SessionContext.Provider>,
  )
}

describe('HomePage', () => {
  it('says what the app does and how to start', () => {
    show('en', '/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Professional documents, drafted with AI and ready to print')
    expect(screen.getAllByRole('link', { name: 'Start free' })[0]).toHaveAttribute('href', '/login')
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(15)
    expect(document.title).toContain('SenedDesk')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://seneddesk.com/')
    expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain('"Organization"')
  })

  it('in Amharic, links stay in Amharic', async () => {
    await loadLocale('am')
    show('am', '/am')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://seneddesk.com/am')
    expect(screen.getAllByRole('link').some((link) => link.getAttribute('href') === '/am/faq')).toBe(true)
  })
})
