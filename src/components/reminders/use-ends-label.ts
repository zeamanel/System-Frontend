import { useI18n } from '../../i18n'
import { daysLeft } from '../../lib/reminders/dates'

/** "Ends in 7 days", "Ends tomorrow", "Ends today" or "Ended". */
export function useEndsLabel(): (endsOn: string) => string {
  const { t } = useI18n()
  return (endsOn) => {
    const left = daysLeft(endsOn)
    if (left < 0) return t('reminder.ended')
    if (left === 0) return t('reminder.endsToday')
    return left === 1 ? t('reminder.endsTomorrow') : t('reminder.endsIn', { count: left })
  }
}
