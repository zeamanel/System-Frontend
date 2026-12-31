import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { isPrintProblem, type DocumentCheckResult } from '../../lib/document-check/check'
import { AlertIcon, CheckIcon, DownloadIcon, PrinterIcon, ShieldIcon, SmartphoneIcon } from '../icons'
import { Button, Dialog, Spinner } from '../ui'
import { useIssueText } from './check-issue-text'

const PROBLEMS_LISTED = 5
/** Fewer, so that Print stays in view on a phone. */
const NOTES_LISTED = 3

export interface FinishDialogProps {
  onClose: () => void
  /** 'failed': the check could not run (it never blocks printing). */
  check: DocumentCheckResult | 'checking' | 'failed'
  onReview: () => void
  onPrint: () => void
  onPdf: () => void
  onWord: () => void
  onTelegram: () => void
  onMakeFinal?: () => void
  exportPending: boolean
  exportError: string | null
}

/** The last step: what the check found, and every way out, on one screen. */
export function FinishDialog({
  onClose,
  check,
  onReview,
  onPrint,
  onPdf,
  onWord,
  onTelegram,
  onMakeFinal,
  exportPending,
  exportError,
}: FinishDialogProps) {
  const { t } = useI18n()
  const actions: { id: string; icon: ReactNode; label: string; hint: string; run: () => void; needsExport?: boolean }[] = [
    { id: 'print', icon: <PrinterIcon size={16} />, label: t('editor.exportPrintPdf'), hint: t('editor.exportPrintPdfHint'), run: onPrint },
    { id: 'pdf', icon: <DownloadIcon size={16} />, label: t('editor.exportPdfServer'), hint: t('editor.exportPdfServerHint'), run: onPdf, needsExport: true },
    { id: 'telegram', icon: <SmartphoneIcon size={16} />, label: t('editor.sendTelegram'), hint: t('editor.sendTelegramHint'), run: onTelegram, needsExport: true },
    { id: 'word', icon: <DownloadIcon size={16} />, label: t('editor.exportDocx'), hint: t('editor.exportDocxHint'), run: onWord, needsExport: true },
    ...(onMakeFinal ? [{ id: 'final', icon: <ShieldIcon size={16} />, label: t('final.menu'), hint: t('final.menuHint'), run: onMakeFinal }] : []),
  ]

  // With problems on the page, the main button is to look at them; printing stays one tap away.
  const hasProblems = typeof check === 'object' && check.issues.some(isPrintProblem)

  return (
    <Dialog open onClose={onClose} title={t('path.do.print')} closeLabel={t('common.close')}>
      <div className="finish-dialog" data-testid="finish-dialog">
        <CheckOutcome check={check} onReview={onReview} />
        <div className="editor-export-menu">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={['editor-export-menu__item', action.id === 'print' ? `editor-export-menu__item--${hasProblems ? 'plain' : 'main'}` : null].filter(Boolean).join(' ')}
              onClick={action.run}
              disabled={action.needsExport && exportPending}
              data-testid={`finish-${action.id}-action`}
            >
              {action.icon}
              <span>
                <strong>{action.label}</strong>
                <small>{action.hint}</small>
              </span>
            </button>
          ))}
          {exportPending ? <p className="editor-export-menu__status">{t('editor.exportStarted')}</p> : null}
          {exportError ? (
            <p className="editor-export-menu__status editor-export-menu__status--error" role="alert">
              {exportError}
            </p>
          ) : null}
        </div>
      </div>
    </Dialog>
  )
}

function CheckOutcome({ check, onReview }: Pick<FinishDialogProps, 'check' | 'onReview'>) {
  const { t } = useI18n()
  const issueText = useIssueText()
  if (check === 'checking' || check === 'failed') {
    return (
      <div className="finish-dialog__result" role="status" data-testid="finish-check" data-outcome={check}>
        <p>
          {check === 'checking' ? <Spinner size={14} /> : <AlertIcon size={16} />}
          {t(check === 'checking' ? 'check.running' : 'path.checkFailed')}
        </p>
      </div>
    )
  }
  const problems = check.issues.filter(isPrintProblem)
  // Nothing that would show on paper: still say what is worth a look, such as a line left to fill in by hand.
  const listed = problems.length > 0 ? problems : check.issues
  const shown = problems.length > 0 ? PROBLEMS_LISTED : NOTES_LISTED
  return (
    <div
      className={['finish-dialog__result', problems.length > 0 ? 'finish-dialog__result--problems' : 'finish-dialog__result--ok'].join(' ')}
      role="status"
      data-testid="finish-check"
      data-outcome={problems.length > 0 ? 'problems' : 'ok'}
    >
      <p>
        {problems.length > 0 ? <AlertIcon size={16} /> : <CheckIcon size={16} />}
        {problems.length === 0
          ? t(listed.length > 0 ? 'path.readyWithNotes' : 'check.allGood')
          : t(problems.length === 1 ? 'check.print.bodyOne' : 'check.print.body', { errors: String(problems.length) })}
      </p>
      {check.local ? <p>{t('check.local')}</p> : null}
      {listed.length > 0 ? (
        <>
          <ul>
            {listed.slice(0, shown).map((issue) => (
              <li key={issue.id}>{issueText(issue)}</li>
            ))}
          </ul>
          {listed.length > shown ? <p>{t('check.print.more', { count: String(listed.length - shown) })}</p> : null}
          <Button variant={problems.length > 0 ? 'primary' : 'secondary'} size="sm" onClick={onReview} data-testid="finish-review">
            {t(problems.length > 0 ? 'check.print.review' : 'path.reviewNotes')}
          </Button>
        </>
      ) : null}
    </div>
  )
}
