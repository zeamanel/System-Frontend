import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '../api'
import { FinalError, finalizeDocument, readFinal, reopenDocument, verifyDocument } from './client'

const mode = vi.hoisted(() => ({ dataSource: 'http' }))
vi.mock('../../config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../config/env')>()
  return { env: new Proxy(actual.env, { get: (target, key) => (key === 'dataSource' ? mode.dataSource : target[key as keyof typeof target]) }) }
})

const FINAL = { code: '7Q2K-9XTR-M4PA', url: 'https://app.example/verify/7Q2K-9XTR-M4PA', version: 4, finalizedAt: '2026-11-28T09:00:00.000Z', showText: true, fingerprint: '3F2A 9C10 77B4 E0D1' }

beforeEach(() => {
  mode.dataSource = 'http'
  vi.restoreAllMocks()
})

describe('final documents client', () => {
  it('reads a final, and nothing that is not one', () => {
    expect(readFinal(FINAL)).toEqual(FINAL)
    expect(readFinal(null)).toBeNull()
    expect(readFinal({ code: 'X', url: 'javascript:alert(1)' })).toBeNull()
  })

  it('makes a document final, and names why it could not', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce(FINAL)
    expect(await finalizeDocument('doc-1', false)).toEqual(FINAL)
    expect(post).toHaveBeenCalledWith('/documents/doc-1/finalize', { showText: false }, { auth: 'required' })
    const reason = async (error: unknown) => {
      post.mockRejectedValueOnce(error)
      const caught = await finalizeDocument('doc-1', true).catch((e: unknown) => e)
      return (caught as FinalError).reason
    }
    expect(await reason(new ApiError(409, 'An empty document cannot be made final.', 'CONFLICT'))).toBe('empty')
    expect(await reason(new ApiError(409, 'This document is already final.', 'CONFLICT'))).toBe('already-final')
    expect(await reason(new ApiError(500, 'x'))).toBe('failed')
    mode.dataSource = 'fixture'
    expect(((await finalizeDocument('doc-1', true).catch((e: unknown) => e)) as FinalError).reason).toBe('demo')
  })

  it('reopens, quietly when it was already reopened', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValueOnce(undefined)
    await reopenDocument('doc-1')
    expect(post).toHaveBeenCalledWith('/documents/doc-1/reopen', {}, { auth: 'required' })
    post.mockRejectedValueOnce(new ApiError(409, 'This document is not final.'))
    await expect(reopenDocument('doc-1')).resolves.toBeUndefined()
  })

  it('checks a code without signing in, and says when no document has it', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      status: 'superseded',
      code: FINAL.code,
      title: 'Employment certificate',
      issuedBy: 'Addis Transport PLC',
      language: 'en',
      version: 4,
      finalizedAt: FINAL.finalizedAt,
      supersededAt: '2026-11-29T09:00:00.000Z',
      fingerprint: FINAL.fingerprint,
      text: [{ type: 'paragraph', texts: ['Abebe Kebede worked here.', 5] }, { type: 'heading', texts: [] }],
    })
    const found = await verifyDocument('7q2k 9xtr m4pa')
    expect(get).toHaveBeenCalledWith('/verify/7q2k%209xtr%20m4pa', { auth: 'optional' })
    expect(found).toMatchObject({ kind: 'found', verification: { status: 'superseded', issuedBy: 'Addis Transport PLC', text: [{ type: 'paragraph', texts: ['Abebe Kebede worked here.'] }] } })
    get.mockRejectedValueOnce(new ApiError(404, 'No document has this verification code.'))
    expect(await verifyDocument('ABCD-EFGH-JKMN')).toEqual({ kind: 'not-found' })
    mode.dataSource = 'fixture'
    expect(await verifyDocument('ABCD-EFGH-JKMN')).toEqual({ kind: 'demo' })
  })
})
