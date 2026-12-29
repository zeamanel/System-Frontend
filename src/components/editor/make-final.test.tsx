import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { ToastProvider } from '../ui'
import { getRepositories } from '../../lib/repositories'
import type { TemplateDetail } from '../../lib/repositories'
import { createEmptyDocument, createParagraph, serializeModel } from '../../lib/editor/model'
import { FinalError, finalizeDocument } from '../../lib/finals/client'
import { EditorWorkspace } from './EditorWorkspace'

vi.mock('../../lib/finals/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/finals/client')>()),
  finalizeDocument: vi.fn(),
}))

async function openEditor(template: TemplateDetail | null = null) {
  const repos = getRepositories()
  const created = await repos.documents.create({
    title: 'Employment certificate',
    language: 'en',
    content: serializeModel({ ...createEmptyDocument('en'), blocks: [createParagraph('Abebe Kebede worked here as a driver.')] }),
  })
  const doc = (await repos.documents.get(created.id))!
  const refresh = vi.fn(async () => repos.documents.get(created.id))
  window.innerWidth = 1600
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <I18nProvider>
          <ToastProvider>
            <EditorWorkspace document={doc} template={template} onBack={vi.fn()} refresh={refresh} />
          </ToastProvider>
        </I18nProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
  await screen.findByTestId('editor-title-input')
  return { doc, refresh }
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('Make final', () => {
  it('explains, saves, makes the document final with the chosen option, and reloads it', async () => {
    vi.mocked(finalizeDocument).mockResolvedValue({
      code: '7Q2K-9XTR-M4PA',
      url: 'https://app.example/verify/7Q2K-9XTR-M4PA',
      version: 2,
      finalizedAt: '2026-11-28T09:00:00.000Z',
      showText: false,
      fingerprint: '3F2A 9C10 77B4 E0D1',
    })
    const { doc, refresh } = await openEditor()
    fireEvent.click(screen.getAllByRole('button', { name: 'Export' })[0])
    fireEvent.click(await screen.findByTestId('editor-make-final'))
    const dialog = await screen.findByRole('dialog', { name: 'Make this document final' })
    expect(dialog).toHaveTextContent('nobody can change it until you reopen it')
    fireEvent.click(within(dialog).getByTestId('final-show-text'))
    fireEvent.click(within(dialog).getByTestId('final-confirm'))
    await waitFor(() => expect(finalizeDocument).toHaveBeenCalledWith(doc.id, false, false))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(await screen.findByText('The document is final. Verification code 7Q2K-9XTR-M4PA.')).toBeInTheDocument()
  })

  it('keeps the dialog open with the reason when it cannot', async () => {
    vi.mocked(finalizeDocument).mockRejectedValue(new FinalError('demo'))
    await openEditor()
    fireEvent.click(screen.getAllByRole('button', { name: 'Export' })[0])
    fireEvent.click(await screen.findByTestId('editor-make-final'))
    const dialog = await screen.findByRole('dialog', { name: 'Make this document final' })
    fireEvent.click(within(dialog).getByTestId('final-confirm'))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('need the online service')
  })

  const openDialog = async () => {
    fireEvent.click(screen.getAllByRole('button', { name: 'Export' })[0])
    fireEvent.click(await screen.findByTestId('editor-make-final'))
    return screen.findByRole('dialog', { name: 'Make this document final' })
  }
  const GAP = { id: 'PLACEHOLDER:1:0', severity: 'error' as const, code: 'PLACEHOLDER', message: 'gap', params: { text: '[Employee name]' } }

  it('stops at mistakes, and goes on only when the person says so', async () => {
    vi.mocked(finalizeDocument)
      .mockRejectedValueOnce(new FinalError('problems', [GAP]))
      .mockResolvedValueOnce({ code: '7Q2K-9XTR-M4PA', url: 'u', version: 2, finalizedAt: '2026-11-28T09:00:00.000Z', showText: true, fingerprint: 'f' })
    const { doc } = await openEditor()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByTestId('final-confirm'))
    const problems = await within(dialog).findByTestId('final-problems')
    expect(problems).toHaveTextContent('1 problem')
    expect(problems).toHaveTextContent('[Employee name]')
    expect(within(dialog).queryByTestId('final-confirm')).toBeNull()

    fireEvent.click(within(dialog).getByTestId('final-anyway'))
    await waitFor(() => expect(finalizeDocument).toHaveBeenLastCalledWith(doc.id, true, true))
    expect(await screen.findByText('The document is final. Verification code 7Q2K-9XTR-M4PA.')).toBeInTheDocument()
  })

  it('shows the mistakes in the assistant to fix them', async () => {
    vi.mocked(finalizeDocument).mockRejectedValue(new FinalError('problems', [GAP]))
    await openEditor()
    const dialog = await openDialog()
    fireEvent.click(within(dialog).getByTestId('final-confirm'))
    fireEvent.click(await within(dialog).findByTestId('final-review'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Make this document final' })).toBeNull())
    expect((await screen.findAllByText(/\[Employee name\]/)).length).toBeGreaterThan(0)
    expect(finalizeDocument).toHaveBeenCalledTimes(1)
  })

  it('keeps the text of a personal kind of document off the public page unless ticked', async () => {
    const { templates } = getRepositories()
    const { id } = (await templates.list('en')).find(({ category }) => category === 'employment_hr')!
    const template = await templates.get(id, 'en')
    await openEditor(template)
    const dialog = await openDialog()
    expect(within(dialog).getByTestId('final-show-text')).not.toBeChecked()
    expect(within(dialog).getByTestId('final-personal')).toBeInTheDocument()
  })
})

describe('Ctrl+P and Ctrl+S in the editor', () => {
  const press = (init: KeyboardEventInit): boolean => {
    const event = new KeyboardEvent('keydown', { ctrlKey: true, bubbles: true, cancelable: true, ...init })
    document.dispatchEvent(event)
    return event.defaultPrevented
  }

  it('prints through the check, also with an Amharic keyboard, and never saves the web page', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    await openEditor()
    expect(press({ key: 's', code: 'KeyS' })).toBe(true)
    expect(press({ key: 'p', code: 'KeyP', shiftKey: true })).toBe(false)
    expect(print).not.toHaveBeenCalled()
    expect(press({ key: 'ፕ', code: 'KeyP' })).toBe(true)
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1), { timeout: 3000 })
  })
})
