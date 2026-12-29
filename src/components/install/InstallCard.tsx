import './install.css'

import { useState } from 'react'
import { env } from '../../config/env'
import { useI18n } from '../../i18n'
import { useInstallWay } from '../../lib/install/install'
import { DownloadIcon, XIcon } from '../icons'
import { InstallButton } from './InstallButton'

const DISMISSED_KEY = 'docuA4.installCard.dismissed'

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === '1'
  } catch {
    return false
  }
}

/** On the home page: SenedDesk can be installed. Gone for good on this device once dismissed (the menu keeps the button). */
export function InstallCard() {
  const { t } = useI18n()
  const way = useInstallWay()
  const [dismissed, setDismissed] = useState(wasDismissed)
  if (dismissed || way === 'installed' || way === 'other') return null
  const dismiss = (): void => {
    setDismissed(true)
    try {
      window.localStorage.setItem(DISMISSED_KEY, '1')
    } catch {
      // Storage unavailable: it comes back next time.
    }
  }
  return (
    <section className="install-card" aria-labelledby="install-card-title" data-testid="install-card">
      <img src="/favicon.svg" alt="" width={40} height={40} className="install-card__icon" />
      <div className="install-card__text">
        <h2 id="install-card-title">{t('install.card.title', { app: env.appName })}</h2>
        <p>{t('install.card.body')}</p>
      </div>
      <InstallButton className="btn btn--secondary btn--md install-card__action">
        <DownloadIcon size={16} />
        {t('install.button', { app: env.appName })}
      </InstallButton>
      <button type="button" className="install-card__close" onClick={dismiss} aria-label={t('install.card.dismiss')} title={t('install.card.dismiss')}>
        <XIcon size={16} />
      </button>
    </section>
  )
}
