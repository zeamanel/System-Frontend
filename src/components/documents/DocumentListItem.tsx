import './DocumentListItem.css'

import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import type { MessageKey } from '../../i18n'
import { useI18n } from '../../i18n'
import { useGenerationJob } from '../../hooks/use-generation'
import { formatRelativeTime } from '../../lib/datetime'
import { runningGeneration, subscribeToGenerations } from '../../lib/generation/running'
import { daysLeft, ENDING_SOON_DAYS } from '../../lib/reminders/dates'
import type { DocumentRecord } from '../../lib/repositories'
import { CopyIcon, DocumentIcon, TrashIcon, UsersIcon } from '../icons'
import { useEndsLabel } from '../reminders/use-ends-label'
import { Badge } from '../ui'
import type { BadgeVariant } from '../ui'

const STATUS_BADGE: Record<
  DocumentRecord['status'],
  { variant: BadgeVariant; labelKey: MessageKey }
> = {
  draft: { variant: 'neutral', labelKey: 'documents.status.draft' },
  generating: { variant: 'info', labelKey: 'documents.status.generating' },
  ready: { variant: 'success', labelKey: 'documents.status.ready' },
  error: { variant: 'error', labelKey: 'documents.status.error' },
}

function StatusBadge({ status }: { status: DocumentRecord['status'] }) {
  const { t } = useI18n()
  return <Badge variant={STATUS_BADGE[status].variant}>{t(STATUS_BADGE[status].labelKey)}</Badge>
}

/** The AI was asked to write this document: "Generating" until it has finished. */
function GenerationBadge({ requestId, status }: { requestId: string; status: DocumentRecord['status'] }) {
  const job = useGenerationJob(requestId).data?.status
  return <StatusBadge status={job === 'pending' || job === 'processing' ? 'generating' : status} />
}

export interface DocumentListItemProps {
  document: DocumentRecord
  /** The day it ends, when its owner saved one: shown when it is near. */
  endsOn?: string
  onDuplicate?: (id: string) => void
  onDelete?: (id: string) => void
  /** Share with the organization / make private (own documents only). */
  onToggleShare?: (document: DocumentRecord) => void
  /** A template: start a new document from it. */
  onUse?: (id: string) => void
}

/** Clickable document row: navigates to the document (editor route). */
export function DocumentListItem({ document, endsOn, onDuplicate, onDelete, onToggleShare, onUse }: DocumentListItemProps) {
  const { t, locale } = useI18n()
  const generation = useSyncExternalStore(subscribeToGenerations, () => runningGeneration(document.id))
  const endsLabel = useEndsLabel()
  // A colleague's shared document: open and copy only.
  const viewOnly = document.access === 'view'
  const canDelete = onDelete && !viewOnly
  const canShare = onToggleShare && !viewOnly

  return (
    <div className="document-item-wrap">
      <Link
        to={`/documents/${encodeURIComponent(document.id)}`}
        className="document-item"
      >
        <span className="document-item__icon">
          <DocumentIcon size={17} />
        </span>
        <span className="document-item__content">
          <span className="document-item__title">{document.title}</span>
          <span className="document-item__meta">
            {viewOnly ? `${t('documents.sharedBy', { name: document.ownerName || t('documents.colleague') })} · ` : null}
            {document.templateTitle ? `${document.templateTitle} · ` : null}
            <time dateTime={document.updatedAt}>
              {formatRelativeTime(document.updatedAt, locale)}
            </time>
          </span>
        </span>
        {endsOn && daysLeft(endsOn) <= ENDING_SOON_DAYS ? <Badge variant={daysLeft(endsOn) < 0 ? 'error' : 'warning'}>{endsLabel(endsOn)}</Badge> : null}
        {document.kind === 'design' ? <Badge variant="neutral">{t('designs.badge')}</Badge> : null}
        {document.isTemplate ? <Badge variant="neutral">{t('documents.templateBadge')}</Badge> : null}
        {document.shared && !viewOnly ? <Badge variant="info">{t('documents.sharedBadge')}</Badge> : null}
        {viewOnly ? <Badge variant="neutral">{t('documents.viewOnlyBadge')}</Badge> : null}
        {document.isTemplate ? null : generation ? (
          <GenerationBadge requestId={generation} status={document.status} />
        ) : (
          <StatusBadge status={document.status} />
        )}
      </Link>
      {(onDuplicate || canDelete || canShare || onUse) && (
        <div className="document-item__actions">
          {onUse && (
            <button
              type="button"
              className="document-item__use-btn"
              data-testid={`use-template-${document.id}`}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onUse(document.id)
              }}
              title={t('documents.actions.useTemplateTitle')}
            >
              {t('documents.actions.useTemplate')}
            </button>
          )}
          {canShare && (
            <button
              type="button"
              className={`document-item__action-btn${document.shared ? ' document-item__action-btn--on' : ''}`}
              data-testid={`share-doc-${document.id}`}
              aria-pressed={document.shared === true}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onToggleShare(document)
              }}
              title={t(document.shared ? 'documents.actions.unshare' : 'documents.actions.share')}
              aria-label={t(document.shared ? 'documents.actions.unshare' : 'documents.actions.share')}
            >
              <UsersIcon size={16} />
            </button>
          )}
          {onDuplicate && (
            <button
              type="button"
              className="document-item__action-btn"
              data-testid={`duplicate-doc-${document.id}`}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onDuplicate(document.id)
              }}
              title={t(viewOnly ? 'documents.actions.copyShared' : 'documents.actions.duplicate')}
              aria-label={t(viewOnly ? 'documents.actions.copyShared' : 'documents.actions.duplicate')}
            >
              <CopyIcon size={16} />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              className="document-item__action-btn document-item__action-btn--danger"
              data-testid={`delete-doc-${document.id}`}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                onDelete(document.id)
              }}
              title={t('documents.actions.delete')}
              aria-label={t('documents.actions.delete')}
            >
              <TrashIcon size={16} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
