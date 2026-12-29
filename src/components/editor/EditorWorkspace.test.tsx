import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { ToastProvider } from '../ui'
import { getRepositories } from '../../lib/repositories'
import type { DocumentDetailRecord, TemplateDetail } from '../../lib/repositories'
import { EditorWorkspace } from './EditorWorkspace'
import { createEmptyDocument, createImage, createParagraph, serializeModel } from '../../lib/editor/model'
import { pngUrl } from '../../test/images'
import * as dataClient from '../../lib/data/client'

const repos = getRepositories()

function renderWorkspace(doc: DocumentDetailRecord, template: TemplateDetail | null) {
  // Wide viewport so both side panels start expanded (role queries exclude
  // display:none subtrees, and panels auto-collapse below the breakpoints).
  window.innerWidth = 1600
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onBack = vi.fn()
  const refresh = vi.fn(async () => repos.documents.get(doc.id))
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ToastProvider>
          <EditorWorkspace document={doc} template={template} onBack={onBack} refresh={refresh} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
  return { onBack, refresh, ...utils }
}

async function loadDocument(id: string): Promise<{ doc: DocumentDetailRecord; template: TemplateDetail | null }> {
  const doc = await repos.documents.get(id)
  if (!doc) throw new Error(`document ${id} missing`)
  const template = doc.templateId ? await repos.templates.get(doc.templateId, 'en') : null
  return { doc, template }
}

const saveStatus = () => screen.getByTestId('editor-save-status')

async function editFirstParagraph(): Promise<void> {
  const editable = document.querySelector<HTMLElement>('[data-block-id]')
  if (!editable) throw new Error('no editable block')
  const surface = editable.querySelector<HTMLElement>('[data-block-id]') ?? editable
  surface.focus()
  fireEvent.input(surface, { target: { innerHTML: 'Edited by test' } })
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
})

