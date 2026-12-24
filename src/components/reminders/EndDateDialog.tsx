import './reminders.css'

import { useContext, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { useFormatDate } from '../../hooks/use-format-date'
import { useDocumentReminder, useSetReminder } from '../../hooks/use-reminders'
import { queryKeys } from '../../lib/query-keys'
import { addDays, addMonths, daysLeft, DEFAULT_REMINDER_DAYS, fromParts, REMINDER_DAYS, today, toLocalDate, toParts } from '../../lib/reminders/dates'
import { getTelegramLink, telegramLinkAvailable } from '../../lib/telegram-link/client'
import { PreferencesContext } from '../../preferences/context'
import { DateCalendar } from '../smart-fields'
import { Button, Dialog, useToast } from '../ui'

/** Usual lengths of a contract, from today. */
const LENGTHS = [
  { months: 6, key: 'reminder.in6Months' },
  { months: 12, key: 'reminder.in1Year' },
  { months: 24, key: 'reminder.in2Years' },
  { months: 60, key: 'reminder.in5Years' },
] as const

export interface EndDateDialogProps {
  documentId: string
  onClose: () => void
}

/** When the document ends, and how long before it to be reminded. Mount it when it opens. */
export function EndDateDialog({ documentId, onClose }: EndDateDialogProps) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const formatDate = useFormatDate()
  const ethiopianDates = useContext(PreferencesContext)?.preferences.formatting.dateFormat === 'ethiopian'
  const saved = useDocumentReminder(documentId)
  const setReminder = useSetReminder(documentId)
  const telegram = useQuery({ queryKey: queryKeys.telegramLink, queryFn: ({ signal }) => getTelegramLink(signal), enabled: telegramLinkAvailable() })

  const tomorrow = addDays(today(), 1)
  // A date that has passed is not offered again: a new one is chosen.
  const [endsOn, setEndsOn] = useState<string | null>(saved && saved.endsOn >= tomorrow ? saved.endsOn : null)
  const [chosenDays, setChosenDays] = useState<readonly number[]>(saved?.daysBefore ?? DEFAULT_REMINDER_DAYS)

  // Only the days that are still to come can be kept.
  const possible = (days: number): boolean => endsOn === null || days < daysLeft(endsOn)
  const daysBefore = chosenDays.filter(possible)
  const pending = setReminder.isPending

  const toggle = (days: number): void =>
    setChosenDays((current) => (current.includes(days) ? current.filter((item) => item !== days) : [...current, days]))

  const save = async (): Promise<void> => {
    if (!endsOn) return
    try {
      const { nextOn } = await setReminder.mutateAsync({ endsOn, daysBefore })
      toast.push(nextOn ? t('reminder.saved', { date: formatDate(toLocalDate(nextOn)) }) : t('reminder.savedPlain'), { variant: 'success' })
      onClose()
    } catch {
      // The dialog says so.
    }
  }
  const remove = async (): Promise<void> => {
    try {
      await setReminder.mutateAsync(null)
      toast.push(t('reminder.removed'), { variant: 'success' })
      onClose()
    } catch {
      // The dialog says so.
    }
  }

  const dayLabel = (days: number): string =>
    days === 0 ? t('reminder.onTheDay') : days === 1 ? t('reminder.dayBefore') : t('reminder.daysBefore', { count: days })

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('reminder.title')}
      closeLabel={t('common.close')}
      footer={
        <>
          {saved ? (
            <Button variant="ghost" className="end-date__remove" onClick={() => void remove()} disabled={pending} data-testid="reminder-remove">
              {t('reminder.remove')}
            </Button>
          ) : null}
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={() => void save()} loading={pending} disabled={!endsOn || daysBefore.length === 0} data-testid="reminder-save">
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="end-date">
        <p>{t('reminder.intro')}</p>
        <fieldset className="end-date__group">
          <legend>{t('reminder.pickEnd')}</legend>
          <div className="end-date__choices">
            {LENGTHS.map(({ months, key }) => {
              const day = addMonths(today(), months)
              return (
                <button key={months} type="button" className="end-date__choice" aria-pressed={endsOn === day} onClick={() => setEndsOn(day)} data-testid={`reminder-in-${months}`}>
                  {t(key)}
                </button>
              )
            })}
          </div>
          <div className="date-picker end-date__calendar">
            <DateCalendar
              selected={endsOn ? toParts(endsOn) : null}
              onSelect={(day) => setEndsOn(fromParts(day))}
              startWith={ethiopianDates || locale === 'am' ? 'ethiopian' : 'gregorian'}
              min={toParts(tomorrow)}
            />
          </div>
        </fieldset>
        <fieldset className="end-date__group">
          <legend>{t('reminder.when')}</legend>
          <div className="end-date__choices">
            {REMINDER_DAYS.map((days) => (
              <button
                key={days}
                type="button"
                className="end-date__choice"
                aria-pressed={daysBefore.includes(days)}
                disabled={!possible(days)}
                onClick={() => toggle(days)}
                data-testid={`reminder-days-${days}`}
              >
                {dayLabel(days)}
              </button>
            ))}
          </div>
        </fieldset>
        <p className="end-date__note" data-testid="reminder-where">
          {!telegramLinkAvailable()
            ? t('reminder.demo')
            : telegram.data?.linked
              ? t('reminder.withTelegram')
              : t('reminder.inApp')}
          {telegramLinkAvailable() && telegram.data?.linked === false ? (
            <>
              {' '}
              <Link to="/settings">{t('reminder.linkTelegram')}</Link>
            </>
          ) : null}
        </p>
        {setReminder.isError ? (
          <p className="end-date__error" role="alert">
            {t('reminder.failed')}
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
