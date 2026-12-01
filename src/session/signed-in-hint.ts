/**
 * Whether this browser was signed in last time. Firebase restores a sign-in
 * a moment after the page opens; until then, the home address (/) shows the
 * public home page to people who were not signed in, instead of a spinner.
 */
const KEY = 'docuA4.signedIn'

export function rememberSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) globalThis.localStorage?.setItem(KEY, '1')
    else globalThis.localStorage?.removeItem(KEY)
  } catch {
    // Storage unavailable: the home address shows a spinner while the session loads.
  }
}

export function probablySignedIn(): boolean {
  try {
    return globalThis.localStorage?.getItem(KEY) === '1'
  } catch {
    return false
  }
}
