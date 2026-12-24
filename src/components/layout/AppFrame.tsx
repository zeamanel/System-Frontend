import { useEffect } from 'react'
import { registerServiceWorker } from '../../lib/offline/register-service-worker'
import { OnboardingGate } from '../onboarding/OnboardingGate'
import { AppShell } from './AppShell'

/**
 * The frame of the signed-in app. Its own download: visitors on the public
 * pages do not need it. The app's files are kept for offline use from here
 * on, so only people who use the app download them all.
 */
export default function AppFrame() {
  useEffect(registerServiceWorker, [])
  return (
    <OnboardingGate>
      <AppShell />
    </OnboardingGate>
  )
}
