import './final.css'

import { useState } from 'react'
import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import type { DocumentCheckIssue } from '../../lib/document-check/check'
import { FinalError } from '../../lib/finals/client'
import { useIssueText } from '../editor/check-issue-text'
import { Button, Dialog } from '../ui'

export interface MakeFinalDialogProps {
  open: boolean
  onClose: () => void
  /** Makes the document final (saving the latest edits first). `acceptProblems`: the person saw them and goes on. */
  onConfirm: (showText: boolean, acceptProblems: boolean) => Promise<void>
  /** Closes the dialog and shows the problems next to the text. */
  onReview: (issues: DocumentCheckIssue[]) => void
  /** A kind of document that usually holds private details: its text starts off the public page. */
  personal?: boolean
}

const ERROR_KEYS: Record<Exclude<FinalError['reason'], 'problems'>, MessageKey> = {
  demo: 'final.demo',
  empty: 'final.empty',
  'already-final': 'final.already',
  failed: 'final.failed',
}

/** Problems listed in the dialog; the rest are counted. */
const LISTED = 5

/** Explains what "final" means (locked, a code and QR on every copy) and whether the text shows on the check page. */
export function MakeFinalDialog({ open, onClose, onConfirm, onReview, personal = false }: MakeFinalDialogProps) {
  const { t } = useI18n()
  const issueText = useIssueText()
  const [showText, setShowText] = useState(!personal)
  const [problems, setProblems] = useState<DocumentCheckIssue[] | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<MessageKey | null>(null)

  const confirm = async () => {
    setError(null)
    setPending(true)
    try {
      await onConfirm(showText, problems !== null)
    } catch (caught) {
      if (caught instanceof FinalError && caught.reason === 'problems') setProblems(caught.issues)
      else setError(caught instanceof FinalError ? ERROR_KEYS[caught.reason as keyof typeof ERROR_KEYS] : 'final.failed')
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('final.dialogTitle')}
      closeLabel={t('common.close')}
      width="md"
      footer={
        <>
          {problems ? (
            <>
              <Button variant="secondary" loading={pending} onClick={() => void confirm()} data-testid="final-anyway">
                {t('final.anyway')}
              </Button>
              <Button variant="primary" disabled={pending} onClick={() => onReview(problems)} data-testid="final-review">
                {t('check.print.review')}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={onClose} disabled={pending}>
                {t('common.cancel')}
              </Button>
              <Button variant="primary" loading={pending} onClick={() => void confirm()} data-testid="final-confirm">
                {t('final.confirm')}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="final-dialog">
        <p>{t('final.dialogIntro')}</p>
        <label className="final-dialog__check">
          <input type="checkbox" checked={showText} onChange={(event) => setShowText(event.target.checked)} data-testid="final-show-text" />
          <span>
            {t('final.showText')}
            <small>{t('final.showTextHint')}</small>
            {personal ? <small data-testid="final-personal">{t('final.personalHint')}</small> : null}
          </span>
        </label>
        {problems ? (
          <div className="final-dialog__problems" role="alert" data-testid="final-problems">
            <p>{t(problems.length === 1 ? 'final.problemsOne' : 'final.problems', { count: String(problems.length) })}</p>
            <ul className="print-check__list">
              {problems.slice(0, LISTED).map((issue) => (
                <li key={issue.id}>{issueText(issue)}</li>
              ))}
            </ul>
            {problems.length > LISTED ? <p>{t('check.print.more', { count: String(problems.length - LISTED) })}</p> : null}
          </div>
        ) : null}
        {error ? (
          <p className="final-dialog__error" role="alert">
            {t(error)}
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
