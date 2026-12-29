import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { createEmptyDocument, createImage, createParagraph, parseDocumentContent, serializeModel } from '../../lib/editor/model'
import type { DocumentDetailRecord, UpdateDocumentPayload } from '../../lib/repositories'
import { useDocumentEditor } from './useDocumentEditor'

const update = vi.hoisted(() => vi.fn())
vi.mock('../../hooks/use-documents', () => ({ useUpdateDocument: () => ({ mutateAsync: update }) }))

const KEY = 'docuA4.editor.buffer.doc-save'
const photo = (fill: string, chars: number) => `data:image/jpeg;base64,${fill.repeat(chars)}`
const record = (content: string, updatedAt: string, version = 1) =>
  ({ id: 'doc-save', title: 'Letter', language: 'en', content, answers: {}, updatedAt, version }) as unknown as DocumentDetailRecord
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)
const open = (doc: DocumentDetailRecord) => renderHook(() => useDocumentEditor({ document: doc, refresh: async () => null }), { wrapper })
type Editor = ReturnType<typeof open>['result']
const add = (editor: Editor, block: ReturnType<typeof createParagraph> | ReturnType<typeof createImage>) =>
  act(() => editor.current.updateModel((current) => ({ ...current, blocks: [...current.blocks, block] })))
const sent = (call: number) => (update.mock.calls[call][0] as { payload: UpdateDocumentPayload }).payload.content as string

describe('saving', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
    update.mockReset()
  })
  afterEach(() => vi.useRealTimers())

  it('sends what was typed while the last save was still on its way', async () => {
    const doc = record(serializeModel(createEmptyDocument('en')), 't1')
    const finish: Array<() => void> = []
    update.mockImplementation(
      () => new Promise((resolve) => finish.push(() => resolve({ updatedAt: `t${finish.length + 1}`, version: finish.length + 1 }))),
    )
    const { result } = open(doc)
    add(result, createParagraph('First words'))
    await act(() => vi.advanceTimersByTimeAsync(1600))
    expect(update).toHaveBeenCalledTimes(1)

    add(result, createParagraph('Last words'))
    await act(() => vi.advanceTimersByTimeAsync(300))
    await act(async () => finish[0]())
    // Not all of it is saved: the page must not say so, and the copy on this device stays.
    expect(result.current.status).toBe('unsaved')
    expect(window.localStorage.getItem(KEY)).toContain('Last words')

    await act(() => vi.advanceTimersByTimeAsync(1600))
    expect(update).toHaveBeenCalledTimes(2)
    expect(sent(1)).toContain('Last words')
    await act(async () => finish[1]())
    expect(result.current.status).toBe('saved')
    expect(window.localStorage.getItem(KEY)).toBeNull()
  })

  it('on a slow connection, the next save builds on the one before it (no false "changed elsewhere")', async () => {
    const doc = record(serializeModel(createEmptyDocument('en')), 't1')
    const finish: Array<() => void> = []
    update.mockImplementation(
      () => new Promise((resolve) => finish.push(() => resolve({ updatedAt: `t${finish.length + 1}`, version: finish.length + 1 }))),
    )
    const { result } = open(doc)
    add(result, createParagraph('First words'))
    await act(() => vi.advanceTimersByTimeAsync(1600))
    add(result, createParagraph('Typed during a slow save'))
    // Long enough for the next autosave to fall due while the first is still going.
    await act(() => vi.advanceTimersByTimeAsync(4000))
    expect(update).toHaveBeenCalledTimes(1)
    await act(async () => finish[0]())
    await act(() => vi.advanceTimersByTimeAsync(1600))
    expect(update).toHaveBeenCalledTimes(2)
    expect((update.mock.calls[1][0] as { payload: UpdateDocumentPayload }).payload).toMatchObject({ baseUpdatedAt: 't2', baseVersion: 2 })
    expect(sent(1)).toContain('Typed during a slow save')
  })

  it('keeps an ordinary photo in what it saves', async () => {
    update.mockResolvedValue({ updatedAt: 't2', version: 2 })
    const { result } = open(record(serializeModel(createEmptyDocument('en')), 't1'))
    const src = photo('a', 400_000)
    add(result, createImage(src, 'Shop front'))
    await act(() => vi.advanceTimersByTimeAsync(1600))
    expect(parseDocumentContent(sent(0), 'en')?.blocks.some((block) => block.type === 'image' && block.src === src)).toBe(true)
  })

  it('leaves saved photos out of the copy on this device, and puts them back when it is opened again', () => {
    const src = photo('b', 400_000)
    const saved = createEmptyDocument('en')
    saved.blocks = [createImage(src, 'Shop front')]
    const doc = record(serializeModel(saved), 't1')
    const first = open(doc)
    add(first.result, createParagraph('Typed before the phone died'))
    const copy = window.localStorage.getItem(KEY) ?? ''
    expect(copy).toContain('Typed before the phone died')
    expect(copy.length).toBeLessThan(5_000)

    update.mockRejectedValue(new Error('gone'))
    first.unmount()
    const again = open(doc)
    expect(again.result.current.recovered).toBe(true)
    expect(again.result.current.model.blocks[0]).toMatchObject({ type: 'image', src })
  })
})
