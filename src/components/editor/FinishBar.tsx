import './FinishBar.css'

import { useI18n } from '../../i18n'
import { FINISH_STEPS, type FinishStep } from '../../lib/editor/finish-path'
import { AlertIcon, CheckIcon, PrinterIcon } from '../icons'
import { Button, Spinner } from '../ui'

export interface FinishBarProps {
  step: FinishStep
  /** Required answers still empty (0 where there are no questions to count). */
  missing: number
  /** Places on the page still to fill in, such as [payment deadline]. */
  gaps: number
  writing: boolean
  failed: boolean
  onNext: () => void
  onPrintOrShare: () => void
}

/** Where the document stands on its way to paper, and one button for what comes next. */
export function FinishBar({ step, missing, gaps, writing, failed, onNext, onPrintOrShare }: FinishBarProps) {
  const { t } = useI18n()
  const current = writing ? 'draft' : step
  const index = FINISH_STEPS.indexOf(current)
  const label =
    step === 'check' && gaps > 0
      ? gaps === 1
        ? t('path.do.gap')
        : t('path.do.gaps', { count: String(gaps) })
      : failed && step === 'draft'
        ? t('common.retry')
        : t(`path.do.${step}`)
  const note = failed
    ? t('path.draftFailed')
    : step === 'fill' && missing > 0
      ? missing === 1
        ? t('path.missingOne')
        : t('path.missing', { count: String(missing) })
      : null

  return (
    <section className="finish-bar" aria-label={t('path.label')} data-testid="finish-bar" data-step={current}>
      <ol className="finish-bar__steps">
        {FINISH_STEPS.map((name, position) => (
          <li
            key={name}
            className={[
              'finish-bar__step',
              position < index ? 'finish-bar__step--done' : null,
              position === index ? 'finish-bar__step--current' : null,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-current={position === index ? 'step' : undefined}
          >
            <span className="finish-bar__mark" aria-hidden="true">
              {position < index ? <CheckIcon size={11} /> : position + 1}
            </span>
            {t(`path.step.${name}`)}
          </li>
        ))}
      </ol>
      {/* Phones show the current step alone, in words. */}
      <p className="finish-bar__now" aria-hidden="true">
        <small>{t('path.progress', { current: String(index + 1), total: String(FINISH_STEPS.length) })}</small>
        <strong>{t(`path.step.${current}`)}</strong>
      </p>
      <p
        className={['finish-bar__note', failed && !writing ? 'finish-bar__note--error' : null].filter(Boolean).join(' ')}
        role="status"
        data-testid="finish-note"
      >
        {writing ? (
          <>
            <Spinner size={14} /> {t('editor.generating')}
          </>
        ) : note ? (
          <>
            {failed ? <AlertIcon size={14} /> : null} {note}
          </>
        ) : null}
      </p>
      {writing ? null : (
        <span className="finish-bar__actions">
          {/* Print is never more than a tap away on a phone, whatever is still open. */}
          {step === 'check' ? (
            <Button
              variant="secondary"
              icon={<PrinterIcon size={18} />}
              className="finish-bar__print"
              onClick={onPrintOrShare}
              aria-label={t('path.do.print')}
              title={t('path.do.print')}
              data-testid="finish-print"
            />
          ) : null}
          <Button variant="primary" onClick={onNext} className="finish-bar__next" data-testid="finish-next">
            {label}
          </Button>
        </span>
      )}
    </section>
  )
}
