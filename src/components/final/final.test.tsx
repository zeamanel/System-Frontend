import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { ToastProvider } from '../ui'
import { reopenDocument, verifyDocument, type DocumentFinal } from '../../lib/finals/client'
import { downloadExport } from '../../lib/export/download'
import { createEmptyDocument, createHeading, createParagraph, serializeModel } from '../../lib/editor/model'
import type { DocumentDetailRecord } from '../../lib/repositories'
import { FinalDocumentView } from './FinalDocumentView'
import VerifyPage from '../../pages/VerifyPage'

vi.mock('../../lib/finals/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/finals/client')>()),
  reopenDocument: vi.fn(),
  verifyDocument: vi.fn(),
}))
vi.mock('../../lib/export/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/export/download')>()),
  downloadExport: vi.fn(async () => undefined),
}))
// The language menu needs the app's preferences; not under test here.
vi.mock('../layout/RegionMenu', () => ({ RegionMenu: () => null }))
const exportRequest = vi.hoisted(() => ({ mutateAsync: vi.fn(async () => ({ id: 'e1', path: '/exports/e1/download?token=abc' })), isPending: false }))
vi.mock('../../hooks/use-documents', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../hooks/use-documents')>()),
  useCreateExportRequest: () => exportRequest,
}))

const FINAL: DocumentFinal = {
  code: '7Q2K-9XTR-M4PA',
  url: 'https://app.example/verify/7Q2K-9XTR-M4PA',
  version: 4,
  finalizedAt: '2026-11-28T09:00:00.000Z',
  showText: true,
  fingerprint: '3F2A 9C10 77B4 E0D1',
}

const doc = (): DocumentDetailRecord & { final: DocumentFinal } => ({
  id: 'doc-1',
  title: 'Employment certificate',
  templateId: null,
  templateTitle: null,
  status: 'ready',
  language: 'en',
  createdAt: '2026-11-20T09:00:00.000Z',
  updatedAt: '2026-11-28T09:00:00.000Z',
  access: 'owner',
  content: serializeModel({ ...createEmptyDocument('en'), blocks: [createHeading('Employment certificate', 1), createParagraph('Abebe Kebede worked here as a driver.')] }),
  final: FINAL,
})

const wrap = (ui: React.ReactNode, path = '/') => (
  <MemoryRouter initialEntries={[path]}>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <ToastProvider>{ui}</ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  </MemoryRouter>
)

beforeEach(() => vi.clearAllMocks())

