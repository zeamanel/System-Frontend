import './final.css'

import { useState } from 'react'
import { useI18n } from '../../i18n'
import { formatDate } from '../../lib/datetime'
import { downloadExport, exportDownloadUrl, exportFileName } from '../../lib/export/download'
import type { DocumentFinal } from '../../lib/finals/client'
import { reopenDocument } from '../../lib/finals/client'
import type { DocumentDetailRecord } from '../../lib/repositories'
import { useCreateExportRequest } from '../../hooks/use-documents'
import { EndDateBar } from '../reminders/EndDateBar'
import { EndDateDialog } from '../reminders/EndDateDialog'
import { SharedDocumentView } from '../editor/SharedDocumentView'
import { Badge, Button, useToast } from '../ui'
import { BellIcon, CopyIcon, DownloadIcon, PrinterIcon } from '../icons'

export interface FinalDocumentViewProps {
  document: DocumentDetailRecord & { final: DocumentFinal }
  onBack: () => void
  onCopy: () => void
  copying: boolean
  /** The document was reopened: load it again (it opens in the editor). */
  onReopened: () => void | Promise<unknown>
  /** Opens another document: the copy made to renew this one. */
  onOpenDocument: (documentId: string) => void
}

/**
 * The owner's final document: the pages, read only, with its verification
 * code. Print and downloads come from the server's PDF and Word file, so
 * every copy carries the code and its QR. Reopening unlocks it.
 */
export function FinalDocumentView({ document: doc, onBack, onCopy, copying, onReopened, onOpenDocument }: FinalDocumentViewProps) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const exportRequest = useCreateExportRequest()
  const [reopening, setReopening] = useState(false)
  const [endDateOpen, setEndDateOpen] = useState(false)
  const final = doc.final

  const fileUrl = async (format: 'pdf' | 'docx'): Promise<string> => {
    const url = exportDownloadUrl(await exportRequest.mutateAsync({ documentId: doc.id, format }))
    if (!url) throw new Error('missing link')
    return url
  }

  const download = async (format: 'pdf' | 'docx') => {
    try {
      await downloadExport(await fileUrl(format), exportFileName(doc.title, format))
    } catch {
      toast.push(t('final.printFailed'), { variant: 'error' })
    }
  }

  // The server's PDF, opened for printing: the window opens on the click (a browser blocks one opened later).
  const print = async () => {
    const tab = window.open('', '_blank')
    try {
      const url = `${await fileUrl('pdf')}&disposition=inline`
      if (tab) tab.location.href = url
      else await downloadExport(url, exportFileName(doc.title, 'pdf'))
    } catch {
      tab?.close()
      toast.push(t('final.printFailed'), { variant: 'error' })
    }
  }

  const reopen = async () => {
    if (!window.confirm(t('final.reopenConfirm'))) return
    setReopening(true)
    try {
      await reopenDocument(doc.id)
      toast.push(t('final.reopened'), { variant: 'success' })
      await onReopened()
    } catch {
      toast.push(t('final.reopenFailed'), { variant: 'error' })
      setReopening(false)
    }
  }

  return (
    <SharedDocumentView
      className="shared-view--final"
      document={doc}
      onBack={onBack}
      onCopy={onCopy}
      copying={copying}
      badge={<Badge variant="success">{t('final.badge')}</Badge>}
      actions={
        <>
          <Button variant="secondary" size="sm" icon={<PrinterIcon size={16} />} onClick={() => void print()} disabled={exportRequest.isPending} data-testid="final-print">
            {t('final.print')}
          </Button>
          <Button variant="secondary" size="sm" icon={<DownloadIcon size={16} />} onClick={() => void download('pdf')} disabled={exportRequest.isPending} data-testid="final-pdf">
            {t('final.downloadPdf')}
          </Button>
          <Button variant="secondary" size="sm" icon={<DownloadIcon size={16} />} onClick={() => void download('docx')} disabled={exportRequest.isPending} data-testid="final-docx">
            {t('final.downloadWord')}
          </Button>
          <Button variant="ghost" size="sm" icon={<BellIcon size={16} />} onClick={() => setEndDateOpen(true)} data-testid="final-end-date">
            {t('reminder.title')}
          </Button>
          <Button variant="ghost" size="sm" icon={<CopyIcon size={16} />} onClick={onCopy} loading={copying} data-testid="final-copy">
            {t('final.copy')}
          </Button>
          <Button variant="primary" size="sm" onClick={() => void reopen()} loading={reopening} data-testid="final-reopen">
            {t('final.reopen')}
          </Button>
        </>
      }
      notice={
        <>
        <p className="final-view__notice" data-testid="final-notice">
          <span>
            {t('final.notice', {
              date: final.finalizedAt ? formatDate(new Date(final.finalizedAt), locale) : '',
              code: final.code,
            })}
          </span>
          <a href={final.url} target="_blank" rel="noopener noreferrer">
            {t('final.openVerify')}
          </a>
        </p>
        <EndDateBar document={doc} onChangeDate={() => setEndDateOpen(true)} onOpenDocument={onOpenDocument} />
        {endDateOpen ? <EndDateDialog documentId={doc.id} onClose={() => setEndDateOpen(false)} /> : null}
        </>
      }
    />
  )
}
