import type { Block, DocSection } from '../info/types'

/**
 * The answer pages: the questions people actually ask, answered properly, on
 * a page that also offers the document the answer is needed for.
 *
 * These pages state law, not arithmetic. Every claim names the proclamation it
 * comes from, each page carries the same notice that no Ethiopian lawyer has
 * checked it for SenedDesk yet (docs/LEGAL-SOURCES.md in the backend holds the
 * register), and where a widely repeated figure cannot be traced to its source
 * the page says so instead of repeating it.
 */

export const ANSWER_PAGES_PATH = '/answers'

export const ANSWER_SLUGS = ['employment-contract', 'power-of-attorney', 'inheritance'] as const
export type AnswerSlug = (typeof ANSWER_SLUGS)[number]

export interface AnswerContent {
  /** The heading, and the question the page answers. */
  title: string
  /** The <title>; `{app}` is filled in by the page. */
  pageTitle: string
  description: string
  /** The answer in one paragraph: first on the page, and what gets quoted. */
  answer: string
  sections: DocSection[]
  /** What confident sources get wrong. */
  watch: Block[]
  faqs: Array<{ q: string; a: string }>
  /** The laws behind the page. */
  sources: string
}

/** Template slugs in the public catalogue that produce the document each page is about. */
export const ANSWER_TEMPLATES: Record<AnswerSlug, readonly string[]> = {
  'employment-contract': ['employment-contract', 'domestic-worker-contract', 'employment-termination-letter', 'employee-clearance-certificate'],
  'power-of-attorney': ['power-of-attorney', 'power-of-attorney-revocation'],
  inheritance: ['inheritance-certificate-petition', 'last-will-and-testament', 'marriage-property-contract'],
}

export const answerPath = (slug: string): string => `${ANSWER_PAGES_PATH}/${slug}`
