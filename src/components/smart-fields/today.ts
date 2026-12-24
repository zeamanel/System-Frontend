import type { DateParts } from '../../lib/ethiopian/calendar'

/** Today in the browser's own time. */
export function todayParts(): DateParts {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}
