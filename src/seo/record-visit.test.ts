import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { recordVisit } from './record-visit'

const mode = vi.hoisted(() => ({ dataSource: 'http' }))
vi.mock('../config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../config/env')>()
  return { env: new Proxy(actual.env, { get: (target, key) => (key === 'dataSource' ? mode.dataSource : target[key as keyof typeof target]) }) }
})

const sent = () => (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.map(([url, init]) => ({ url: String(url), body: JSON.parse(String((init as RequestInit).body)) }))

beforeEach(() => {
  mode.dataSource = 'http'
  window.sessionStorage.clear()
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))))
})
afterEach(() => vi.unstubAllGlobals())

describe('recording a visit', () => {
  it('reports the page and referrer once per visit, and nothing identifying', () => {
    recordVisit({ path: '/am/document-templates/loan-agreement', referrer: 'https://www.perplexity.ai/search?q=x', locale: 'am' })
    const [call] = sent()
    expect(call.url).toMatch(/\/visits$/)
    expect(call.body).toEqual({ path: '/am/document-templates/loan-agreement', referrer: 'https://www.perplexity.ai/search?q=x', locale: 'am' })
    // No identifier is invented or stored beyond the "already counted" flag.
    expect(Object.keys(call.body).sort()).toEqual(['locale', 'path', 'referrer'])
    expect({ ...window.sessionStorage }).toEqual({ 'docuA4.visitCounted': '1' })

    recordVisit({ path: '/faq' })
    expect(sent()).toHaveLength(1)
  })

  it('counts only public landings, never a page behind sign-in or a private link', () => {
    for (const path of ['/', '/faq', '/om/about', '/document-templates', '/am/document-templates/cv', '/verify', '/answers/payroll-tax', '/calculators/payroll']) {
      window.sessionStorage.clear()
      recordVisit({ path })
    }
    expect(sent()).toHaveLength(8)

    vi.mocked(globalThis.fetch).mockClear()
    for (const path of ['/documents/abc', '/settings', '/review/secret-token', '/share/secret-token', '/verify/ABCD-1234', '/billing', '/organization']) {
      window.sessionStorage.clear()
      recordVisit({ path })
    }
    expect(sent()).toHaveLength(0)
  })

  it('stays silent in demo mode and never throws when the backend is unreachable', () => {
    mode.dataSource = 'fixtures'
    recordVisit({ path: '/faq' })
    expect(sent()).toHaveLength(0)

    mode.dataSource = 'http'
    window.sessionStorage.clear()
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('backend is off'))))
    expect(() => recordVisit({ path: '/faq' })).not.toThrow()
  })
})
