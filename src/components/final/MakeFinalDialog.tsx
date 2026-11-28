import './final.css'

import { useState } from 'react'
import { useI18n } from '../../i18n'
import type { MessageKey } from '../../i18n'
import { FinalError } from '../../lib/finals/client'
import { Button, Dialog } from '../ui'

export interface MakeFinalDialogProps {
  open: boolean
  onClose: () => void
  /** Makes the document final (saving the latest edits first). */
  onConfirm: (showText: boolean) => Promise<void>
}

const ERROR_KEYS: Record<FinalError['reason'], MessageKey> = {
  demo: 'final.demo',
  empty: 'final.empty',
  'already-final': 'final.already',
  failed: 'final.failed',
}

/** Explains what "final" means (locked, a code and QR on every copy) and whether the text shows on the check page. */
export function MakeFinalDialog({ open, onClose, onConfirm }: MakeFinalDialogProps) {
  const { t } = useI18n()
  const [showText, setShowText] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<MessageKey | null>(null)

  const confirm = async () => {
    setError(null)
    setPending(true)
    try {
      await onConfirm(showText)
    } catch (caught) {
      setError(caught instanceof FinalError ? ERROR_KEYS[caught.reason] : 'final.failed')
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
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" loading={pending} onClick={() => void confirm()} data-testid="final-confirm">
            {t('final.confirm')}
          </Button>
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
          </span>
        </label>
        {error ? (
          <p className="final-dialog__error" role="alert">
            {t(error)}
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
