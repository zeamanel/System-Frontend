import { env } from '../../config/env'
import { apiClient } from '../api'
import { getRepositories } from '../repositories'
import { addDays, nextReminder, today } from './dates'

/**
 * When the person's documents end, and when to remind them (backend
 * docs/API.md "End dates and reminders"). The server sends the reminders; in
 * demo mode the dates are kept in this browser and nothing is sent.
 */

export interface DocumentReminder {
  documentId: string
  title: string
  /** "YYYY-MM-DD" */
  endsOn: string
  daysBefore: number[]
  /** The next reminder; null when all were sent. */
  nextOn: string | null
}

const DEMO_KEY = 'docuA4.fixture.reminders'
type DemoReminder = Pick<DocumentReminder, 'endsOn' | 'daysBefore'>

const online = (): boolean => env.dataSource === 'http'

function demoReminders(): Record<string, DemoReminder> {
  try {
    const raw = globalThis.localStorage?.getItem(DEMO_KEY)
    if (raw) return JSON.parse(raw) as Record<string, DemoReminder>
  } catch {
    // Storage blocked or damaged: start from the sample.
  }
  return { 'doc-fixture-1': { endsOn: addDays(today(), 7), daysBefore: [30, 7, 0] } }
}

function saveDemoReminders(reminders: Record<string, DemoReminder>): void {
  globalThis.localStorage?.setItem(DEMO_KEY, JSON.stringify(reminders))
}

/** The person's documents with an end date, the soonest first. */
export async function listReminders(): Promise<DocumentReminder[]> {
  if (online()) return apiClient.get<DocumentReminder[]>('/reminders', { auth: 'required' })
  const titles = new Map((await getRepositories().documents.list()).map((document) => [document.id, document.title]))
  return Object.entries(demoReminders())
    .flatMap(([documentId, { endsOn, daysBefore }]) => {
      const title = titles.get(documentId)
      return title === undefined ? [] : [{ documentId, title, endsOn, daysBefore, nextOn: nextReminder(endsOn, daysBefore) }]
    })
    .sort((a, b) => a.endsOn.localeCompare(b.endsOn))
}

export async function saveReminder(documentId: string, input: DemoReminder): Promise<{ nextOn: string | null }> {
  if (online()) {
    return apiClient.put<DocumentReminder>(`/documents/${encodeURIComponent(documentId)}/reminder`, input, { auth: 'required' })
  }
  saveDemoReminders({ ...demoReminders(), [documentId]: input })
  return { nextOn: nextReminder(input.endsOn, input.daysBefore) }
}

export async function removeReminder(documentId: string): Promise<void> {
  if (online()) {
    await apiClient.delete(`/documents/${encodeURIComponent(documentId)}/reminder`, { auth: 'required' })
    return
  }
  const { [documentId]: _removed, ...others } = demoReminders()
  saveDemoReminders(others)
}
