import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { ToastProvider } from '../components/ui'
import { getRepositories } from '../lib/repositories'
import type { DocumentRecord } from '../lib/repositories'
import DocumentsPage from './DocumentsPage'

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <ToastProvider>
          <MemoryRouter>
            <DocumentsPage />
          </MemoryRouter>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('DocumentsPage sharing', () => {
  it('shares a document with the organization, lists it under Shared, and makes it private again', async () => {
    renderPage()
    const share = await screen.findByTestId('share-doc-doc-fixture-1')
    expect(share).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByTestId('documents-tab-shared'))
    expect(await screen.findByText('Nothing shared yet')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('documents-tab-mine'))

    fireEvent.click(await screen.findByTestId('share-doc-doc-fixture-1'))
    expect(await screen.findByText(/Shared with your organization/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('share-doc-doc-fixture-1')).toHaveAttribute('aria-pressed', 'true'))
    expect((await getRepositories().documents.get('doc-fixture-1'))?.shared).toBe(true)

    fireEvent.click(screen.getByTestId('documents-tab-shared'))
    const list = await screen.findByRole('list')
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1))
    expect(within(list).getByText('Shared')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('share-doc-doc-fixture-1'))
    expect(await screen.findByText('This document is private again.')).toBeInTheDocument()
    expect(await screen.findByText('Nothing shared yet')).toBeInTheDocument()
  })

  it('a colleague’s document shows who shared it, and can be copied but not deleted or re-shared', async () => {
    const { DocumentListItem } = await import('../components/documents/DocumentListItem')
    render(
      <I18nProvider>
        <MemoryRouter>
          <DocumentListItem
            document={{
              id: 'theirs',
              title: 'Price list',
              templateId: null,
              templateTitle: 'Letter',
              status: 'ready',
              language: 'en',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              shared: true,
              access: 'view',
              ownerName: 'Selam Tesfaye',
            }}
            onDuplicate={() => undefined}
            onDelete={() => undefined}
            onToggleShare={() => undefined}
          />
        </MemoryRouter>
      </I18nProvider>,
    )
    expect(screen.getByText(/Shared by Selam Tesfaye/)).toBeInTheDocument()
    expect(screen.getByText('View only')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make my own copy' })).toBeInTheDocument()
    expect(screen.queryByTestId('delete-doc-theirs')).toBeNull()
    expect(screen.queryByTestId('share-doc-theirs')).toBeNull()
  })
})

describe('DocumentsPage: my templates', () => {
  it('keeps a document as a template, lists it apart, and starts a new document from it with Use', async () => {
    const repo = getRepositories().documents
    const template = await repo.saveAsTemplate('doc-fixture-1', 'House lease')
    expect(template).toMatchObject({ title: 'House lease', isTemplate: true })
    // Not an ordinary document: the main list leaves it out.
    expect((await repo.list()).map((d) => d.id)).not.toContain(template.id)
    expect((await repo.listTemplates()).map((d) => d.id)).toEqual([template.id])

    renderPage()
    fireEvent.click(await screen.findByTestId('documents-tab-templates'))
    expect(await screen.findByText('House lease')).toBeInTheDocument()
    expect(screen.getByText('Template')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId(`use-template-${template.id}`))
    await waitFor(async () => expect((await repo.list()).filter((d) => d.title === 'House lease')).toHaveLength(1))
    // The template itself stays.
    expect((await repo.listTemplates()).map((d) => d.id)).toEqual([template.id])
  })

  it('says how to make one when there is none', async () => {
    renderPage()
    fireEvent.click(await screen.findByTestId('documents-tab-templates'))
    expect(await screen.findByText('No templates yet')).toBeInTheDocument()
  })
})

describe('More documents than one page', () => {
  afterEach(() => vi.restoreAllMocks())
  const record = (n: number): DocumentRecord => ({
    id: `d${n}`, title: `Letter ${n}`, templateId: null, templateTitle: null, status: 'draft', language: 'en',
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', access: 'owner',
  })

  it('shows the older ones when asked, each once, until there are no more', async () => {
    const all = Array.from({ length: 201 }, (_, n) => record(n))
    // The last of the first page moved up while the second was read: it comes again.
    const list = vi
      .spyOn(getRepositories().documents, 'list')
      .mockImplementation(async (options) => (options?.offset ? all.slice(options.offset - 1) : all.slice(0, 200)))
    renderPage()
    const more = await screen.findByTestId('documents-older')
    expect(list.mock.calls.every(([options]) => !options?.offset)).toBe(true)
    fireEvent.click(more)
    expect(await screen.findByText('Letter 200')).toBeInTheDocument()
    expect(screen.getAllByText('Letter 199')).toHaveLength(1)
    expect(list).toHaveBeenLastCalledWith({ search: undefined, offset: 200 })
    await waitFor(() => expect(screen.queryByTestId('documents-older')).toBeNull())
  })

  it('says so when they cannot be loaded, and offers to try again', async () => {
    const all = Array.from({ length: 201 }, (_, n) => record(n))
    let fail = true
    vi.spyOn(getRepositories().documents, 'list').mockImplementation(async (options) => {
      if (options?.offset && fail) throw new Error('offline')
      return options?.offset ? all.slice(options.offset) : all.slice(0, 200)
    })
    renderPage()
    fireEvent.click(await screen.findByTestId('documents-older'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Older documents could not be loaded')
    fail = false
    fireEvent.click(screen.getByTestId('documents-older'))
    expect(await screen.findByText('Letter 200')).toBeInTheDocument()
  })

  it('has no such button for a short list', async () => {
    renderPage()
    await screen.findByTestId('share-doc-doc-fixture-1')
    expect(screen.queryByTestId('documents-older')).toBeNull()
  })
})

describe('DocumentsPage deleting', () => {
  it('brings a deleted document back with Undo, its text included', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const documents = getRepositories().documents
    const created = await documents.create({ title: 'My letter', language: 'en', answers: {}, content: 'Dear Sir' })
    renderPage()
    const row = (await screen.findByText('My letter')).closest('li') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: /delete/i }))
    expect(await screen.findByText('“My letter” was deleted.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('My letter')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByText('“My letter” is back.')).toBeInTheDocument()
    expect(await screen.findByText('My letter')).toBeInTheDocument()
    expect((await documents.get(created.id))?.content).toContain('Dear Sir')
  })

  it('says so when a document could not be deleted', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(getRepositories().documents, 'delete').mockRejectedValue(new Error('offline'))
    renderPage()
    fireEvent.click((await screen.findAllByRole('button', { name: /delete/i }))[0])
    expect(await screen.findByText('The document could not be deleted. Try again.')).toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
