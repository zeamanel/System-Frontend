import { createContext, useContext, useEffect } from 'react'
import { env } from '../config/env'
import { headTags, type PageHead } from './head'

/** While pages are written at build time, the page's head is collected here instead of set on the document. */
export interface HeadCollector {
  head: PageHead | null
}
export const HeadCollectorContext = createContext<HeadCollector | null>(null)

const MARK = 'data-page-head'

/** Puts a public page's title, description, language links and share tags in the document head. */
export function usePageHead(input: Omit<PageHead, 'siteName'>): void {
  const collector = useContext(HeadCollectorContext)
  const head: PageHead = { ...input, siteName: env.appName }
  // Build time: rendering only, no effects; the build script writes these into the page.
  if (collector) collector.head = head

  const key = JSON.stringify(head)
  useEffect(() => {
    const previousTitle = document.title
    document.title = head.title
    // Tags this page adds replace the ones the page was built with (or the previous page's).
    document.head.querySelectorAll(`[${MARK}], meta[name="description"], meta[name="robots"], link[rel="canonical"], link[rel="alternate"][hreflang]`).forEach((element) => element.remove())
    const added = headTags(head).map(({ tag, attrs, text }) => {
      const element = document.createElement(tag)
      for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value)
      if (text !== undefined) element.textContent = text
      element.setAttribute(MARK, '')
      document.head.appendChild(element)
      return element
    })
    return () => {
      for (const element of added) element.remove()
      document.title = previousTitle
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for the whole head
  }, [key])
}
