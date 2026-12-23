import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { createEmptyDocument } from '../../lib/editor/model'
import { readableZoom } from '../../lib/editor/a4'
import { A4PagesCanvas } from './A4PagesCanvas'
import { EditorToolbar } from './EditorToolbar'

/** A screen of this width answers the CSS width queries. */
function screenWidth(px: number): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: px <= Number(/max-width: (\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function renderToolbar(over: Partial<Parameters<typeof EditorToolbar>[0]> = {}) {
  const props = {
    title: 'Lease',
    status: 'saved',
    languageLabel: 'English',
    previewMode: false,
    canUndo: false,
    canRedo: false,
    exportPending: false,
    exportError: null,
    leftPanelOpen: false,
    rightPanelOpen: false,
    rightPanelTab: 'format',
    assistantUnread: 0,
    onSave: vi.fn(),
    onDictate: vi.fn(),
    onPrint: vi.fn(),
    onBack: vi.fn(),
    ...over,
  } as unknown as Parameters<typeof EditorToolbar>[0]
  render(
    <I18nProvider>
      <EditorToolbar {...props} />
    </I18nProvider>,
  )
  return props
}

function renderCanvas() {
  const model = createEmptyDocument('en')
  const props = {
    model,
    editable: false,
    activeBlockId: null,
    api: {},
    blockLabels: {},
    formatPageLabel: () => '',
    pageAriaLabel: 'Page',
    zoomLabel: 'Zoom',
    fitLabel: 'Fit',
    pagesLabel: (count: number) => `${count} page`,
    focusRef: { current: null },
  } as unknown as Parameters<typeof A4PagesCanvas>[0]
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider>
        <A4PagesCanvas {...props} />
      </I18nProvider>
    </QueryClientProvider>,
  )
  return container
}

beforeEach(() => window.localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('the editor on a phone', () => {
  it('keeps Save and Dictate in the More menu', () => {
    screenWidth(360)
    const props = renderToolbar()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('toolbar-dictate')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^More actions/ }))
    fireEvent.click(within(screen.getByTestId('editor-more-tools')).getByTestId('editor-more-save'))
    expect(props.onSave).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('editor-more-menu')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^More actions/ }))
    fireEvent.click(screen.getByTestId('editor-more-dictate'))
    expect(props.onDictate).toHaveBeenCalledTimes(1)
  })

  it('leaves the desktop toolbar as it was', () => {
    screenWidth(1440)
    renderToolbar()
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByTestId('toolbar-dictate')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^More actions/ }))
    expect(screen.queryByTestId('editor-more-tools')).not.toBeInTheDocument()
  })

  it('has one zoom button instead of the row of percentages', () => {
    screenWidth(360)
    renderCanvas()
    expect(screen.queryByText('75%')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show the whole page' }))
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeInTheDocument()
  })

  it('zooms to text about 13px tall, never smaller than the whole-page view', () => {
    expect(readableZoom(11, 0.42)).toBe(0.89)
    expect(readableZoom(8, 0.42)).toBe(1)
    expect(readableZoom(24, 0.42)).toBe(0.42)
    expect(readableZoom(11, 0.95)).toBe(0.95)
  })
})
