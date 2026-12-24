import { createElement, type ComponentType, type FunctionComponent } from 'react'
import { withRetry } from './page-load'

/**
 * Content downloaded when a page needs it. `load` starts (or joins) the
 * download; `use` gives the value while rendering, and makes the nearest
 * <Suspense> wait when it is not here yet. Loaded ahead (main.tsx, or a page
 * written at build time), `use` answers at once, so nothing blinks.
 */
export interface OnDemand<T> {
  load(key: string): Promise<T>
  use(key: string): T
}

type Entry<T> = { promise: Promise<T>; value?: { data: T }; error?: unknown }

export function onDemand<T>(fetchKey: (key: string) => Promise<T>): OnDemand<T> {
  const entries = new Map<string, Entry<T>>()

  const start = (key: string): Entry<T> => {
    const entry: Entry<T> = {
      promise: withRetry(() => fetchKey(key)).then(
        (data) => {
          entry.value = { data }
          return data
        },
        (error: unknown) => {
          entry.error = error
          throw error
        },
      ),
    }
    // Whoever waits hears about a failure; nobody waiting is not an error of its own.
    entry.promise.catch(() => undefined)
    entries.set(key, entry)
    return entry
  }

  return {
    load(key) {
      const entry = entries.get(key)
      // A download that failed (offline) is tried again.
      return (entry && entry.error === undefined ? entry : start(key)).promise
    },
    use(key) {
      const entry = entries.get(key) ?? start(key)
      if (entry.value) return entry.value.data
      if (entry.error !== undefined) throw entry.error
      throw entry.promise
    },
  }
}

/** A page whose code is downloaded on demand; unlike React.lazy it shows at once when it was loaded ahead. */
export function onDemandPage(load: () => Promise<{ default: ComponentType }>): FunctionComponent & { load: () => Promise<unknown> } {
  const code = onDemand(load)
  const Page: FunctionComponent = () => createElement(code.use('').default)
  return Object.assign(Page, { load: () => code.load('') })
}
