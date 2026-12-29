import { lazy, Suspense, useState } from 'react'
import type { ReactNode } from 'react'
import { openInstallPrompt, useInstallWay } from '../../lib/install/install'

/** Loaded only where the browser has no prompt of its own. */
const InstallDialog = lazy(() => import('./InstallDialog').then((module) => ({ default: module.InstallDialog })))

/**
 * "Install SenedDesk": the browser's own prompt where there is one, otherwise
 * the steps for this browser. Nothing where it is installed already.
 */
export function InstallButton({ className, label, children }: { className?: string; label?: string; children: ReactNode }) {
  const way = useInstallWay()
  const [open, setOpen] = useState(false)
  if (way === 'installed') return null
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        data-label={label}
        onClick={() => (way === 'prompt' ? void openInstallPrompt() : setOpen(true))}
        data-testid="install-button"
      >
        {children}
      </button>
      {open ? (
        <Suspense fallback={null}>
          <InstallDialog onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
