import './ErrorScreen.css'

import { useEffect, useState } from 'react'
import { detectInitialLocale, tForLocale, type MessageKey } from '../../i18n'
import { isLoadError, reloadPage } from '../../lib/page-load'
import { AlertIcon } from '../icons'
import { Button } from '../ui/Button'
import { EmptyState } from '../ui/EmptyState'

/**
 * Shown in place of a page that failed. It must work when anything else is
 * broken, so it reads the language itself and uses plain links. A page that
 * did not download opens by itself once the connection is back.
 */
export function ErrorScreen({ error }: { error: unknown }) {
  const notLoaded = isLoadError(error)
  const [offline, setOffline] = useState(() => navigator.onLine === false)
  const t = (key: MessageKey): string => tForLocale(detectInitialLocale(), key)

  useEffect(() => {
    const onOnline = (): void => {
      setOffline(false)
      if (notLoaded) void reloadPage(error)
    }
    const onOffline = (): void => setOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [error, notLoaded])

  return (
    <div className="error-screen" role="alert" data-testid="error-screen">
      <EmptyState
        icon={<AlertIcon size={22} />}
        title={t(notLoaded ? 'errorScreen.loadTitle' : 'errorScreen.title')}
        description={t(notLoaded ? (offline ? 'errorScreen.loadOffline' : 'errorScreen.loadBody') : 'errorScreen.body')}
        action={
          <div className="error-screen__actions">
            <Button variant="primary" onClick={() => void reloadPage(error)}>
              {t('errorScreen.reload')}
            </Button>
            <a className="btn btn--secondary btn--md" href="/">
              {t('notFound.action')}
            </a>
          </div>
        }
      />
    </div>
  )
}
