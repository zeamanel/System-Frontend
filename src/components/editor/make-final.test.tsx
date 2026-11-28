import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { ToastProvider } from '../ui'
import { getRepositories } from '../../lib/repositories'
import { createEmptyDocument, createParagraph, serializeModel } from '../../lib/editor/model'
import { FinalError, finalizeDocument } from '../../lib/finals/client'
import { EditorWorkspace } from './EditorWorkspace'

vi.mock('../../lib/finals/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/finals/client')>()),
  finalizeDocument: vi.fn(),
}))

async function openEditor() {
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
            <EditorWorkspace document={doc} template={null} onBack={vi.fn()} refresh={refresh} />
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
    await waitFor(() => expect(finalizeDocument).toHaveBeenCalledWith(doc.id, false))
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
})
