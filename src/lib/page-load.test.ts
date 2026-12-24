import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isLoadError, reloadAfterLoadError, withRetry } from './page-load'

const missing = () => new TypeError('Failed to fetch dynamically imported module: https://seneddesk.test/assets/BillingPage-abc123.js')
const offline = (value: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(!value)

beforeEach(() => {
  window.sessionStorage.clear()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('')))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('downloading a part of the app', () => {
  it('knows a part that did not arrive in every browser, and not other faults', () => {
    expect(isLoadError(missing())).toBe(true)
    expect(isLoadError(new TypeError('error loading dynamically imported module: https://x/assets/a.js'))).toBe(true)
    expect(isLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isLoadError(new TypeError("'text/html' is not a valid JavaScript MIME type."))).toBe(true)
    expect(isLoadError(new Error('Unable to preload CSS for /assets/a.css'))).toBe(true)
    expect(isLoadError(new TypeError("Cannot read properties of undefined (reading 'id')"))).toBe(false)
    expect(isLoadError('text')).toBe(false)
  })

  it('tries again, and gives up after the last try', async () => {
    const works = vi.fn().mockRejectedValueOnce(missing()).mockResolvedValue('page')
    await expect(withRetry(works, [0, 0])).resolves.toBe('page')
    expect(works).toHaveBeenCalledTimes(2)
    // The wrong answer the browser may have kept is replaced before trying again.
    expect(fetch).toHaveBeenCalledWith('/assets/BillingPage-abc123.js', { cache: 'reload' })
    const never = vi.fn().mockImplementation(() => Promise.reject(missing()))
    await expect(withRetry(never, [0, 0])).rejects.toThrow('dynamically imported')
    expect(never).toHaveBeenCalledTimes(3)
  })

  it('does not repeat a fault in the code, nor wait when there is no connection', async () => {
    const broken = vi.fn().mockRejectedValue(new Error('broken'))
    await expect(withRetry(broken, [0, 0])).rejects.toThrow('broken')
    expect(broken).toHaveBeenCalledTimes(1)
    offline(true)
    const load = vi.fn().mockRejectedValue(missing())
    await expect(withRetry(load, [0, 0])).rejects.toThrow()
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('reloads once, after asking the server for the file again', async () => {
    const reload = vi.fn()
    expect(reloadAfterLoadError(missing(), reload)).toBe(true)
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1))
    expect(fetch).toHaveBeenCalledWith('/assets/BillingPage-abc123.js', { cache: 'reload' })
    // Still missing after that: no reload for ever.
    expect(reloadAfterLoadError(missing(), reload)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('never reloads for other faults or with no connection', () => {
    const reload = vi.fn()
    expect(reloadAfterLoadError(new Error('broken'), reload)).toBe(false)
    offline(true)
    expect(reloadAfterLoadError(missing(), reload)).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})
