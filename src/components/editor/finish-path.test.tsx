import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { ToastProvider } from '../ui'
import { getRepositories } from '../../lib/repositories'
import type { DocumentDetailRecord, TemplateDetail } from '../../lib/repositories'
import { EditorWorkspace } from './EditorWorkspace'

const repos = getRepositories()

async function open(content: string, answers: Record<string, string> = {}, over: Partial<DocumentDetailRecord> = {}) {
  window.innerWidth = 1600
  const created = await repos.documents.create({ title: 'Lease', templateId: 'rental-agreement', language: 'en', answers, content })
  const doc = { ...((await repos.documents.get(created.id)) as DocumentDetailRecord), ...over }
  const template = (await repos.templates.get('rental-agreement', 'en')) as TemplateDetail
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <ToastProvider>
          <EditorWorkspace document={doc} template={template} onBack={vi.fn()} refresh={vi.fn(async () => doc)} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  await screen.findByTestId('editor-title-input')
  return template
}

const step = () => screen.getByTestId('finish-bar').dataset.step
const next = () => screen.getByTestId('finish-next')

function typeOnPage(text: string): void {
  const surface = [...document.querySelectorAll<HTMLElement>('[data-editor-canvas-root] [data-block-id]')].find((el) => el.hasAttribute('contenteditable'))
  if (!surface) throw new Error('no text on the page')
  surface.innerHTML = text
  fireEvent.input(surface)
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
})
afterEach(() => vi.restoreAllMocks())

describe('the finish path', () => {
  it('goes to the first missing answer instead of doing nothing', async () => {
    const createRequest = vi.spyOn(repos.generation, 'createRequest')
    const template = await open('')
    const required = template.questions.filter((question) => question.required)
    expect(step()).toBe('fill')
    expect(screen.getByTestId('finish-note')).toHaveTextContent(required.length === 1 ? '1 answer still needed' : `${required.length} answers still needed`)

    fireEvent.click(next())
    const field = document.querySelector(`[data-question="${required[0].id}"]`)
    expect(field?.contains(document.activeElement)).toBe(true)
    expect(within(field as HTMLElement).getByText('This field is required.')).toBeInTheDocument()
    expect(createRequest).not.toHaveBeenCalled()

    // Answered: the mark goes at once, without pressing Generate again.
    fireEvent.change(document.activeElement as HTMLElement, { target: { value: 'House 12, Bole' } })
    await waitFor(() => expect(within(field as HTMLElement).queryByText('This field is required.')).toBeNull())
  })

  it('writes the draft from the bar once everything is answered', async () => {
    const createRequest = vi.spyOn(repos.generation, 'createRequest').mockResolvedValue({ id: 'job', status: 'pending' })
    vi.spyOn(repos.generation, 'getRequest').mockResolvedValue({ id: 'job', status: 'processing' })
    const template = (await repos.templates.get('rental-agreement', 'en')) as TemplateDetail
    await open('', Object.fromEntries(template.questions.map((question) => [question.id, 'Filled'])))
    expect(step()).toBe('draft')
    fireEvent.click(next())
    await waitFor(() => expect(createRequest).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByTestId('finish-note')).toHaveTextContent('Generating'))
    expect(screen.queryByTestId('finish-next')).toBeNull()
  })

  it('checks once, then prints without asking again; an edit asks for a new check', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const template = (await repos.templates.get('rental-agreement', 'en')) as TemplateDetail
    await open('The house is rented for one year.', Object.fromEntries(template.questions.map((question) => [question.id, 'one year'])))
    expect(step()).toBe('check')
    fireEvent.click(next())
    await waitFor(() => expect(screen.getByTestId('finish-check').dataset.outcome).toBe('ok'))
    expect(step()).toBe('print')
    fireEvent.click(screen.getByTestId('finish-print-action'))
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('print-check-dialog')).toBeNull()
    expect(screen.queryByTestId('finish-dialog')).toBeNull()

    typeOnPage('The house is rented for two years.')
    await waitFor(() => expect(step()).toBe('check'))
  })

  it('leads through the gaps, and still offers print with the problems in sight', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    await open('Rent is paid on [payment day] at [bank name].')
    expect(next()).toHaveTextContent('Fill 2 gaps')
    fireEvent.click(screen.getByTestId('finish-print'))
    await waitFor(() => expect(screen.getByTestId('finish-check').dataset.outcome).toBe('problems'))
    expect(screen.getByTestId('finish-check')).toHaveTextContent('payment day')
    expect(step()).toBe('check')
    fireEvent.click(screen.getByTestId('finish-print-action'))
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1))
    // The problems were just shown: not a second time.
    expect(screen.queryByTestId('print-check-dialog')).toBeNull()
  })

  it('is not shown to someone who can only read the document', async () => {
    await open('Text', {}, { access: 'view' })
    expect(screen.queryByTestId('finish-bar')).toBeNull()
  })
})
