import { describe, expect, it } from 'vitest'
import { isCloudflarePreview, LIVE_API_BASE_URL, productionDataSettings } from '../../build-settings'

describe('production build settings', () => {
  it('builds Cloudflare preview deploys with demo data, never the live backend', () => {
    const preview = { CF_PAGES: '1', CF_PAGES_BRANCH: 'claude/some-feature', VITE_DATA_SOURCE: 'http' }
    expect(isCloudflarePreview(preview)).toBe(true)
    expect(productionDataSettings(preview)).toEqual({ VITE_DATA_SOURCE: 'fixtures' })
  })

  it('builds the live site (main, or outside Cloudflare) against the live backend', () => {
    expect(productionDataSettings({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main', VITE_DATA_SOURCE: 'http', VITE_API_BASE_URL: 'https://api.example/api/v1' })).toEqual({})
    expect(productionDataSettings({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main', VITE_DATA_SOURCE: 'fixtures' })).toEqual({
      VITE_DATA_SOURCE: 'http',
      VITE_API_BASE_URL: LIVE_API_BASE_URL,
    })
    expect(isCloudflarePreview({})).toBe(false)
    expect(isCloudflarePreview({ CF_PAGES: '1' })).toBe(false)
    expect(productionDataSettings({})).toEqual({ VITE_DATA_SOURCE: 'http', VITE_API_BASE_URL: LIVE_API_BASE_URL })
  })
})
