/**
 * Which data a production build uses, decided before Vite reads the .env files
 * (values already in the environment win over .env.production).
 *
 * - The live site (Cloudflare Pages' production branch, `main`, or any build
 *   outside Cloudflare): the live backend, always.
 * - Cloudflare Pages preview deploys (every other branch): demo data. Preview
 *   code is not reviewed yet, so it never talks to the live backend, and the
 *   backend does not accept preview addresses either.
 */
export const LIVE_API_BASE_URL = 'https://systembackendservice-506195874849.us-central1.run.app/api/v1'

export type BuildEnv = Record<string, string | undefined>

export function isCloudflarePreview(env: BuildEnv): boolean {
  return env.CF_PAGES === '1' && Boolean(env.CF_PAGES_BRANCH) && env.CF_PAGES_BRANCH !== 'main'
}

/** The variables to set for a production build (only those that change). */
export function productionDataSettings(env: BuildEnv): Record<string, string> {
  if (isCloudflarePreview(env)) return { VITE_DATA_SOURCE: 'fixtures' }
  const settings: Record<string, string> = {}
  // An unset or demo data source on the live site is a mistake: use the live backend.
  if (!env.VITE_DATA_SOURCE || env.VITE_DATA_SOURCE === 'fixtures') settings.VITE_DATA_SOURCE = 'http'
  if (!env.VITE_API_BASE_URL) settings.VITE_API_BASE_URL = LIVE_API_BASE_URL
  return settings
}
