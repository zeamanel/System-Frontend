import { useRef } from 'react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n'
import { LoadingState } from '../components/ui'
import { loginPath } from '../lib/auth/next'
import { useSession } from './use-session'
import { probablySignedIn } from './signed-in-hint'

/**
 * Route guard: renders children only for authenticated users, shows a
 * loading state while the session resolves, and redirects to /login
 * otherwise. Someone who opened a link while signed out gets to it after
 * signing in; after signing out the next person starts at the home page, not
 * where the last one was (a shared computer).
 */
export function RequireSession({ children, publicHome }: { children: ReactNode; publicHome?: ReactNode }) {
  const { state } = useSession()
  const { t } = useI18n()
  const { pathname, search, hash } = useLocation()
  const wasSignedIn = useRef(false)
  if (state.status === 'authenticated') wasSignedIn.current = true

  // The home address is public: people who are not signed in see the home page there.
  if (publicHome && pathname === '/' && (state.status === 'anonymous' || (state.status === 'loading' && !probablySignedIn()))) {
    return <>{publicHome}</>
  }
  if (state.status === 'loading') {
    return <LoadingState full label={t('common.loading')} />
  }
  if (state.status === 'anonymous') {
    return <Navigate to={wasSignedIn.current ? '/login' : loginPath(pathname + search + hash)} replace />
  }
  return <>{children}</>
}
