import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient, isUnpackedTooLarge } from '../api'
import { readTableFile } from './table'

const mode = vi.hoisted(() => ({ dataSource: 'http' }))
vi.mock('../../config/env', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../config/env')>()
  return { env: new Proxy(actual.env, { get: (target, key) => (key === 'dataSource' ? mode.dataSource : target[key as keyof typeof target]) }) }
})

afterEach(() => {
  vi.restoreAllMocks()
})

// The server's envelope puts the reason beside the code; the client reads it into `details`.
const answer = (status: number, { code, message, ...details }: Record<string, unknown>) =>
  vi.spyOn(apiClient, 'post').mockRejectedValue(new ApiError(status, String(message), String(code), Object.keys(details).length ? details : undefined))

describe('a file that unpacks to too much', () => {
  it('is told apart from a file too big to upload', async () => {
    const bytes = new Uint8Array([0x50, 0x4b, 3, 4])
    // jsdom's File has no arrayBuffer().
    const sheet = Object.assign(new File([bytes], 'staff.xlsx'), { arrayBuffer: () => Promise.resolve(bytes.buffer) })
    answer(413, { code: 'PAYLOAD_TOO_LARGE', message: 'This file unpacks to more than 64 MB…', reason: 'UNPACKED_TOO_LARGE', maxUnpackedMb: 64 })
    expect(await readTableFile(sheet)).toEqual({ ok: false, reason: 'unpacked-too-large' })

    vi.restoreAllMocks()
    answer(413, { code: 'PAYLOAD_TOO_LARGE', message: 'The file is larger than 4 MB' })
    expect(await readTableFile(sheet)).toEqual({ ok: false, reason: 'too-large' })
  })

  it('is recognised only by its reason', () => {
    expect(isUnpackedTooLarge(new ApiError(413, 'x', 'PAYLOAD_TOO_LARGE', { reason: 'UNPACKED_TOO_LARGE' }))).toBe(true)
    expect(isUnpackedTooLarge(new ApiError(413, 'x', 'PAYLOAD_TOO_LARGE'))).toBe(false)
    expect(isUnpackedTooLarge(new ApiError(422, 'x', 'X', { reason: 'UNPACKED_TOO_LARGE' }))).toBe(false)
    expect(isUnpackedTooLarge(new Error('x'))).toBe(false)
  })
})
