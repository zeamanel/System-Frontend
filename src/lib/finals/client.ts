import { env } from '../../config/env'
import { apiClient, ApiError } from '../api'
import type { DocumentCheckIssue } from '../document-check/check'

/**
 * Final documents: the owner makes a document final (locked, with a public
 * verification code on every PDF and Word copy) or reopens it; anyone with
 * the code checks a paper copy on /verify. Needs the server: demo mode says so.
 */

export interface DocumentFinal {
  code: string
  url: string
  version: number
  finalizedAt: string
  showText: boolean
  fingerprint: string
}

/** A document's final from the server, or null when it is not final (or the record is not one). */
export function readFinal(raw: unknown): DocumentFinal | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  if (typeof value.code !== 'string' || typeof value.url !== 'string' || !/^https?:\/\//.test(value.url)) return null
  return {
    code: value.code,
    url: value.url,
    version: typeof value.version === 'number' ? value.version : 0,
    finalizedAt: typeof value.finalizedAt === 'string' ? value.finalizedAt : '',
    showText: value.showText !== false,
    fingerprint: typeof value.fingerprint === 'string' ? value.fingerprint : '',
  }
}

export type FinalFailure = 'demo' | 'already-final' | 'empty' | 'problems' | 'failed'

export class FinalError extends Error {
  readonly reason: FinalFailure
  /** With `problems`: what would be sealed into the document. */
  readonly issues: DocumentCheckIssue[]
  constructor(reason: FinalFailure, issues: DocumentCheckIssue[] = []) {
    super(`Final document: ${reason}`)
    this.name = 'FinalError'
    this.reason = reason
    this.issues = issues
  }
}

const online = (): boolean => env.dataSource === 'http'

/** The problems in a DOCUMENT_HAS_PROBLEMS answer. */
function readIssues(details: unknown): DocumentCheckIssue[] {
  const list = (details as { issues?: unknown } | null | undefined)?.issues
  if (!Array.isArray(list)) return []
  return list.flatMap((raw: unknown, index) => {
    const value = (raw ?? {}) as Partial<DocumentCheckIssue>
    if (typeof value.code !== 'string' || typeof value.message !== 'string') return []
    return [
      {
        id: typeof value.id === 'string' ? value.id : `${value.code}:${index}`,
        severity: 'error' as const,
        code: value.code,
        message: value.message,
        ...(typeof value.blockId === 'string' ? { blockId: value.blockId } : {}),
        params: value.params && typeof value.params === 'object' ? value.params : {},
      },
    ]
  })
}

/**
 * Makes the document final as it is saved. A document with a gap, a wrong
 * amount in words or an impossible date is refused with `problems`, until the
 * owner has seen them and accepts.
 */
export async function finalizeDocument(documentId: string, showText: boolean, acceptProblems = false): Promise<DocumentFinal> {
  if (!online()) throw new FinalError('demo')
  try {
    const final = readFinal(await apiClient.post(`/documents/${encodeURIComponent(documentId)}/finalize`, { showText, ...(acceptProblems ? { acceptProblems } : {}) }, { auth: 'required' }))
    if (!final) throw new FinalError('failed')
    return final
  } catch (error) {
    if (error instanceof FinalError) throw error
    if (error instanceof ApiError && error.status === 409) {
      throw new FinalError(/empty/i.test(error.message) ? 'empty' : 'already-final')
    }
    if (error instanceof ApiError && error.code === 'DOCUMENT_HAS_PROBLEMS') throw new FinalError('problems', readIssues(error.details))
    throw new FinalError('failed')
  }
}

export async function reopenDocument(documentId: string): Promise<void> {
  if (!online()) throw new FinalError('demo')
  try {
    await apiClient.post(`/documents/${encodeURIComponent(documentId)}/reopen`, {}, { auth: 'required' })
  } catch (error) {
    // Already reopened (in another tab): the document is editable either way.
    if (error instanceof ApiError && error.status === 409) return
    throw new FinalError('failed')
  }
}

export interface Verification {
  status: 'final' | 'superseded'
  code: string
  title: string
  issuedBy: string | null
  language: string
  version: number
  finalizedAt: string
  supersededAt: string | null
  fingerprint: string
  /** The text as it was made final, block by block; null when the owner kept it off this page. */
  text: Array<{ type: string; texts: string[] }> | null
}

export type VerifyResult = { kind: 'found'; verification: Verification } | { kind: 'not-found' } | { kind: 'demo' } | { kind: 'failed' }

/** What a verification code stands for (public: no sign-in needed). */
export async function verifyDocument(code: string): Promise<VerifyResult> {
  if (!online()) return { kind: 'demo' }
  try {
    const raw = await apiClient.get<Record<string, unknown>>(`/verify/${encodeURIComponent(code)}`, { auth: 'optional' })
    if (typeof raw.code !== 'string' || typeof raw.title !== 'string') return { kind: 'failed' }
    const text = Array.isArray(raw.text)
      ? raw.text.flatMap((block) => {
          const value = block as { type?: unknown; texts?: unknown }
          const texts = Array.isArray(value.texts) ? value.texts.filter((item): item is string => typeof item === 'string') : []
          return texts.length > 0 ? [{ type: typeof value.type === 'string' ? value.type : 'paragraph', texts }] : []
        })
      : null
    return {
      kind: 'found',
      verification: {
        status: raw.status === 'superseded' ? 'superseded' : 'final',
        code: raw.code,
        title: raw.title,
        issuedBy: typeof raw.issuedBy === 'string' ? raw.issuedBy : null,
        language: typeof raw.language === 'string' ? raw.language : 'en',
        version: typeof raw.version === 'number' ? raw.version : 0,
        finalizedAt: typeof raw.finalizedAt === 'string' ? raw.finalizedAt : '',
        supersededAt: typeof raw.supersededAt === 'string' ? raw.supersededAt : null,
        fingerprint: typeof raw.fingerprint === 'string' ? raw.fingerprint : '',
        text,
      },
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { kind: 'not-found' }
    return { kind: 'failed' }
  }
}