describe('A final document', () => {
  it('opens read only, with its code, a link to its verification page, and the server PDF and Word file', async () => {
    render(wrap(<FinalDocumentView document={doc()} onBack={vi.fn()} onCopy={vi.fn()} copying={false} onOpenDocument={vi.fn()} onReopened={vi.fn()} />))
    expect(screen.getByText('Final')).toBeInTheDocument()
    expect(screen.getByTestId('final-notice')).toHaveTextContent('Verification code 7Q2K-9XTR-M4PA')
    expect(screen.getByRole('link', { name: 'Open the verification page' })).toHaveAttribute('href', FINAL.url)
    expect(document.querySelector('[contenteditable="true"]')).toBeNull()

    fireEvent.click(screen.getByTestId('final-docx'))
    await waitFor(() => expect(downloadExport).toHaveBeenCalledWith(expect.stringContaining('/exports/e1/download?token=abc'), 'Employment certificate.docx'))
    expect(exportRequest.mutateAsync).toHaveBeenCalledWith({ documentId: 'doc-1', format: 'docx' })

    // Print opens the server's PDF, inline, in a new tab.
    const tab = { location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
    fireEvent.click(screen.getByTestId('final-print'))
    await waitFor(() => expect(tab.location.href).toMatch(/\/exports\/e1\/download\?token=abc&disposition=inline$/))
  })

  it('reopens after asking, and reloads the document', async () => {
    vi.mocked(reopenDocument).mockResolvedValue()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onReopened = vi.fn()
    render(wrap(<FinalDocumentView document={doc()} onBack={vi.fn()} onCopy={vi.fn()} copying={false} onOpenDocument={vi.fn()} onReopened={onReopened} />))
    fireEvent.click(screen.getByTestId('final-reopen'))
    await waitFor(() => expect(onReopened).toHaveBeenCalled())
    expect(reopenDocument).toHaveBeenCalledWith('doc-1')
    expect(await screen.findByText('The document is open for editing again.')).toBeInTheDocument()
  })

  it('gives a colleague the sealed copy, and nothing only the owner may do', async () => {
    const theirs = { ...doc(), access: 'view' as const, shared: true, ownerName: 'Selam Tesfaye' }
    render(wrap(<FinalDocumentView document={theirs} onBack={vi.fn()} onCopy={vi.fn()} copying={false} onOpenDocument={vi.fn()} onReopened={vi.fn()} />))
    expect(screen.getByTestId('final-notice')).toHaveTextContent('Verification code 7Q2K-9XTR-M4PA')
    expect(screen.getByText('Shared by Selam Tesfaye. Only they can open it for editing again.')).toBeInTheDocument()
    expect(screen.queryByTestId('final-reopen')).toBeNull()
    expect(screen.queryByTestId('final-end-date')).toBeNull()

    // Ctrl+P prints the sealed PDF, not the screen.
    const tab = { location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
    fireEvent.keyDown(document, { key: 'p', code: 'KeyP', ctrlKey: true })
    await waitFor(() => expect(tab.location.href).toMatch(/disposition=inline$/))
  })
})

describe('The verification page', () => {
  const page = (path: string) =>
    render(
      wrap(
        <Routes>
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/verify/:code" element={<VerifyPage />} />
        </Routes>,
        path,
      ),
    )

  it('shows a final document with its issuer, dates, fingerprint and text', async () => {
    vi.mocked(verifyDocument).mockResolvedValue({
      kind: 'found',
      verification: {
        status: 'final',
        code: FINAL.code,
        title: 'Employment certificate',
        issuedBy: 'Addis Transport PLC',
        language: 'en',
        version: 4,
        finalizedAt: FINAL.finalizedAt,
        supersededAt: null,
        fingerprint: FINAL.fingerprint,
        text: [
          { type: 'heading', texts: ['Employment certificate'] },
          { type: 'paragraph', texts: ['Abebe Kebede worked here as a driver.'] },
        ],
      },
    })
    page(`/verify/${FINAL.code}`)
    const status = await screen.findByTestId('verify-result')
    expect(status).toHaveAttribute('data-status', 'final')
    expect(status).toHaveTextContent('This is a final document issued with SenedDesk.')
    expect(screen.getByText('Addis Transport PLC')).toBeInTheDocument()
    expect(screen.getByTestId('verify-issuer-note')).toHaveTextContent('SenedDesk has not checked who they are')
    expect(screen.getByText(FINAL.fingerprint)).toBeInTheDocument()
    expect(screen.getByTestId('verify-text')).toHaveTextContent('Abebe Kebede worked here as a driver.')
    expect(verifyDocument).toHaveBeenCalledWith(FINAL.code)
  })

  it('warns when the document changed afterwards, or no document has the code', async () => {
    vi.mocked(verifyDocument).mockResolvedValueOnce({
      kind: 'found',
      verification: { status: 'superseded', code: FINAL.code, title: 'Lease', issuedBy: null, language: 'en', version: 2, finalizedAt: FINAL.finalizedAt, supersededAt: '2026-11-29T09:00:00.000Z', fingerprint: FINAL.fingerprint, text: null },
    })
    page(`/verify/${FINAL.code}`)
    expect(await screen.findByText('This document was changed after it was made final.')).toBeInTheDocument()
    expect(screen.getByText(/chose not to show the text/)).toBeInTheDocument()

    vi.mocked(verifyDocument).mockResolvedValueOnce({ kind: 'not-found' })
    fireEvent.change(screen.getByTestId('verify-code'), { target: { value: 'abcd efgh jkmn' } })
    fireEvent.click(screen.getByTestId('verify-check'))
    expect(await screen.findByTestId('verify-missing')).toHaveTextContent('No document has this code')
    expect(verifyDocument).toHaveBeenLastCalledWith('ABCDEFGHJKMN')
  })
})
