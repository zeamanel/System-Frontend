import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reloadAfterLoadError } from '../../lib/page-load'
import { LoadingState } from '../ui/LoadingState'
import { ErrorScreen } from './ErrorScreen'

export interface ErrorBoundaryProps {
  children: ReactNode
  /** When this changes (another address), the content is tried again. */
  resetKey?: string
  /** Shown instead of the error screen, for a small part the page works without. */
  fallback?: ReactNode
}

interface State {
  error: unknown
  failed: boolean
  reloading: boolean
}

const WORKING: State = { error: null, failed: false, reloading: false }

/**
 * Keeps a fault in one part from leaving an empty page: the person sees what
 * happened and how to go on. A part that did not download reloads the page
 * once by itself first (lib/page-load.ts).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  state: State = WORKING

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error, failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('[app] a part of the page failed', error, info.componentStack)
    if (this.props.fallback === undefined && reloadAfterLoadError(error)) this.setState({ reloading: true })
  }

  componentDidUpdate(previous: ErrorBoundaryProps): void {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState(WORKING)
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback
    if (this.state.reloading) return <LoadingState full />
    return <ErrorScreen error={this.state.error} />
  }
}
