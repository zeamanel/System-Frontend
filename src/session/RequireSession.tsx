import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n'
import { LoadingState } from '../components/ui'
import { useSession } from './use-session'
import { probablySignedIn } from './signed-in-hint'

/**
 * Route guard: renders children only for authenticated users, shows a
 * loading state while the session resolves, and redirects to /login
 * otherwise.
 */
export function RequireSession({ children, publicHome }: { children: ReactNode; publicHome?: ReactNode }) {
  const { state } = useSession()
  const { t } = useI18n()
  const { pathname } = useLocation()

  // The home address is public: people who are not signed in see the home page there.
  if (publicHome && pathname === '/' && (state.status === 'anonymous' || (state.status === 'loading' && !probablySignedIn()))) {
    return <>{publicHome}</>
  }
  if (state.status === 'loading') {
    return <LoadingState full label={t('common.loading')} />
  }
  if (state.status === 'anonymous') {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}
