import type { DateParts } from '../ethiopian/calendar'

/** Days as "YYYY-MM-DD" text, the way the server keeps them (its lib/reminders.ts has the same rules). */

const DAY_MS = 86_400_000
/** Ethiopia is UTC+3 all year. */
const ETHIOPIA_OFFSET_MS = 3 * 3_600_000

/** How many days before the end one can be reminded. */
export const REMINDER_DAYS = [60, 30, 14, 7, 3, 1, 0] as const
export const DEFAULT_REMINDER_DAYS: readonly number[] = [30, 7, 0]
/** From this many days before the end, the document says so and offers to renew it. */
export const RENEW_FROM_DAYS = 30
/** The home page lists documents that end within this many days. */
export const ENDING_SOON_DAYS = 60

const time = (day: string): number => Date.parse(`${day}T00:00:00Z`)

/** Today in Ethiopia. */
export const today = (now = Date.now()): string => new Date(now + ETHIOPIA_OFFSET_MS).toISOString().slice(0, 10)
export const addDays = (day: string, days: number): string => new Date(time(day) + days * DAY_MS).toISOString().slice(0, 10)
/** Days from today to `day`: 0 today, negative when it has passed. */
export const daysLeft = (day: string, from = today()): number => Math.round((time(day) - time(from)) / DAY_MS)

/** The same day some months later; a shorter month ends earlier (31 January + 1 month: 28 February). */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split('-').map(Number)
  const lastOfMonth = new Date(Date.UTC(year, month - 1 + months + 1, 0))
  lastOfMonth.setUTCDate(Math.min(date, lastOfMonth.getUTCDate()))
  return lastOfMonth.toISOString().slice(0, 10)
}

export function toParts(day: string): DateParts {
  const [year, month, date] = day.split('-').map(Number)
  return { year, month, day: date }
}

const pad = (value: number): string => String(value).padStart(2, '0')
export const fromParts = (parts: DateParts): string => `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`

/** For the date formatters, which read a Date in the browser's own time. */
export function toLocalDate(day: string): Date {
  const { year, month, day: date } = toParts(day)
  return new Date(year, month - 1, date)
}

/** The first reminder still to come, or null. */
export function nextReminder(endsOn: string, daysBefore: readonly number[], from = today()): string | null {
  return daysBefore.map((days) => addDays(endsOn, -days)).filter((day) => day > from).sort()[0] ?? null
}