afterEach(() => {
  window.sessionStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('EditorWorkspace', () => {
  it('renders toolbar, guided fields from the template schema and the A4 canvas', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)

    expect(await screen.findByTestId('editor-title-input')).toHaveValue(doc.title)
    // Guided fields come from the rental-agreement template's schema.
    expect(screen.getByText(/which property is rented/i)).toBeInTheDocument()
    // Legacy plain-text content renders as blocks on the page (also mirrored
    // in the sections outline).
    expect(screen.getAllByText(/residential lease agreement/i).length).toBeGreaterThan(0)
    // Right panel formatting controls.
    expect(screen.getByLabelText(/bold/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Page 1')).toBeInTheDocument()
  })

  it('applies a page style from the Style button and saves it with the document', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    fireEvent.click(screen.getByRole('button', { name: /More actions/ }))

    fireEvent.click(screen.getByTestId('editor-style'))
    const option = await screen.findByTestId('style-option-legal-frame')
    // The rental agreement suggests the legal frame.
    expect(within(option).getByText('Suggested')).toBeInTheDocument()
    fireEvent.click(option)

    await waitFor(() =>
      expect(screen.getByLabelText('Page 1')).toHaveClass('doc-paper--style-legal-frame'),
    )
    expect(saveStatus()).toHaveTextContent(/unsaved|saving|saved/i)

    // Back to the plain look.
    fireEvent.click(screen.getByRole('button', { name: /More actions/ }))
    fireEvent.click(screen.getByTestId('editor-style'))
    fireEvent.click(await screen.findByTestId('style-option-standard'))
    await waitFor(() =>
      expect(screen.getByLabelText('Page 1')).not.toHaveClass('doc-paper--style-legal-frame'),
    )
  })

  it('marks the document unsaved on edit, autosaves, and clears the buffer', async () => {
    vi.useFakeTimers()
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    // Note: no async findBy* queries under fake timers — render is synchronous.
    expect(screen.getByTestId('editor-title-input')).toHaveValue(doc.title)

    await editFirstParagraph()
    expect(saveStatus().dataset.status).toBe('unsaved')
    expect(window.localStorage.getItem(`docuA4.editor.buffer.${doc.id}`)).toContain(
      'Edited by test',
    )

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1800)
    })
    await act(async () => {
      await Promise.resolve()
    })
    expect(saveStatus().dataset.status).toBe('saved')
    expect(window.localStorage.getItem(`docuA4.editor.buffer.${doc.id}`)).toBeNull()

    const stored = await repos.documents.get(doc.id)
    expect(stored?.content).toContain('Edited by test')
  })

  it('shows a truthful save failure, keeps the buffer, and recovers on retry', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    window.sessionStorage.setItem('docuA4.test.documentSaveFail', 'true')
    await editFirstParagraph()
    fireEvent.click(screen.getByRole('button', { name: /^save$|retry save/i }))

    await waitFor(() => expect(saveStatus().dataset.status).toBe('error'))
    expect(screen.getByText('Save failed')).toBeInTheDocument()
    expect(window.localStorage.getItem(`docuA4.editor.buffer.${doc.id}`)).toContain(
      'Edited by test',
    )

    window.sessionStorage.removeItem('docuA4.test.documentSaveFail')
    fireEvent.click(screen.getByRole('button', { name: /retry save/i }))
    await waitFor(() => expect(saveStatus().dataset.status).toBe('saved'))
    expect(window.localStorage.getItem(`docuA4.editor.buffer.${doc.id}`)).toBeNull()
  })

  it('detects concurrent edits as a conflict and can overwrite', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // Another session saves the same document while the editor is open.
    await repos.documents.update(doc.id, { content: 'conflicting content' })

    await editFirstParagraph()
    fireEvent.click(screen.getByRole('button', { name: /^save$/i }))

    await waitFor(() => expect(saveStatus().dataset.status).toBe('conflict'))
    expect(screen.getByText('Changed elsewhere')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /overwrite/i }))
    await waitFor(() => expect(saveStatus().dataset.status).toBe('saved'))
    const stored = await repos.documents.get(doc.id)
    expect(stored?.content).toContain('Edited by test')
  })

  it('validates required fields before generation and preserves answers across settings changes', async () => {
    // A document with no content yet: generation starts from the fields.
    const created = await repos.documents.create({
      title: 'Blank letter',
      templateId: 'letter',
      language: 'en',
      content: '',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)

    const recipientField = await screen.findByLabelText(/letter addressed to/i)
    fireEvent.click(screen.getByRole('button', { name: /generate content/i }))
    expect(screen.getAllByText('This field is required.').length).toBeGreaterThan(0)

    // Fill answers, then change the language — answers must be preserved.
    fireEvent.change(recipientField, { target: { value: 'Ministry of Trade' } })
    const subjectField = screen.getByLabelText(/subject of the letter/i)
    fireEvent.change(subjectField, { target: { value: 'License Inquiry' } })
    const pointsField = screen.getByLabelText(/points should the letter cover/i)
    fireEvent.change(pointsField, { target: { value: '- renew the license' } })
    fireEvent.change(screen.getByLabelText(/document language|የሰነድ ቋንቋ|language/i), {
      target: { value: 'am' },
    })
    expect((recipientField as HTMLInputElement).value).toBe('Ministry of Trade')
    expect((subjectField as HTMLInputElement).value).toBe('License Inquiry')

    // Generation starts once required fields are present.
    fireEvent.click(screen.getByRole('button', { name: /generate content/i }))
    await waitFor(() => expect(screen.getByTestId('editor-generating')).toBeInTheDocument(), {
      timeout: 2500,
    })
    // Completed in-place generation replaces the empty canvas with content.
    await waitFor(
      () => expect(screen.getAllByText(/license inquiry/i).length).toBeGreaterThan(0),
      { timeout: 4000 },
    )
  })

  it('regenerates existing content after an explicit confirmation, keeping answers', async () => {
    const created = await repos.documents.create({
      title: 'Regen letter',
      templateId: 'letter',
      language: 'en',
      answers: {
        recipient: 'Old recipient',
        subject: 'Old subject',
        'key-points': '- old point',
      },
      content: 'Original content that regeneration replaces.',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    expect(
      (await screen.findAllByText('Original content that regeneration replaces.')).length,
    ).toBeGreaterThan(0)

    const recipientField = screen.getByLabelText(/letter addressed to/i)
    fireEvent.change(recipientField, { target: { value: 'New recipient' } })

    fireEvent.click(screen.getByRole('button', { name: /regenerate content/i }))
    // Content exists → explicit confirmation required.
    fireEvent.click(screen.getByRole('button', { name: /yes, regenerate/i }))

    await waitFor(() => expect(screen.getAllByText(/new recipient/i).length).toBeGreaterThan(0), {
      timeout: 4000,
    })
    // Answers stay in the form after regeneration.
    expect((recipientField as HTMLInputElement).value).toBe('New recipient')
  })

  it('flushes the save and opens the browser print workflow', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    fireEvent.click(screen.getByRole('button', { name: /print/i }))
    // Print waits one tick so pending field edits render first.
    await waitFor(() => expect(printSpy).toHaveBeenCalled())
  })

  it('asks before printing a document with problems, and can hand them to the assistant', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const created = await repos.documents.create({
      title: 'Unfinished lease',
      language: 'en',
      answers: {},
      content: 'The tenant [Tenant name] rents the premises.',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    fireEvent.click(screen.getByRole('button', { name: /print/i }))
    const dialog = await screen.findByTestId('print-check-dialog')
    expect(dialog.textContent).toMatch(/\[Tenant name\]/)
    expect(printSpy).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('print-check-review'))
    const result = await screen.findByTestId('assistant-check-result')
    expect(result.textContent).toMatch(/fix before printing/i)
    expect(printSpy).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /print/i }))
    fireEvent.click(await screen.findByTestId('print-check-anyway'))
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1))
  })

  it('asks before printing a picture too small for its size, and prints when told to', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const model = createEmptyDocument('en')
    const image = { ...createImage(pngUrl(400, 150), 'Shop logo'), widthPct: 50 }
    const created = await repos.documents.create({
      title: 'Letter with a small logo',
      language: 'en',
      answers: {},
      content: serializeModel({ ...model, blocks: [createParagraph('Dear Sir, we request a meeting.'), image] }),
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    fireEvent.click(screen.getByRole('button', { name: /print/i }))
    // Only a warning, but a picture that prints blurry is a problem on paper: the print dialog stops for it.
    const dialog = await screen.findByTestId('print-check-dialog')
    expect(dialog.textContent).toMatch(/"Shop logo" is 400 pixels wide/)
    expect(dialog.textContent).toMatch(/about 120 dpi/)
    expect(printSpy).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('print-check-anyway'))
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1))
  })

  it('adds the organization letterhead with one click, and asks before printing a letter without it', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const organization = await repos.organization.get()
    await repos.organization.update({
      ...(organization as NonNullable<typeof organization>),
      type: 'office',
      letterhead: { headerLines: ['Bole Consulting PLC', 'Bole, Addis Ababa'], footerLine: '' },
    })
    const created = await repos.documents.create({
      title: 'Request letter',
      templateId: 'letter',
      documentTypeId: 'letter',
      language: 'en',
      answers: {},
      content: 'Dear Sir, we request a meeting.',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // Clean page; the letterhead is one click away.
    const add = await screen.findByTestId('branding-letterhead')
    expect(add).toHaveTextContent('Add our letterhead')
    expect(document.querySelector('.doc-paper__header-text, .doc-paper__header')?.textContent ?? '').not.toContain('Bole Consulting PLC')

    // Printing a letter without it asks first.
    fireEvent.click(screen.getByRole('button', { name: /print/i }))
    expect(await screen.findByTestId('letterhead-ask')).toHaveTextContent('not on the')
    expect(printSpy).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('letterhead-ask-add'))
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByTestId('branding-letterhead')).toHaveTextContent('Letterhead on · remove'))
    expect(screen.getAllByText('Bole Consulting PLC').length).toBeGreaterThan(0)

    // And off again with one click.
    fireEvent.click(screen.getByTestId('branding-letterhead'))
    await waitFor(() => expect(screen.getByTestId('branding-letterhead')).toHaveTextContent('Add our letterhead'))
  })

  it('a print shop puts a customer’s own letterhead on their document, or asks them for it', async () => {
    await dataClient.getDataSpace()
    const sheba = await dataClient.createRecord('customer', {
      values: { full_name: 'Sheba Trading PLC' },
      branding: { headerLines: ['Sheba Trading PLC', 'Merkato, Addis Ababa'] },
    })
    const abay = await dataClient.createRecord('customer', { values: { full_name: 'Abay Bakery' } })
    const created = await repos.documents.create({ title: 'Sheba letter', language: 'en', answers: {}, content: 'Dear Sir, please find attached.' })
    await dataClient.markRecordUsed(sheba.id, { documentId: created.id, party: 'customer' })
    await dataClient.markRecordUsed(abay.id, { documentId: created.id, party: 'customer' })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    const add = await screen.findByTestId(`branding-customer-${sheba.id}`)
    expect(add).toHaveTextContent("Add Sheba Trading PLC's letterhead")
    fireEvent.click(add)
    await waitFor(() => expect(screen.getByTestId(`branding-customer-${sheba.id}`)).toHaveTextContent("Sheba Trading PLC's letterhead on · remove"))
    expect(screen.getAllByText('Merkato, Addis Ababa').length).toBeGreaterThan(0)

    fireEvent.click(screen.getByTestId(`branding-ask-${abay.id}`))
    const dialog = await screen.findByRole('dialog', { name: /Ask a customer/ })
    expect((within(dialog).getByTestId('data-request-letterhead') as HTMLInputElement).checked).toBe(true)
    expect((within(dialog).getByTestId('data-request-recipient') as HTMLInputElement).value).toBe('Abay Bakery')
  })

  it('reports server PDF export honestly when the backend is missing', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    fireEvent.click(screen.getByRole('button', { name: /^export$/i }))
    fireEvent.click(screen.getByRole('button', { name: /download pdf/i }))

    const error = await screen.findByTestId('export-error')
    expect(error.textContent).toMatch(/need the SenedDesk server/i)
    // The honest browser path remains available.
    expect(screen.getByRole('button', { name: /print \/ save as pdf/i })).toBeInTheDocument()
  })

  it('downloads the saved document as a Word file named after the title', async () => {
    const createRequest = vi
      .spyOn(repos.exports, 'createRequest')
      .mockResolvedValue({ id: 'e1', status: 'completed', path: '/exports/e1/download?token=t' })
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Blob(['PK'])))
    const createObjectURL = vi.fn(() => 'blob:docx')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    const names: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    try {
      const { doc, template } = await loadDocument('doc-fixture-1')
      renderWorkspace(doc, template)
      await screen.findByTestId('editor-title-input')

      fireEvent.click(screen.getByRole('button', { name: /^export$/i }))
      fireEvent.click(screen.getByRole('button', { name: /download word/i }))

      expect(await screen.findByText('Word file downloaded.')).toBeInTheDocument()
      expect(createRequest).toHaveBeenCalledWith({ documentId: doc.id, format: 'docx' })
      expect(fetchSpy.mock.calls[0]?.[0]).toMatch(/\/exports\/e1\/download\?token=t$/)
      expect(names).toEqual([`${doc.title}.docx`])
    } finally {
      createRequest.mockRestore()
      fetchSpy.mockRestore()
      click.mockRestore()
    }
  })

  it('sends the PDF to Telegram through a one-time link, shown with a QR code for a phone', async () => {
    const deepLink = 'https://t.me/SenedDeskBot?start=x0123456789abcdef0123456789abcdefABCDEFGHIJKLMNOPQRSTUVWX'
    const createRequest = vi
      .spyOn(repos.exports, 'createRequest')
      .mockResolvedValue({ id: 'e2', status: 'completed', deepLink })
    try {
      const { doc, template } = await loadDocument('doc-fixture-1')
      renderWorkspace(doc, template)
      await screen.findByTestId('editor-title-input')
      fireEvent.click(screen.getByRole('button', { name: /^export$/i }))
      fireEvent.click(screen.getByTestId('editor-send-telegram'))
      const open = await screen.findByTestId('send-telegram-open')
      expect(createRequest).toHaveBeenCalledWith({ documentId: doc.id, format: 'pdf', delivery: 'telegram' })
      expect(open).toHaveAttribute('href', deepLink)
      expect(open).toHaveAttribute('target', '_blank')
      expect(await screen.findByLabelText(/QR code that opens the SenedDesk bot/)).toBeInTheDocument()
    } finally {
      createRequest.mockRestore()
    }
  })

  it('opens the sidebar on the Format or Assistant tab from the toolbar, and closes it on a second click', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    const format = screen.getByTestId('editor-open-format')
    const assistant = screen.getByTestId('editor-open-assistant')
    const tab = (name: RegExp) => screen.getByRole('tab', { name })

    fireEvent.click(assistant)
    expect(assistant).toHaveAttribute('aria-pressed', 'true')
    expect(format).toHaveAttribute('aria-pressed', 'false')
    expect(tab(/^assistant/i)).toHaveAttribute('aria-selected', 'true')

    // Another tab switches in place instead of closing the sidebar.
    fireEvent.click(format)
    expect(format).toHaveAttribute('aria-pressed', 'true')
    expect(assistant).toHaveAttribute('aria-pressed', 'false')
    expect(tab(/^format/i)).toHaveAttribute('aria-selected', 'true')

    // The same button again closes it.
    fireEvent.click(format)
    expect(format).toHaveAttribute('aria-pressed', 'false')
    expect(assistant).toHaveAttribute('aria-pressed', 'false')
  })

  it('puts a picture in a side cell when side-by-side is on, and brings the text back when it is removed', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // Off: nothing about side cells shows (the existing bilingual feature is unchanged).
    expect(screen.queryByTestId('side-menu')).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/bilingual side-by-side/i))
    expect((await screen.findAllByTestId('side-menu')).length).toBeGreaterThan(0)
    expect(document.querySelector('[data-bilingual-secondary="true"]')).not.toBeNull()

    // A PNG goes into the first side cell: the picture shows and that cell's text box is replaced.
    const textCellsBefore = document.querySelectorAll('[data-bilingual-secondary="true"]').length
    const png = new File([Uint8Array.from([137, 80, 78, 71])], 'site-photo.png', { type: 'image/png' })
    fireEvent.change(screen.getAllByTestId('side-image-file')[0], { target: { files: [png] } })
    const image = await screen.findByTestId('side-image')
    expect(within(image).getByRole('img')).toHaveAttribute('alt', 'site-photo')
    expect(document.querySelectorAll('[data-bilingual-secondary="true"]').length).toBe(textCellsBefore - 1)

    // The width options change the column split.
    fireEvent.click(screen.getByTestId('side-image-width-30'))
    expect(document.querySelector('.doc-bilingual-row--side-30')).not.toBeNull()

    // A file that cannot be exported is refused.
    const gif = new File(['x'], 'anim.gif', { type: 'image/gif' })
    fireEvent.change(screen.getAllByTestId('side-image-file')[1], { target: { files: [gif] } })
    expect(await screen.findByText(/PNG or JPEG image under 15 MB/i)).toBeInTheDocument()
    expect(screen.getAllByTestId('side-image')).toHaveLength(1)

    // Removing the picture brings the cell's text box back.
    fireEvent.click(screen.getByTestId('side-image-remove'))
    await waitFor(() => expect(screen.queryByTestId('side-image')).not.toBeInTheDocument())
    expect(document.querySelectorAll('[data-bilingual-secondary="true"]').length).toBe(textCellsBefore)
  })

  it('removes the side box of one paragraph from its menu, and brings it back', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    fireEvent.click(screen.getByLabelText(/bilingual side-by-side/i))
    await screen.findAllByTestId('side-menu')
    const rows = () => document.querySelectorAll('.doc-bilingual-row').length
    const before = rows()
    expect(before).toBeGreaterThan(1)

    // Remove the first paragraph's box: that paragraph loses its columns, the others keep theirs.
    fireEvent.click(screen.getAllByTestId('side-menu')[0])
    fireEvent.click(screen.getByTestId('side-menu-remove'))
    await waitFor(() => expect(rows()).toBe(before - 1))
    const handle = screen.getByTestId('side-box-add')
    expect(handle).toHaveAccessibleName('Add side box')

    // The undo button of the editor puts it back, as does the handle.
    fireEvent.click(handle)
    await waitFor(() => expect(rows()).toBe(before))
    expect(screen.queryByTestId('side-box-add')).not.toBeInTheDocument()

    // Switching Bilingual off and on again keeps what each paragraph had.
    fireEvent.click(screen.getAllByTestId('side-menu')[0])
    fireEvent.click(screen.getByTestId('side-menu-remove'))
    await waitFor(() => expect(rows()).toBe(before - 1))
    fireEvent.click(screen.getByLabelText(/bilingual side-by-side/i))
    await waitFor(() => expect(document.querySelectorAll('.doc-bilingual-row').length).toBe(0))
    fireEvent.click(screen.getByLabelText(/bilingual side-by-side/i))
    await waitFor(() => expect(rows()).toBe(before - 1))
  })

  it('numbers a one-page document only when asked, and starts the numbers where the user says', async () => {
    const created = await repos.documents.create({ title: 'One page', templateId: 'letter', language: 'en', content: '' })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    const toggle = screen.getByTestId('page-numbers-toggle') as HTMLInputElement
    const label = () => document.querySelector('.doc-paper__page-number')?.textContent ?? null
    // Automatic: one page, no number, no "Start at" field.
    expect(toggle.checked).toBe(false)
    expect(label()).toBeNull()
    expect(screen.queryByTestId('page-number-start')).not.toBeInTheDocument()

    fireEvent.click(toggle)
    expect(toggle.checked).toBe(true)
    expect(label()).toBe('Page 1 of 1')

    // Starting from another number shows just that number (a total would not match it).
    fireEvent.change(screen.getByTestId('page-number-start'), { target: { value: '5' } })
    expect(label()).toBe('Page 5')
    fireEvent.change(screen.getByTestId('page-number-start'), { target: { value: '1' } })
    expect(label()).toBe('Page 1 of 1')

    // Unticking is a choice that sticks.
    fireEvent.click(toggle)
    expect(toggle.checked).toBe(false)
    expect(label()).toBeNull()
  })

  it('lets the Format panel return to automatic, always show or hide', async () => {
    const created = await repos.documents.create({ title: 'One page', templateId: 'letter', language: 'en', content: '' })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    const select = screen.getByLabelText('Page numbers', { selector: 'select' }) as HTMLSelectElement
    const label = () => document.querySelector('.doc-paper__page-number')?.textContent ?? null

    expect(select.value).toBe('auto')
    fireEvent.change(select, { target: { value: 'on' } })
    expect(label()).toBe('Page 1 of 1')
    fireEvent.change(select, { target: { value: 'off' } })
    expect(label()).toBeNull()
    fireEvent.change(select, { target: { value: 'auto' } })
    expect(label()).toBeNull()

    // A first-page number other than 1 numbers even a one-page document in automatic mode.
    fireEvent.change(screen.getByTestId('format-page-number-start'), { target: { value: '3' } })
    expect(label()).toBe('Page 3')
  })

  it('recovers unsaved changes from the local buffer on reload', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    await editFirstParagraph()

    // Simulate a reload: fresh editor reading the same stored document.
    const fresh = await repos.documents.get(doc.id)
    renderWorkspace(fresh!, template)
    expect(await screen.findByText(/recovered unsaved changes/i)).toBeInTheDocument()
    expect((await screen.findAllByText('Edited by test')).length).toBeGreaterThan(0)
  })

  it('renders in-paper labels in the document language while the chrome stays in the UI locale', async () => {
    const created = await repos.documents.create({
      title: 'Amharic letter',
      templateId: 'letter',
      language: 'am',
      content: '',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // A one-page document is unnumbered until the box under the pages is ticked.
    expect(screen.queryByText(/ገጽ 1/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByTestId('page-numbers-toggle'))
    // The page footer inside the A4 paper follows the document language
    // (am.json: "ገጽ {current} ከ {total}") even though the UI locale is en…
    expect(screen.getByText('ገጽ 1 ከ 1')).toBeInTheDocument()
    // …while the canvas chrome (page aria label, zoom toolbar) stays in the
    // workspace UI locale.
    expect(screen.getByLabelText('Page 1')).toBeInTheDocument()
    expect(screen.getByRole('toolbar', { name: 'Zoom' })).toBeInTheDocument()
  })

  it('syncs an edited guided-field answer onto the A4 canvas once typing pauses, with Undo', async () => {
    const created = await repos.documents.create({
      title: 'Party fix',
      templateId: 'rental-agreement',
      language: 'en',
      answers: { property: 'Bole Tower apartment 4B' },
      content:
        'The landlord rents the premises known as Bole Tower apartment 4B to the tenant for 12 months.',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    expect(screen.getAllByText(/Bole Tower apartment 4B/).length).toBeGreaterThan(0)

    fireEvent.change(screen.getByLabelText(/which property is rented/i), {
      target: { value: 'Bole Tower flat 5C' },
    })

    // Carried into the text after the typing pause — no regeneration involved.
    await waitFor(() => expect(screen.getAllByText(/Bole Tower flat 5C/).length).toBeGreaterThan(0), {
      timeout: 3000,
    })
    expect(screen.queryByText(/Bole Tower apartment 4B/)).not.toBeInTheDocument()

    // The change is reported in the assistant panel and can be undone.
    fireEvent.click(screen.getByTestId('editor-tab-assistant'))
    const report = await screen.findByTestId('assistant-field-sync')
    expect(report).toHaveTextContent('in 1 place')
    fireEvent.click(within(report).getByRole('button', { name: /undo/i }))
    await waitFor(() =>
      expect(screen.getAllByText(/Bole Tower apartment 4B/).length).toBeGreaterThan(0),
    )
  })

  it('select-all-and-retype replaces the whole previous value, not a fragment', async () => {
    const created = await repos.documents.create({
      title: 'Retype',
      templateId: 'rental-agreement',
      language: 'en',
      answers: { property: 'Bole Tower apartment 4B' },
      content: 'The premises known as Bole Tower apartment 4B are rented.',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    const field = screen.getByLabelText(/which property is rented/i)

    // Keystroke by keystroke, as a typist would after selecting the old text.
    for (const value of ['K', 'Ka', 'Kaz', 'Kazanchis house 12']) {
      fireEvent.change(field, { target: { value } })
    }

    await waitFor(() => expect(screen.getAllByText(/Kazanchis house 12/).length).toBeGreaterThan(0), {
      timeout: 3000,
    })
    expect(screen.queryByText(/premises known as K are/)).not.toBeInTheDocument()
  })

  it('offers and applies a legal Ethiopian date suggestion chip', async () => {
    const created = await repos.documents.create({
      title: 'Leave dates',
      templateId: 'leave-request',
      language: 'en',
      content: 'Annual leave request from the employee.',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    const dateField = await screen.findByLabelText(/from which date to which date/i)

    fireEvent.change(dateField, { target: { value: '16/10/26' } })

    const chip = screen.getByRole('button', { name: /16 October 2026/i })
    expect(chip).toHaveAttribute('title', '16 October 2026 (ጥቅምት 6 ቀን 2019 ዓ.ም.)')

    fireEvent.click(chip)

    expect((dateField as HTMLInputElement).value).toBe('16 October 2026')
    // The chip disappears once its suggestion has been applied.
    expect(screen.queryByRole('button', { name: /16 October 2026/i })).not.toBeInTheDocument()
  })

  it('applies density presets and the letterhead margin toggle from the format panel', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    const fontSize = screen.getByTestId('font-size-value')
    const topMargin = screen.getByLabelText('Top') as HTMLInputElement
    expect(fontSize).toHaveTextContent('11pt')
    expect(topMargin.value).toBe('20')

    fireEvent.click(screen.getByRole('button', { name: /compact/i }))
    expect(fontSize).toHaveTextContent('10pt')
    expect(topMargin.value).toBe('15')

    const letterhead = screen.getByRole('button', { name: /^(?!use organization).*letterhead/i })
    expect(letterhead).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(letterhead)
    expect(topMargin.value).toBe('38')
    expect(letterhead).toHaveAttribute('aria-pressed', 'true')
    // Toggling again returns to the standard 20mm top margin.
    fireEvent.click(letterhead)
    expect(topMargin.value).toBe('20')
    expect(letterhead).toHaveAttribute('aria-pressed', 'false')
  })

  it('has no separate Refine clause box: rewording and new clauses go through the Assistant', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    expect(screen.queryByRole('heading', { name: /refine clause/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /draft clause/i })).not.toBeInTheDocument()
    // The bilingual one-click translation stays, but only in bilingual mode.
    expect(screen.queryByRole('button', { name: /fill second column translation/i })).not.toBeInTheDocument()
  })

  it('toggles bilingual side-by-side mode, edits the secondary column, and fills translation', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // Initially, canvas blocks are single-column (no bilingual rows).
    expect(document.querySelector('.doc-bilingual-row')).toBeNull()

    // Toggle bilingual parallel view in FormatPanel Page Setup.
    const bilingualToggle = screen.getByLabelText(/bilingual side-by-side/i)
    expect(bilingualToggle).not.toBeChecked()
    fireEvent.click(bilingualToggle)

    // Parallel columns now render across the A4 canvas.
    await waitFor(() => {
      expect(document.querySelector('.doc-bilingual-row')).toBeInTheDocument()
    })
    expect(document.querySelector('.doc-bilingual-col--primary')).toBeInTheDocument()
    const secondaryCol = document.querySelector<HTMLElement>('.doc-bilingual-col--secondary')
    expect(secondaryCol).toBeInTheDocument()

    // Edit the secondary column directly.
    const secondaryEditable = document.querySelector<HTMLElement>(
      '[data-bilingual-secondary="true"]',
    )
    expect(secondaryEditable).toBeInTheDocument()
    if (!secondaryEditable) throw new Error('missing secondary editable surface')

    secondaryEditable.focus()
    fireEvent.input(secondaryEditable, {
      target: { innerHTML: 'Parallel translation entered by user' },
    })
    expect(secondaryEditable.textContent).toContain('Parallel translation entered by user')

    // Refine panel shows the one-click translation fill button when bilingual mode is active.
    const fillButton = screen.getByRole('button', { name: /fill second column translation/i })
    expect(fillButton).toBeInTheDocument()

    fireEvent.click(fillButton)
    await waitFor(() => {
      // refineBlockContent fills secondaryHtml for the active block.
      expect((secondaryEditable.textContent ?? '').length).toBeGreaterThan(0)
    })
  })

  it('keeps what is typed in a side cell as it is (a trailing space does not rewrite the cell and move the caret)', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    fireEvent.click(screen.getByLabelText(/bilingual side-by-side/i))
    const side = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('[data-bilingual-secondary="true"]')
      if (!element) throw new Error('no side cell yet')
      return element
    })
    side.focus()
    // The browser writes a typed trailing space as &nbsp;.
    const typed = side.ownerDocument.createTextNode('ዳዊት\u00a0')
    side.replaceChildren(typed)
    fireEvent.input(side)
    // Same text node: the cell was not rewritten, so the caret would stay after the space.
    await act(async () => {})
    expect(side.firstChild).toBe(typed)
    expect(side.innerHTML).toBe('ዳዊት&nbsp;')
  })

  it('renders always-available additional details textarea and includes it in generated content', async () => {
    const created = await repos.documents.create({
      title: 'Additional details target',
      templateId: 'letter',
      language: 'en',
      content: '',
    })
    const { doc, template } = await loadDocument(created.id)
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // Find the additional instructions field
    const additionalField = screen.getByLabelText(/additional details or instructions/i)
    expect(additionalField).toBeInTheDocument()

    // Fill required fields + additional instructions
    fireEvent.change(screen.getByLabelText(/letter addressed to/i), {
      target: { value: 'Revenue Authority' },
    })
    fireEvent.change(screen.getByLabelText(/subject of the letter/i), {
      target: { value: 'Tax Clearance Certificate' },
    })
    fireEvent.change(screen.getByLabelText(/points should the letter cover/i), {
      target: { value: 'All audit reports submitted' },
    })
    fireEvent.change(additionalField, {
      target: { value: 'TIN number 0012345678 and receipt batch #42' },
    })

    // Click generate
    fireEvent.click(screen.getByRole('button', { name: /generate content/i }))
    await waitFor(() => expect(screen.getByTestId('editor-generating')).toBeInTheDocument(), {
      timeout: 2500,
    })

    // The generated document incorporates the additional instructions
    await waitFor(
      () => {
        const matching = screen.getAllByText(/TIN number 0012345678/i)
        expect(matching.length).toBeGreaterThan(0)
      },
      { timeout: 4000 },
    )
  })

  it('toggles page orientation between portrait and landscape from the format panel', async () => {
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')

    // Initially portrait
    const sheet = document.querySelector<HTMLElement>('.a4-sheet')
    expect(sheet).toBeInTheDocument()
    expect(sheet?.dataset.orientation).toBe('portrait')
    expect(sheet?.classList.contains('a4-sheet--landscape')).toBe(false)

    // Find and click Landscape button in FormatPanel
    const landscapeButton = screen.getByRole('button', { name: /^Landscape$/i })
    expect(landscapeButton).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(landscapeButton)

    await waitFor(() => {
      expect(sheet?.dataset.orientation).toBe('landscape')
      expect(sheet?.classList.contains('a4-sheet--landscape')).toBe(true)
    })
    expect(landscapeButton).toHaveAttribute('aria-pressed', 'true')

    // Click Portrait button
    const portraitButton = screen.getByRole('button', { name: /^Portrait$/i })
    fireEvent.click(portraitButton)

    await waitFor(() => {
      expect(sheet?.dataset.orientation).toBe('portrait')
      expect(sheet?.classList.contains('a4-sheet--landscape')).toBe(false)
    })
    expect(portraitButton).toHaveAttribute('aria-pressed', 'true')
  })


  it('opens "Add an image" from the Format panel and puts a saved stamp into the document', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    localStorage.setItem(
      'docuA4.fixture.savedImages',
      JSON.stringify([
        { id: 'stamp-1', kind: 'stamp', name: 'Official stamp', own: true, ownerName: null, access: 'listed', canUse: true, canEdit: true, canDelete: true, width: 1, height: 1, createdAt: '2026-11-24T00:00:00.000Z', dataUrl: png },
      ]),
    )
    const { doc, template } = await loadDocument('doc-fixture-1')
    renderWorkspace(doc, template)
    await screen.findByTestId('editor-title-input')
    // Closed, the dialog is not on the page at all.
    expect(screen.queryByText('Add an image')).toBeNull()
    fireEvent.click(screen.getAllByRole('button', { name: 'Insert logo or image' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Add an image' })
    fireEvent.click(await within(dialog).findByTestId('saved-image-insert'))
    // A stamp goes in at the start of the line, a quarter of the width, like ink on paper.
    await waitFor(() => expect(document.querySelector('.doc-pages img[alt="Official stamp"]')).not.toBeNull())
    expect(screen.queryByRole('dialog', { name: 'Add an image' })).toBeNull()
  })

  it('opens prompt-only blank document without party inputs and generates content from prompt', async () => {
    const created = await repos.documents.create({
      title: 'Vehicle Sale Agreement',
      templateId: undefined,
      language: 'en',
    })
    const { doc } = await loadDocument(created.id)
    renderWorkspace(doc, null)
    await screen.findByTestId('editor-title-input')

    // Verify there are no fixed party / question fields
    expect(screen.queryByLabelText(/first party/i)).toBeNull()
    expect(screen.queryByLabelText(/second party/i)).toBeNull()

    // The instructions lead the panel (top, large), with no footer below the list.
    const promptInput = screen.getByLabelText(/what should this document say/i)
    expect(promptInput).toHaveAttribute('rows', '10')
    expect(within(screen.getByTestId('guided-fields-prompt')).getByRole('button', { name: /generate content/i })).toBeInTheDocument()
    expect(screen.queryByTestId('guided-fields-footer')).toBeNull()

    // Type the prompt into the textarea
    fireEvent.change(promptInput, {
      target: {
        value:
          'Vehicle Sale Agreement\nThis Vehicle Sale Agreement is made between Abebe and Kebede for 900,000 Birr.\nThe vehicle is a 2022 Toyota Corolla.',
      },
    })

    // Click Generate content
    const generateButton = screen.getByRole('button', { name: /generate content/i })
    expect(generateButton).toBeEnabled()
    fireEvent.click(generateButton)

    // The generated document renders onto the canvas
    await waitFor(
      () => {
        expect(screen.getAllByText(/Signatures/i).length).toBeGreaterThan(0)
      },
      { timeout: 4000 },
    )
    const canvas = document.querySelector('.doc-pages')
    expect(canvas?.textContent).toContain('900,000 Birr')
    expect(canvas?.textContent).toContain('2022 Toyota Corolla')
    // After generating, the instructions stay at the top to refine and regenerate.
    const promptAfter = within(screen.getByTestId('guided-fields-prompt')).getByLabelText<HTMLTextAreaElement>(/what should this document say/i)
    expect(promptAfter.value).toContain('Toyota Corolla')
  })

  it('connects to phone via Telegram bridge, applies profile into answers and loads content onto canvas', async () => {
    const created = await repos.documents.create({
      title: 'Blank Document',
      templateId: undefined,
      language: 'en',
    })
    const { doc } = await loadDocument(created.id)
    renderWorkspace(doc, null)
    await screen.findByTestId('editor-title-input')

    // Find and click the Telegram Bridge button
    const bridgeButton = screen.getByTestId('telegram-bridge-button')
    fireEvent.click(bridgeButton)

    // Wait for the modal and 4-digit page code to appear
    const pageCode = await screen.findByTestId('telegram-page-code')
    expect(pageCode).toBeInTheDocument()

    // Type 4-digit Qal ID
    const qalInput = screen.getByTestId('telegram-qal-id-input')
    fireEvent.change(qalInput, { target: { value: '7392' } })

    // Click Request Permission
    const pingBtn = screen.getByTestId('telegram-ping-button')
    fireEvent.click(pingBtn)

    // Verify modal closes and content is loaded onto canvas
    await waitFor(
      () => {
        const canvas = document.querySelector('.doc-pages')
        expect(canvas?.textContent).toContain('Abebe Bikila')
        expect(canvas?.textContent).toContain('Kebede Chala')
      },
      { timeout: 4000 },
    )

    // Verify additional instructions has received the Telegram profile summary
    const instructionsArea = screen.getByLabelText(
      /what should this document say/i,
    ) as HTMLTextAreaElement
    expect(instructionsArea.value).toContain('Abebe Bikila')
    expect(instructionsArea.value).toContain('+251911223344')
  })

  it('receives multimodal Telegram ID card scan, shows media tray, and inserts image onto canvas', async () => {
    const created = await repos.documents.create({
      title: 'Blank Document',
      templateId: undefined,
      language: 'en',
    })
    const { doc } = await loadDocument(created.id)
    renderWorkspace(doc, null)
    await screen.findByTestId('editor-title-input')

    // Find and click the Telegram Bridge button
    const bridgeButton = screen.getByTestId('telegram-bridge-button')
    fireEvent.click(bridgeButton)

    await screen.findByTestId('telegram-page-code')

    // Type 4-digit Qal ID 4815 (simulates ID card with image)
    const qalInput = screen.getByTestId('telegram-qal-id-input')
    fireEvent.change(qalInput, { target: { value: '4815' } })

    // Click Request Permission
    const pingBtn = screen.getByTestId('telegram-ping-button')
    fireEvent.click(pingBtn)

    // Verify modal closes and media tray is displayed
    await waitFor(() => {
      expect(screen.getByTestId('telegram-media-tray')).toBeInTheDocument()
      expect(screen.getByTestId('telegram-media-thumbnail')).toBeInTheDocument()
    })

    // Verify additional instructions has received Almaz Kebede
    const instructionsArea = screen.getByLabelText(
      /what should this document say/i,
    ) as HTMLTextAreaElement
    expect(instructionsArea.value).toContain('Almaz Kebede')
    expect(instructionsArea.value).toContain('ET-AA-481516')

    // Click Insert Image into Page button
    const insertImageBtn = screen.getByTestId('insert-telegram-image-button')
    fireEvent.click(insertImageBtn)

    // Verify ImageBlock renders onto the canvas
    await waitFor(() => {
      const img = document.querySelector('.doc-pages img.doc-image')
      expect(img).toBeInTheDocument()
      expect(img).toHaveAttribute('src', expect.stringContaining('data:image/png;base64'))
    })
  })
})
