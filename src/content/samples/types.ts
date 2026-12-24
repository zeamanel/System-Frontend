/** One part of a sample document. */
export type SampleBlock =
  | { heading: string }
  | { text: string }
  | { list: readonly string[] }
  /** Label and value lines ("Position: Accountant"). */
  | { facts: ReadonlyArray<readonly [label: string, value: string]> }
  /** The last `totals` rows are totals. Columns after the first are numbers when `numeric`. */
  | { table: { head: readonly string[]; rows: ReadonlyArray<readonly string[]>; totals?: number; numeric?: boolean } }

/** A finished one-page document, as shown to visitors. Every name, number and company in it is made up. */
export interface SampleDocument {
  /** Organization name, then its address line. */
  letterhead?: readonly string[]
  /** Reference and date, at the end of the line. */
  meta?: readonly string[]
  to?: readonly string[]
  title: string
  body: readonly SampleBlock[]
  signatures?: ReadonlyArray<{ role: string; name: string }>
}

/** Templates (by address) that have a sample document. */
export const SAMPLE_SLUGS = [
  'letter',
  'cv',
  'cover-letter-generic',
  'kebele-id-application',
  'employment-contract',
  'operational-status-report',
  'power-of-attorney',
  'work-experience-certificate',
  'loan-agreement',
  'proforma-invoice',
] as const

/** The ones on the home page. */
export const HOME_SAMPLES = ['proforma-invoice', 'employment-contract', 'cover-letter-generic'] as const satisfies readonly SampleSlug[]

export type SampleSlug = (typeof SAMPLE_SLUGS)[number]
export type SampleSet = Record<SampleSlug, SampleDocument>
