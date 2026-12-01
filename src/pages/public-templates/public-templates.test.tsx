import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { findPublicTemplate, PUBLIC_TEMPLATES, relatedTemplates, templatesByCategory } from '../../content/templates/catalog'
import { I18nProvider, loadLocale } from '../../i18n'
import { safeNext } from '../../lib/auth/next'
import { PreferencesProvider } from '../../preferences'
import { SessionContext, type SessionContextValue } from '../../session/context'
import PublicTemplatePage from './PublicTemplatePage'
import TemplateCatalogPage from './TemplateCatalogPage'

const session = (signedIn: boolean): SessionContextValue => ({
  state: signedIn ? { status: 'authenticated', user: { id: 'u1', name: 'Hana', email: 'h@example.com', role: 'user' } } : { status: 'anonymous' },
  user: null,
  isAdmin: false,
  signIn: () => Promise.reject(new Error()),
  signOut: () => Promise.resolve(),
})

function show(path: string, locale: 'en' | 'am' | 'om' = 'en', signedIn = false) {
  return render(
    <SessionContext.Provider value={session(signedIn)}>
      <PreferencesProvider>
        <I18nProvider initialLocale={locale}>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/document-templates" element={<TemplateCatalogPage />} />
              <Route path="/:lang/document-templates/:slug" element={<PublicTemplatePage />} />
              <Route path="/document-templates/:slug" element={<PublicTemplatePage />} />
            </Routes>
          </MemoryRouter>
        </I18nProvider>
      </PreferencesProvider>
    </SessionContext.Provider>,
  )
}

describe('public template catalogue', () => {
  it('groups every template once, and relates templates of the same kind', () => {
    const grouped = templatesByCategory().flatMap((group) => group.templates)
    expect(grouped).toHaveLength(PUBLIC_TEMPLATES.length)
    const loan = findPublicTemplate('loan-agreement')!
    expect(relatedTemplates(loan).every((t) => t.category === loan.category && t.slug !== loan.slug)).toBe(true)
    expect(findPublicTemplate('nope')).toBeNull()
  })
})

describe('PublicTemplatePage', () => {
  it('shows the template, its questions, and a button that signs in and comes back to it', () => {
    show('/document-templates/loan-agreement')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Money Loan Agreement')
    expect(screen.getByText('Lender Full Name')).toBeInTheDocument()
    const create = screen.getByRole('link', { name: 'Create this document' })
    expect(create.getAttribute('href')).toBe(`/login?next=${encodeURIComponent('/templates/d7e8f9a0-0013-4000-8000-000000000013')}`)
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://seneddesk.com/document-templates/loan-agreement')
    expect(document.querySelector('script[type="application/ld+json"]')?.textContent).toContain('BreadcrumbList')
  })

  it('signed in, the button opens the template in the app', () => {
    show('/document-templates/loan-agreement', 'en', true)
    expect(screen.getByRole('link', { name: 'Create this document' })).toHaveAttribute('href', '/templates/d7e8f9a0-0013-4000-8000-000000000013')
  })

  it('in Afaan Oromoo: the text, and links to other templates in Afaan Oromoo', async () => {
    await loadLocale('om')
    show('/om/document-templates/loan-agreement', 'om')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Waliigaltee Liqii Maallaqaa')
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href') ?? '')
    expect(links.filter((href) => href.includes('/document-templates/')).every((href) => href.startsWith('/om/'))).toBe(true)
  })

  it('an unknown template says so and is not listed by search engines', () => {
    show('/document-templates/not-a-template')
    expect(screen.getByRole('status')).toHaveTextContent('This template does not exist')
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex')
  })

  it('the catalogue links every template', () => {
    show('/document-templates')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Document templates')
    const links = screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.startsWith('/document-templates/'))
    expect(links).toHaveLength(PUBLIC_TEMPLATES.length)
  })
})

describe('after sign-in', () => {
  it('goes back only to a template in the app', () => {
    expect(safeNext('/templates/d7e8f9a0-0013-4000-8000-000000000013')).toBe('/templates/d7e8f9a0-0013-4000-8000-000000000013')
    expect(safeNext('/templates/loan-agreement/create')).toBe('/templates/loan-agreement/create')
    for (const unsafe of ['https://evil.example', '//evil.example', '/settings', '/templates/../admin', null, '']) expect(safeNext(unsafe)).toBe('/')
  })
})
