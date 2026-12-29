import { isSafeUrl } from './sanitize'
import type { DocumentModel } from './types'

/**
 * All the pictures of one document together. The server takes a document of
 * about 5 million characters; this leaves room for the text.
 */
export const MAX_DOCUMENT_PICTURE_CHARS = 4_200_000

const isPicture = (value: unknown): value is string => typeof value === 'string' && value.startsWith('data:image/')

/** Every embedded picture in a document (or any part of one), wherever it sits: blocks, side cells, photo boxes, signature lines. */
export function picturesIn(value: unknown): string[] {
  const found: string[] = []
  const visit = (node: unknown): void => {
    if (isPicture(node)) found.push(node)
    else if (Array.isArray(node)) node.forEach(visit)
    else if (typeof node === 'object' && node !== null) Object.values(node).forEach(visit)
  }
  visit(value)
  return found
}

/** Why a picture cannot go into this document: it would be lost on saving, or the document could not be saved. */
export function pictureProblem(model: DocumentModel, src: string): 'unusable' | 'full' | null {
  if (!isPicture(src) || !isSafeUrl(src)) return 'unusable'
  const used = picturesIn(model.blocks).reduce((sum, picture) => sum + picture.length, 0)
  return used + src.length > MAX_DOCUMENT_PICTURE_CHARS ? 'full' : null
}

// ---------- The copy of unsaved work kept in the browser ----------
// Browser storage holds about 5 MB for the whole site. A picture the saved
// document already has is written as a short mark instead, so a few photos do
// not fill it (and are not written again on every edit).

const MARK = 'saved-picture:'
const marks = new Map<string, string>()

/** A picture's mark: its length and a 53-bit hash of its data. */
function markOf(picture: string): string {
  const known = marks.get(picture)
  if (known) return known
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let index = 0; index < picture.length; index++) {
    const code = picture.charCodeAt(index)
    a = Math.imul(a ^ code, 2654435761)
    b = Math.imul(b ^ code, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  const mark = `${MARK}${picture.length}-${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`
  if (marks.size >= 100) marks.clear()
  marks.set(picture, mark)
  return mark
}

/** The pictures of a document as saved (its stored content: JSON text or an object). */
export function savedPictures(content: unknown): ReadonlySet<string> {
  if (typeof content !== 'string') return new Set(picturesIn(content))
  if (!content.includes('data:image/')) return new Set()
  try {
    return new Set(picturesIn(JSON.parse(content)))
  } catch {
    return new Set()
  }
}

/** JSON of unsaved work, with a mark in place of each picture the saved document has. */
export function packUnsaved(value: unknown, saved: ReadonlySet<string>): string {
  return JSON.stringify(value, (_key, part: unknown) => (isPicture(part) && saved.has(part) ? markOf(part) : part))
}

/** Reads it back, taking the marked pictures from the saved document. */
export function unpackUnsaved(raw: string, saved: ReadonlySet<string>): unknown {
  if (!raw.includes(MARK)) return JSON.parse(raw)
  const byMark = new Map([...saved].map((picture) => [markOf(picture), picture]))
  return JSON.parse(raw, (_key, part: unknown) => (typeof part === 'string' && part.startsWith(MARK) ? (byMark.get(part) ?? part) : part))
}
