import { describe, expect, it } from 'vitest'
import { createEmptyDocument, createImage, createParagraph, parseDocumentContent, serializeModel } from './model'
import { MAX_DOCUMENT_PICTURE_CHARS, packUnsaved, pictureProblem, picturesIn, savedPictures, unpackUnsaved } from './pictures'
import { isSafeUrl, MAX_PICTURE_CHARS } from './sanitize'
import type { Block, DocumentModel } from './types'

const photo = (fill: string, chars = 400_000) => `data:image/jpeg;base64,${fill.repeat(chars)}`
const withBlocks = (blocks: Block[]): DocumentModel => ({ ...createEmptyDocument('en'), blocks })

describe('pictures survive saving', () => {
  it('keeps an ordinary photo wherever it sits: on the page, beside text, in a photo box, on a signature line', () => {
    const places = ['a', 'b', 'c', 'd', 'e'].map((fill) => photo(fill))
    const model = withBlocks([
      createImage(places[0], 'Shop'),
      { ...createParagraph('Text'), secondaryImage: { src: places[1], alt: '' } },
      { ...createParagraph('CV'), photoBox: { size: '3x4', src: places[2], alt: '' } },
      {
        id: 's',
        type: 'signature',
        parties: [{ id: 'p', label: 'Seller', name: '', date: '', signatureImage: { src: places[3], alt: '' }, stampImage: { src: places[4], alt: '' } }],
      },
    ])
    const reopened = parseDocumentContent(serializeModel(model), 'en')
    expect(new Set(picturesIn(reopened?.blocks))).toEqual(new Set(places))
  })

  it('still limits web addresses, and refuses a picture past the limit', () => {
    expect(isSafeUrl(`https://example.com/${'a'.repeat(64_000)}`)).toBe(false)
    expect(isSafeUrl(photo('a', MAX_PICTURE_CHARS))).toBe(false)
  })
})

describe('pictureProblem', () => {
  it('says when a picture would be lost, and when the document has no room left', () => {
    const model = withBlocks([createImage(photo('a', 2_000_000), ''), createImage(photo('b', 2_000_000), '')])
    expect(pictureProblem(model, photo('c', 100_000))).toBeNull()
    expect(pictureProblem(model, photo('c', 300_000))).toBe('full')
    expect(pictureProblem(model, 'https://example.com/a.png')).toBe('unusable')
    expect(pictureProblem(model, 'blob:https://example.com/1')).toBe('unusable')
    expect(MAX_DOCUMENT_PICTURE_CHARS).toBeLessThan(5_000_000)
  })
})

describe('the copy of unsaved work', () => {
  it('writes a mark for a saved picture and keeps a new one whole', () => {
    const [old, fresh] = [photo('a'), photo('b', 90_000)]
    const saved = savedPictures(serializeModel(withBlocks([createImage(old, 'Old')])))
    const work = { model: withBlocks([createImage(old, 'Old'), createImage(fresh, 'New')]), title: 'T' }
    const raw = packUnsaved(work, saved)
    expect(raw.length).toBeLessThan(100_000)
    expect(raw).toContain(fresh)
    expect(unpackUnsaved(raw, saved)).toEqual(JSON.parse(JSON.stringify(work)))
  })

  it('tells pictures of the same length apart', () => {
    const [one, two] = [photo('a'), photo('b')]
    const saved = savedPictures({ blocks: [{ src: one }, { src: two }] })
    expect(unpackUnsaved(packUnsaved([two, one], saved), saved)).toEqual([two, one])
  })
})
