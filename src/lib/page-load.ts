/**
 * Downloading the parts of the app. A part can fail to arrive: a weak
 * connection, or a page left open while a new version replaced its files.
 * It is tried again, then the page is reloaded once to get the current version.
 */

const RETRY_DELAYS_MS = [600, 1800]
/** After reloading by itself, the page does not do it again for this long: the person decides. */
const RELOAD_PAUSE_MS = 5 * 60_000
const RELOADED_AT_KEY = 'docuA4.reloadedAt'
const REFRESH_TIMEOUT_MS = 3000

/** How Chrome, Firefox, Safari and Vite word a part that did not arrive. */
const LOAD_ERROR = /dynamically imported module|importing a module script|unable to preload css|valid javascript mime type/i

export function isLoadError(error: unknown): boolean {
  return error instanceof Error && LOAD_ERROR.test(error.message)
}

const browserOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false

/**
 * A file that is not on the server is answered with the app's page, and the browser
 * keeps that answer as if it were the file: ask the server for it again.
 */
async function refreshFile(error: unknown): Promise<void> {
  const file = error instanceof Error ? /\/assets\/[\w.-]+/.exec(error.message)?.[0] : undefined
  if (!file) return
  await Promise.race([
    fetch(file, { cache: 'reload' }).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, REFRESH_TIMEOUT_MS)),
  ])
}

/** Runs a download again when it fails. With no connection it fails at once, and faults in the code are not repeated. */
export async function withRetry<T>(load: () => Promise<T>, delays: readonly number[] = RETRY_DELAYS_MS): Promise<T> {
  for (const delay of delays) {
    try {
      return await load()
    } catch (error) {
      if (!isLoadError(error) || browserOffline()) throw error
      await new Promise((resolve) => setTimeout(resolve, delay))
      await refreshFile(error)
    }
  }
  return load()
}

/** Reloads the page for someone who asked for it, or because the connection is back. */
export async function reloadPage(error: unknown): Promise<void> {
  await refreshFile(error)
  window.location.reload()
}

/**
 * Reloads the page for a part that did not arrive. Answers false, and does
 * nothing, for other errors, with no connection, or when it reloaded a moment ago.
 */
export function reloadAfterLoadError(error: unknown, reload: () => void = () => window.location.reload()): boolean {
  if (!isLoadError(error) || browserOffline()) return false
  try {
    const last = Number(window.sessionStorage.getItem(RELOADED_AT_KEY) ?? 0)
    if (Date.now() - last < RELOAD_PAUSE_MS) return false
    window.sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
  } catch {
    // Without storage it could reload for ever: leave it to the person.
    return false
  }
  void refreshFile(error).then(reload)
  return true
}
