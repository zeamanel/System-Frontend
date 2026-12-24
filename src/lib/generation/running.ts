/**
 * Which documents the AI is writing right now, kept on this device: someone who
 * starts a document, leaves it for another and comes back finds the writing
 * where it is, instead of an empty page. Holds only ids; the server has the rest.
 */
const KEY = 'docuA4.generation.running'
/** Long after any job has ended: what is left then was never opened again. */
const FORGET_AFTER_MS = 24 * 60 * 60 * 1000

type Running = Record<string, { requestId: string; startedAt: number }>

const listeners = new Set<() => void>()

function read(): Running {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '{}')
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {}
    return Object.fromEntries(
      Object.entries(stored as Running).filter(
        ([, entry]) => typeof entry?.requestId === 'string' && Date.now() - entry.startedAt < FORGET_AFTER_MS,
      ),
    )
  } catch {
    return {}
  }
}

function write(running: Running): void {
  try {
    if (Object.keys(running).length === 0) window.localStorage.removeItem(KEY)
    else window.localStorage.setItem(KEY, JSON.stringify(running))
  } catch {
    // Storage full or unavailable: the document still arrives, without its progress after leaving.
  }
  listeners.forEach((listener) => listener())
}

export function rememberGeneration(documentId: string, requestId: string): void {
  write({ ...read(), [documentId]: { requestId, startedAt: Date.now() } })
}

/** The job's result (or failure) has been shown in its document. */
export function forgetGeneration(documentId: string, requestId: string): void {
  const { [documentId]: entry, ...rest } = read()
  // A newer job for the same document stays.
  if (entry?.requestId === requestId) write(rest)
}

export function runningGeneration(documentId: string): string | null {
  const running = read()
  return Object.hasOwn(running, documentId) ? (running[documentId]?.requestId ?? null) : null
}

export function subscribeToGenerations(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
