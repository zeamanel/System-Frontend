import './reminders.css'

import { useFormatDate } from '../../hooks/use-format-date'
import { useDocumentReminder } from '../../hooks/use-reminders'
import { useI18n } from '../../i18n'
import { daysLeft, RENEW_FROM_DAYS, toLocalDate } from '../../lib/reminders/dates'
import { Button } from '../ui'
import { useEndsLabel } from './use-ends-label'
import { useRenew } from './use-renew'

export interface EndDateBarProps {
  document: { id: string; title: string }
  onChangeDate: () => void
  /** Opens the renewed copy (the route owns navigation). */
  onOpenDocument: (documentId: string) => void
  /** Saves what is being written first, so the copy has it; false: it could not be saved. */
  beforeRenew?: () => Promise<boolean>
  className?: string
}

/** On a document that ends soon or has ended: says so and offers to renew it. Nothing otherwise. */
export function EndDateBar({ document, onChangeDate, onOpenDocument, beforeRenew, className }: EndDateBarProps) {
  const { t } = useI18n()
  const formatDate = useFormatDate()
  const endsLabel = useEndsLabel()
  const { renew, pending } = useRenew(onOpenDocument)
  const reminder = useDocumentReminder(document.id)
  if (!reminder || daysLeft(reminder.endsOn) > RENEW_FROM_DAYS) return null

  return (
    <div className={['end-date-bar', className].filter(Boolean).join(' ')} role="status" data-testid="end-date-bar">
      <span>
        <strong>{endsLabel(reminder.endsOn)}</strong> · {formatDate(toLocalDate(reminder.endsOn))}
      </span>
      <span className="end-date-bar__actions">
        <Button variant="ghost" size="sm" onClick={onChangeDate} data-testid="end-date-change">
          {t('reminder.change')}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          loading={pending}
          onClick={() => void (async () => {
            // Unsaved text stays in the editor, which shows why it could not be saved.
            if (beforeRenew && !(await beforeRenew())) return
            await renew(document)
          })()}
          data-testid="end-date-renew"
        >
          {t('reminder.renew')}
        </Button>
      </span>
    </div>
  )
}
