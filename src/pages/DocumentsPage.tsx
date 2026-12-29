import './pages.css'

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../i18n'
import { useDebouncedValue } from '../hooks/use-debounced-value'
import {
  useDeleteDocument,
  useDocumentsList,
  useDuplicateDocument,
  useMyTemplates,
  useOlderDocuments,
  useRestoreDocument,
  useSetDocumentSharing,
  useSharedDocuments,
} from '../hooks/use-documents'
import { useEndDates } from '../hooks/use-reminders'
import { useOrganization } from '../hooks/use-organization'
import type { DocumentRecord } from '../lib/repositories'
import { matchesSearch } from '../lib/search/text'
import { DocumentListItem } from '../components/documents/DocumentListItem'
import { OpenLocalFileButton } from '../components/documents/OpenLocalFileButton'
import { TelegramBridgeButton } from '../components/documents/TelegramBridgeButton'
import { CopyIcon, DocumentIcon, UsersIcon } from '../components/icons'
import {
  Button,
  EmptyState,
  PageHeader,
  PanelError,
  PanelLoading,
  SearchInput,
  useToast,
} from '../components/ui'

type Tab = 'mine' | 'templates' | 'shared'

export default function DocumentsPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)

  const toast = useToast()
  // Sharing needs an organization: without one there is nothing to share with.
  const hasOrganization = Boolean(useOrganization().data)
  const [tab, setTab] = useState<Tab>('mine')
  const showShared = hasOrganization && tab === 'shared'
  const showTemplates = tab === 'templates'

  const mine = useDocumentsList(debouncedSearch.trim() || undefined)
  const shared = useSharedDocuments(debouncedSearch.trim() || undefined, showShared)
  const templates = useMyTemplates(showTemplates)
  const documents = showTemplates ? templates : showShared ? shared : mine
  const duplicateMutation = useDuplicateDocument()
  const endDates = useEndDates()
  const deleteMutation = useDeleteDocument()
  const restoreMutation = useRestoreDocument()
  const sharingMutation = useSetDocumentSharing()
  const older = useOlderDocuments(showShared ? 'shared' : 'mine', debouncedSearch.trim() || undefined, showTemplates ? undefined : documents.data)
  // Templates are few: the search filters them here.
  const items = showTemplates
    ? (templates.data ?? []).filter((document) => matchesSearch(debouncedSearch, document.title))
    : [...(documents.data ?? []), ...older.items]
  const tabs: Tab[] = hasOrganization ? ['mine', 'templates', 'shared'] : ['mine', 'templates']

  const handleToggleShare = async (document: DocumentRecord) => {
    try {
      const updated = await sharingMutation.mutateAsync({ id: document.id, shared: !document.shared })
      toast.push(t(updated.shared ? 'documents.sharedToast' : 'documents.unsharedToast'), { variant: 'success' })
    } catch {
      toast.push(t('documents.shareFailed'), { variant: 'error' })
    }
  }

  const handleDuplicate = async (id: string) => {
    try {
      const copy = await duplicateMutation.mutateAsync(id)
      if (copy?.id) {
        navigate(`/documents/${encodeURIComponent(copy.id)}`)
      }
    } catch {
      // Ignored
    }
  }

  const handleRestore = async (id: string, title: string) => {
    try {
      await restoreMutation.mutateAsync(id)
      toast.push(t('documents.restored', { title }), { variant: 'success' })
    } catch {
      toast.push(t('documents.restoreFailed'), { variant: 'error', action: { label: t('editor.undo'), onClick: () => void handleRestore(id, title) } })
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('documents.confirmDelete'))) return
    const title = items.find((document) => document.id === id)?.title ?? ''
    try {
      await deleteMutation.mutateAsync(id)
      toast.push(t('documents.deleted', { title }), { action: { label: t('editor.undo'), onClick: () => void handleRestore(id, title) } })
    } catch {
      toast.push(t('documents.deleteFailed'), { variant: 'error' })
    }
  }

  return (
    <div className="page">
      <PageHeader
        title={t('documents.title')}
        actions={
          <>
            <OpenLocalFileButton />
            <TelegramBridgeButton />
          </>
        }
      />

      <div className="toolbar">
        <div className="toolbar__search">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={t('documents.searchPlaceholder')}
            ariaLabel={t('common.search')}
            clearLabel={t('search.clear')}
            loading={documents.isFetching}
          />
        </div>
      </div>

      {tabs.length > 1 ? (
        <div className="category-pills" role="tablist" aria-label={t('documents.tabsLabel')}>
          {tabs.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              className={['category-pill', tab === value ? 'category-pill--active' : null].filter(Boolean).join(' ')}
              onClick={() => setTab(value)}
              data-testid={`documents-tab-${value}`}
            >
              {t(value === 'mine' ? 'documents.tabs.mine' : value === 'templates' ? 'documents.tabs.templates' : 'documents.tabs.shared')}
            </button>
          ))}
        </div>
      ) : null}

      {documents.isPending ? (
        <PanelLoading />
      ) : documents.isError ? (
        <PanelError onRetry={() => void documents.refetch()} />
      ) : items.length === 0 ? (
        search.trim() ? (
          <EmptyState
            title={t('search.empty.title', { query: debouncedSearch.trim() })}
            description={t('search.empty.body')}
            action={
              <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
                {t('search.clear')}
              </Button>
            }
          />
        ) : showTemplates ? (
          <EmptyState
            icon={<CopyIcon size={22} />}
            title={t('documents.templatesEmptyTitle')}
            description={t('documents.templatesEmptyBody')}
          />
        ) : showShared ? (
          <EmptyState
            icon={<UsersIcon size={22} />}
            title={t('documents.sharedEmptyTitle')}
            description={t('documents.sharedEmptyBody')}
          />
        ) : (
          <EmptyState
            icon={<DocumentIcon size={22} />}
            title={t('empty.documents.title')}
            description={t('empty.documents.body')}
            action={
              <Button variant="primary" onClick={() => navigate('/')}>
                {t('empty.documents.action')}
              </Button>
            }
          />
        )
      ) : (
        <>
          <ul className="document-list document-list--panel">
            {items.map((document) => (
              <li key={document.id}>
                <DocumentListItem
                  document={document}
                  endsOn={endDates.get(document.id)}
                  // A template is used, not copied: "Use" starts a new document from it.
                  onDuplicate={showTemplates ? undefined : handleDuplicate}
                  onUse={showTemplates ? handleDuplicate : undefined}
                  onDelete={handleDelete}
                  onToggleShare={hasOrganization ? handleToggleShare : undefined}
                />
              </li>
            ))}
          </ul>
          {older.hasMore ? (
            <div className="document-list__more">
              {older.failed ? <p role="alert">{t('documents.olderFailed')}</p> : null}
              <Button variant="secondary" loading={older.loading} onClick={older.showMore} data-testid="documents-older">
                {t('documents.showOlder')}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
