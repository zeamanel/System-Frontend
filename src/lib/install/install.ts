import { useSyncExternalStore } from 'react'

/**
 * Installing SenedDesk from the browser. Chrome, Edge and Samsung Internet
 * hand the page an install prompt it can open from its own button; the others
 * need a few taps in their own menu, which the dialog spells out.
 */

/** How this browser installs it. `installed`: nothing to offer. */
export type InstallWay =
  | 'installed'
  /** The browser's own prompt is ready. */
  | 'prompt'
  /** By hand, from the browser's menus. */
  | 'ios'
  | 'mac'
  | 'android'
  | 'desktop'
  /** Inside another app's browser (Telegram, Facebook): it has to be opened in a real one first. */
  | 'in-app'
  /** A browser that cannot install web apps (Firefox on a computer). */
  | 'other'

/** Chromium's event (not in the DOM typings). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Set when installed from this browser: its tabs are not told that the app is already there. */
const INSTALLED_KEY = 'docuA4.installed'

/** The way without a prompt, from the browser's name for itself. */
export function wayFor(userAgent: string, touchPoints = 0): Exclude<InstallWay, 'installed' | 'prompt'> {
  // An iPad calls itself a Mac; a Mac has no touch screen.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)
  const android = /Android/.test(userAgent)
  if (/FBAN|FBAV|Instagram|Telegram|\bLine\/|TikTok|musical_ly/i.test(userAgent)) return 'in-app'
  if (android && /; wv\)/.test(userAgent)) return 'in-app'
  if (ios) return /Safari\//.test(userAgent) ? 'ios' : 'in-app'
  if (android) return 'android'
  if (/Firefox\//.test(userAgent)) return 'other'
  if (/Chrome\/|Edg\//.test(userAgent)) return 'desktop'
  return /Macintosh/.test(userAgent) && /Safari\//.test(userAgent) ? 'mac' : 'other'
}

/** Running as the installed app (home screen, desktop window, or the Play Store app), not in a browser tab. */
function runningInstalled(): boolean {
  const modes = ['standalone', 'minimal-ui', 'window-controls-overlay']
  return (
    (typeof window.matchMedia === 'function' && modes.some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches)) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function remembered(): boolean {
  try {
    return window.localStorage.getItem(INSTALLED_KEY) === '1'
  } catch {
    return false
  }
}

function remember(installed: boolean): void {
  try {
    if (installed) window.localStorage.setItem(INSTALLED_KEY, '1')
    else window.localStorage.removeItem(INSTALLED_KEY)
  } catch {
    // Storage unavailable: the button simply stays.
  }
}

let promptEvent: InstallPromptEvent | null = null
let way: InstallWay | null = null
const listeners = new Set<() => void>()

function currentWay(): InstallWay {
  if (runningInstalled() || remembered()) return 'installed'
  return promptEvent ? 'prompt' : wayFor(navigator.userAgent, navigator.maxTouchPoints)
}

function refresh(): void {
  way = currentWay()
  listeners.forEach((listener) => listener())
}

/** Called once, before the app is drawn: the browser offers its prompt early and only once. */
export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    // The button opens it, rather than a banner at a moment of the browser's choosing.
    event.preventDefault()
    promptEvent = event as InstallPromptEvent
    // Offered again, so it is not installed (any more).
    remember(false)
    refresh()
  })
  window.addEventListener('appinstalled', () => {
    promptEvent = null
    remember(true)
    refresh()
  })
}

/** Opens the browser's own prompt. It works once; after a "no" the browser may offer it again later. */
export async function openInstallPrompt(): Promise<void> {
  const event = promptEvent
  if (!event) return
  promptEvent = null
  try {
    await event.prompt()
    if ((await event.userChoice).outcome === 'accepted') remember(true)
  } catch {
    // Refused by the browser: the steps are offered instead.
  }
  refresh()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** How to install here. Pages written at build time say `installed`: the button appears once the page runs. */
export function useInstallWay(): InstallWay {
  return useSyncExternalStore(
    subscribe,
    () => (way ??= currentWay()),
    () => 'installed',
  )
}

/** Tests only: forget everything. */
export function resetInstall(): void {
  promptEvent = null
  way = null
}
