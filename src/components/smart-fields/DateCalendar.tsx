import { useState } from 'react'
import { useI18n } from '../../i18n'
import {
  ETHIOPIAN_MONTHS_AM,
  gregorianMonthName,
  gregorianToEthiopian,
  pickerMonth,
  stepPickerMonth,
  type DateParts,
  type PickerCalendar,
} from '../../lib/ethiopian/calendar'
import { ArrowLeftIcon, ArrowRightIcon } from '../icons'
import { todayParts } from './today'
import './DatePicker.css'

const orderOf = (g: DateParts): number => g.year * 10_000 + g.month * 100 + g.day
const sameDay = (a: DateParts, b: DateParts): boolean => orderOf(a) === orderOf(b)

const monthOf = (calendar: PickerCalendar, g: DateParts) => {
  const { year, month } = calendar === 'ethiopian' ? gregorianToEthiopian(g) : g
  return { year, month }
}

export interface DateCalendarProps {
  /** The chosen day (null: none yet; the calendar then opens on today). */
  selected: DateParts | null
  onSelect: (day: DateParts) => void
  /** A double click chooses a day and finishes. */
  onConfirm?: (day: DateParts) => void
  startWith: PickerCalendar
  /** Days before this one cannot be chosen. */
  min?: DateParts
}

/** A month of days in the Ethiopian (ዓ.ም.) or Gregorian calendar, with both dates of the chosen day below. */
export function DateCalendar({ selected, onSelect, onConfirm, startWith, min }: DateCalendarProps) {
  const { t } = useI18n()
  const today = todayParts()
  const [calendar, setCalendar] = useState<PickerCalendar>(startWith)
  const [shown, setShown] = useState(() => monthOf(startWith, selected ?? today))
  // A day chosen elsewhere ("In 1 year") brings its month.
  const [followed, setFollowed] = useState(selected)
  if (selected && (!followed || !sameDay(selected, followed))) {
    setFollowed(selected)
    setShown(monthOf(calendar, selected))
  }
  const month = pickerMonth(calendar, shown.year, shown.month)
  const ec = selected ? gregorianToEthiopian(selected) : null

  const switchTo = (next: PickerCalendar): void => {
    setCalendar(next)
    // The chosen day's month; without one, the month being looked at.
    setShown(monthOf(next, selected ?? month.days[0].gregorian))
  }
  const title =
    calendar === 'ethiopian'
      ? `${ETHIOPIAN_MONTHS_AM[shown.month - 1]} ${shown.year} ዓ.ም.`
      : `${gregorianMonthName(shown.month, 'en')} ${shown.year}`

  return (
    <>
      <div className="date-picker__calendars" role="radiogroup" aria-label={t('datePicker.calendar')}>
        {(['ethiopian', 'gregorian'] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={calendar === option}
            className="date-picker__calendar"
            onClick={() => switchTo(option)}
            data-testid={`date-picker-${option}`}
          >
            {t(option === 'ethiopian' ? 'datePicker.ethiopian' : 'datePicker.gregorian')}
          </button>
        ))}
      </div>
      <div className="date-picker__head">
        <button type="button" className="date-picker__step" aria-label={t('datePicker.previous')} onClick={() => setShown(stepPickerMonth(calendar, shown.year, shown.month, -1))}>
          <ArrowLeftIcon size={14} />
        </button>
        <span className="date-picker__title" data-testid="date-picker-title">{title}</span>
        <button type="button" className="date-picker__step" aria-label={t('datePicker.next')} onClick={() => setShown(stepPickerMonth(calendar, shown.year, shown.month, 1))}>
          <ArrowRightIcon size={14} />
        </button>
      </div>
      <div className="date-picker__grid" role="grid" aria-label={title}>
        {t('datePicker.weekdays').split(',').map((name) => (
          <span key={name} className="date-picker__weekday" role="columnheader">{name}</span>
        ))}
        {Array.from({ length: month.leading }, (_, index) => <span key={`blank-${index}`} />)}
        {month.days.map((entry) => (
          <button
            key={entry.day}
            type="button"
            role="gridcell"
            aria-selected={selected !== null && sameDay(entry.gregorian, selected)}
            className={['date-picker__day', sameDay(entry.gregorian, today) ? 'date-picker__day--today' : null].filter(Boolean).join(' ')}
            disabled={min !== undefined && orderOf(entry.gregorian) < orderOf(min)}
            onClick={() => onSelect(entry.gregorian)}
            onDoubleClick={onConfirm ? () => onConfirm(entry.gregorian) : undefined}
          >
            {entry.day}
          </button>
        ))}
      </div>
      {selected && ec ? (
        <p className="date-picker__both" data-testid="date-picker-both">
          {ETHIOPIAN_MONTHS_AM[ec.month - 1]} {ec.day} ቀን {ec.year} ዓ.ም. · {selected.day} {gregorianMonthName(selected.month, 'en')} {selected.year}
        </p>
      ) : null}
    </>
  )
}
