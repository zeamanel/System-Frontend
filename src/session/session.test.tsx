import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '../i18n'
import { RequireSession, SessionProvider, useSession } from './index'
import type { SessionUser } from '../lib/repositories'

const adminUser: SessionUser = {
  id: 'u1',
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'admin',
}

function Protected() {
  return <p>protected content</p>
}

function LoginStub() {
  return <p>login page</p>
}

function renderWithSession(initialUser: SessionUser | null | undefined) {
  return render(
    <I18nProvider>
      <SessionProvider initialUser={initialUser}>
        <MemoryRouter initialEntries={['/protected']}>
          <Routes>
            <Route path="/login" element={<LoginStub />} />
            <Route
              path="/protected"
              element={
                <RequireSession>
                  <Protected />
                </RequireSession>
              }
            />
          </Routes>
        </MemoryRouter>
      </SessionProvider>
    </I18nProvider>,
  )
}

describe('RequireSession', () => {
  it('renders children for authenticated users', () => {
    renderWithSession(adminUser)
    expect(screen.getByText('protected content')).toBeInTheDocument()
  })

  it('redirects anonymous users to the login route', () => {
    renderWithSession(null)
    expect(screen.getByText('login page')).toBeInTheDocument()
    expect(screen.queryByText('protected content')).not.toBeInTheDocument()
  })
})

describe('RequireSession and the page that was asked for', () => {
  let signOut: () => unknown = () => undefined
  function Where() {
    const { pathname, search } = useLocation()
    signOut = useSession().signOut
    return <p data-testid="where">{pathname + search}</p>
  }
  const open = (address: string, user: SessionUser | null) =>
    render(
      <I18nProvider>
        <SessionProvider initialUser={user} repository={{ getCurrent: async () => user, signOut: async () => undefined } as never}>
          <MemoryRouter initialEntries={[address]}>
            <Where />
            <Routes>
              <Route path="/login" element={<LoginStub />} />
              <Route path="*" element={<RequireSession><Protected /></RequireSession>} />
            </Routes>
          </MemoryRouter>
        </SessionProvider>
      </I18nProvider>,
    )

  it('a link opened while signed out is kept for after signing in', () => {
    open('/billing?payment=p1', null)
    expect(screen.getByTestId('where')).toHaveTextContent(`/login?next=${encodeURIComponent('/billing?payment=p1')}`)
  })

  it('after signing out, the page is not kept for the next person', async () => {
    open('/documents/doc-1', adminUser)
    expect(screen.getByText('protected content')).toBeInTheDocument()
    await act(async () => {
      await signOut()
    })
    expect(screen.getByText('login page')).toBeInTheDocument()
    expect(screen.getByTestId('where').textContent).toBe('/login')
  })
})

describe('RequireSession at the home address', () => {
  const home = (initialUser: SessionUser | null | undefined) =>
    render(
      <I18nProvider>
        <SessionProvider initialUser={initialUser} repository={{ getCurrent: () => new Promise(() => {}) } as never}>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/login" element={<LoginStub />} />
              <Route
                path="/"
                element={
                  <RequireSession publicHome={<p>public home</p>}>
                    <Protected />
                  </RequireSession>
                }
              />
            </Routes>
          </MemoryRouter>
        </SessionProvider>
      </I18nProvider>,
    )

  it('shows the public home page to visitors, and the workspace once signed in', () => {
    home(null)
    expect(screen.getByText('public home')).toBeInTheDocument()
    expect(screen.queryByText('login page')).not.toBeInTheDocument()
  })

  it('signed in: the workspace, never the public page', () => {
    home(adminUser)
    expect(screen.getByText('protected content')).toBeInTheDocument()
    expect(screen.queryByText('public home')).not.toBeInTheDocument()
    // Remembered for the next visit.
    expect(window.localStorage.getItem('docuA4.signedIn')).toBe('1')
  })

  it('while the sign-in loads: the home page if this browser was not signed in, else a wait', () => {
    window.localStorage.removeItem('docuA4.signedIn')
    const first = home(undefined)
    expect(screen.getByText('public home')).toBeInTheDocument()
    first.unmount()
    window.localStorage.setItem('docuA4.signedIn', '1')
    home(undefined)
    expect(screen.queryByText('public home')).not.toBeInTheDocument()
    expect(screen.queryByText('protected content')).not.toBeInTheDocument()
  })
})
