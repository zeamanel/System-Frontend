import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary'

function Broken({ error }: { error: Error }): never {
  throw error
}
const missing = new TypeError('Failed to fetch dynamically imported module: https://x/assets/a.js')

beforeEach(() => {
  window.localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  // Already reloaded a moment ago: the screen is shown instead of reloading.
  window.sessionStorage.setItem('docuA4.reloadedAt', String(Date.now()))
})
afterEach(() => {
  vi.restoreAllMocks()
  window.sessionStorage.clear()
})

describe('ErrorBoundary', () => {
  it('says what happened instead of leaving an empty page', () => {
    render(<ErrorBoundary><Broken error={new Error('broken')} /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('button', { name: 'Reload the page' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })

  it('speaks the language of the interface', () => {
    window.localStorage.setItem('docuA4.locale', 'am')
    render(<ErrorBoundary><Broken error={new Error('broken')} /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('ችግር ተከስቷል')
  })

  it('tells a page that did not download from a fault, and says when there is no connection', () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    render(<ErrorBoundary><Broken error={missing} /></ErrorBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('Check your internet connection')
    online.mockReturnValue(false)
    fireEvent(window, new Event('offline'))
    expect(screen.getByRole('alert')).toHaveTextContent('You’re offline')
  })

  it('tries again on another address', () => {
    const { rerender } = render(<ErrorBoundary resetKey="/billing"><Broken error={new Error('broken')} /></ErrorBoundary>)
    rerender(<ErrorBoundary resetKey="/documents"><p>Documents</p></ErrorBoundary>)
    expect(screen.getByText('Documents')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('leaves a small part out quietly', () => {
    render(<ErrorBoundary fallback={<span>no code</span>}><Broken error={missing} /></ErrorBoundary>)
    expect(screen.getByText('no code')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
