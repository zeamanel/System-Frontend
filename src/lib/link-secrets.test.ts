import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from './api'
import { addReviewComment, decideReview, getPublicReview } from './reviews/client'
import { answerSharedRequest, declineSharedRequest, getSharedRequest, uploadSharedLogo } from './data/client'

const mode = vi.hoisted(() => ({ dataSource: 'http' }))
vi.mock('../config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../config/env')>()
  return { env: new Proxy(actual.env, { get: (target, key) => (key === 'dataSource' ? mode.dataSource : target[key as keyof typeof target]) }) }
})

const SECRET = 'Zk3vQ9_aLm2-Xc7RtY1pW0eB1234567'

beforeEach(() => {
  vi.restoreAllMocks()
})

/** Every URL the client asked for, and every header it sent. */
function calls(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls.map((call) => ({ url: String(call[0]), sent: JSON.stringify(call.slice(1)) }))
}

// Link secrets travel in a header: URLs end up in request logs (ours, Cloud Run's).
describe('link secrets stay out of API URLs', () => {
  it('review links', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({})
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({})
    await getPublicReview(SECRET)
    await addReviewComment(SECRET, { name: 'Selam', body: 'Fine' })
    await decideReview(SECRET, { name: 'Selam', decision: 'approve' })
    const made = [...calls(get), ...calls(post)]
    expect(made.map((c) => c.url)).toEqual(['/reviews/link', '/reviews/link/comments', '/reviews/link/decision'])
    for (const call of made) {
      expect(call.url).not.toContain(SECRET)
      expect(call.sent).toContain(`"X-Link-Token":"${SECRET}"`)
    }
  })

  it('data-request links, the logo upload included', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({})
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({})
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"logo":true}', { status: 200 }))
    await getSharedRequest(SECRET)
    await answerSharedRequest(SECRET, { full_name: 'Tigist' })
    await declineSharedRequest(SECRET)
    await uploadSharedLogo(SECRET, new File([new Uint8Array([137, 80, 78, 71])], 'logo.png', { type: 'image/png' }))
    const made = [...calls(get), ...calls(post)]
    expect(made.map((c) => c.url)).toEqual(['/data-requests/link', '/data-requests/link/answer', '/data-requests/link/decline'])
    for (const call of made) {
      expect(call.url).not.toContain(SECRET)
      expect(call.sent).toContain(`"X-Link-Token":"${SECRET}"`)
    }
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/data-requests\/link\/logo$/)
    expect(init.headers).toMatchObject({ 'X-Link-Token': SECRET, 'content-type': 'image/png' })
  })
})
