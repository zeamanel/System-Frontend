import './reminders.css'

import { Link, useNavigate } from 'react-router-dom'
import { useFormatDate } from '../../hooks/use-format-date'
import { useReminders } from '../../hooks/use-reminders'
import { useI18n } from '../../i18n'
import { daysLeft, ENDING_SOON_DAYS, RENEW_FROM_DAYS, toLocalDate } from '../../lib/reminders/dates'
import { Badge, Button, Panel } from '../ui'
import { useEndsLabel } from './use-ends-label'
import { useRenew } from './use-renew'

const MAX_ROWS = 5

/** Home page: the documents that end soon or ended lately, the first to end on top. Not there when there are none. */
export function EndingSoonPanel() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const formatDate = useFormatDate()
  const endsLabel = useEndsLabel()
  const { renew, pending } = useRenew((id) => navigate(`/documents/${encodeURIComponent(id)}`))
  const soon = (useReminders().data ?? []).filter((reminder) => daysLeft(reminder.endsOn) <= ENDING_SOON_DAYS)
  if (soon.length === 0) return null

  return (
    <Panel title={t('reminder.endingSoon')}>
      <ul className="ending-soon" data-testid="ending-soon">
        {soon.slice(0, MAX_ROWS).map(({ documentId, title, endsOn }) => (
          <li key={documentId} className="ending-soon__row">
            <Link className="ending-soon__link" to={`/documents/${encodeURIComponent(documentId)}`}>
              <span className="ending-soon__title">{title}</span>
              <span className="ending-soon__meta">
                <Badge variant={daysLeft(endsOn) < 0 ? 'error' : 'warning'}>{endsLabel(endsOn)}</Badge>
                {formatDate(toLocalDate(endsOn))}
              </span>
            </Link>
            {daysLeft(endsOn) <= RENEW_FROM_DAYS ? (
              <Button variant="secondary" size="sm" disabled={pending} onClick={() => void renew({ id: documentId, title })} data-testid={`renew-${documentId}`}>
                {t('reminder.renewShort')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
