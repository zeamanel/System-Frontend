import './install.css'

import { env } from '../../config/env'
import { useI18n, type MessageKey } from '../../i18n'
import { openInstallPrompt, useInstallWay, type InstallWay } from '../../lib/install/install'
import { Button, Dialog } from '../ui'

const STEPS: Record<Exclude<InstallWay, 'installed' | 'prompt'>, MessageKey[]> = {
  ios: ['install.ios.1', 'install.ios.2', 'install.ios.3'],
  mac: ['install.mac.1', 'install.mac.2'],
  android: ['install.android.1', 'install.android.2', 'install.android.3'],
  desktop: ['install.desktop.1', 'install.desktop.2'],
  'in-app': ['install.inApp.1', 'install.inApp.2'],
  other: ['install.other.1', 'install.other.2'],
}

const INTRO: Partial<Record<InstallWay, MessageKey>> = { 'in-app': 'install.inApp.intro', other: 'install.other.intro' }

/** The steps to install it by hand, for the browser it is open in. */
export function InstallDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const way = useInstallWay()
  const app = env.appName
  if (way === 'installed') return null
  return (
    <Dialog open onClose={onClose} title={t('install.button', { app })} closeLabel={t('common.close')}>
      <div className="install-steps" data-testid="install-steps">
        {way === 'prompt' ? (
          // The browser's prompt became ready while the steps were open.
          <Button
            variant="primary"
            onClick={() => {
              onClose()
              void openInstallPrompt()
            }}
          >
            {t('install.button', { app })}
          </Button>
        ) : (
          <>
            <p>{t(INTRO[way] ?? 'install.intro', { app })}</p>
            <ol>
              {STEPS[way].map((key) => (
                <li key={key}>{t(key, { app })}</li>
              ))}
            </ol>
            <p className="install-steps__note">{t('install.already')}</p>
          </>
        )}
      </div>
    </Dialog>
  )
}
