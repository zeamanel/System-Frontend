import { useState } from 'react'
import { useI18n } from '../../i18n'
import { formatPickedDate, parseFlexibleDate, type DateParts } from '../../lib/ethiopian/calendar'
import { Popover } from '../ui'
import { DateCalendar } from './DateCalendar'
import { todayParts } from './today'
import './DatePicker.css'

export interface DatePickerProps {
  /** The field's current text: a Gregorian date in it opens the picker on that day. */
  value: string
  /** Document language: decides how the picked date is written (Ethiopian calendar for Amharic). */
  language: string
  onPick: (formatted: string) => void
}

/**
 * A calendar beside a date field. It shows Ethiopian (ዓ.ም.) or Gregorian
 * months, both dates of the chosen day, and writes the date the way the
 * document's language writes it (formatPickedDate).
 */
export function DatePicker({ value, language, onPick }: DatePickerProps) {
  const { t } = useI18n()
  return (
    <Popover
      label={<span aria-hidden="true">📅</span>}
      ariaLabel={t('datePicker.open')}
      align="left"
      panelClassName="date-picker-panel"
    >
      {(close) => <DatePickerPanel value={value} language={language} onPick={(text) => { onPick(text); close() }} />}
    </Popover>
  )
}

function DatePickerPanel({ value, language, onPick }: DatePickerProps) {
  const { t } = useI18n()
  const [selected, setSelected] = useState<DateParts>(() => parseFlexibleDate(value) ?? todayParts())
  return (
    <div className="date-picker" data-testid="date-picker">
      <DateCalendar
        selected={selected}
        onSelect={setSelected}
        onConfirm={(day) => onPick(formatPickedDate(day, language))}
        startWith={language === 'am' ? 'ethiopian' : 'gregorian'}
      />
      <button type="button" className="btn btn--primary btn--sm date-picker__use" onClick={() => onPick(formatPickedDate(selected, language))} data-testid="date-picker-use">
        {t('datePicker.use', { date: formatPickedDate(selected, language) })}
      </button>
    </div>
  )
}
