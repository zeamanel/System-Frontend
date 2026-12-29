import { useRef, type ReactNode, type RefObject } from 'react'
import { useI18n } from '../../i18n'
import { COMPACT_LAYOUT_QUERY, useMediaQuery } from '../../hooks/use-media-query'
import type { SaveStatus } from './useDocumentEditor'
import { Badge, Button, Popover } from '../ui'
import { OpenLocalFileButton } from '../documents/OpenLocalFileButton'
import { TelegramBridgeButton, type TelegramBridgeTransferPayload } from '../documents/TelegramBridgeButton'
import { EditorTelegramVaultDrawer } from './EditorTelegramVaultDrawer'

export interface ToolbarGaps {
  count: number
  /** "3 to fill". */
  label: string
  title: string
  onNext: () => void
}
import {
  AlertIcon,
  ArrowLeftIcon,
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  FolderIcon,
  HistoryIcon,
  ClauseIcon,
  PageStyleIcon,
  ChatIcon,
  PanelLeftIcon,
  PrinterIcon,
  EditIcon,
  CopyIcon,
  BellIcon,
  ShieldIcon,
  SmartphoneIcon,
  UploadIcon,
  MicIcon,
  UsersIcon,
  CloudOffIcon,
  MoreIcon,
  RedoIcon,
  SlidersIcon,
  UndoIcon,
} from '../icons'

export interface EditorToolbarProps {
  title: string
  onTitleChange: (title: string) => void
  status: SaveStatus
  previewMode: boolean
  languageLabel: string
  onTogglePreview: () => void
  /** Undo / redo the document's own history (absent: no buttons, e.g. read-only views). */
  onUndo?: () => void
  onRedo?: () => void
  canUndo?: boolean
  canRedo?: boolean
  onSave: () => void
  /** Opens the version history (absent: no history button). */
  onShowHistory?: () => void
  /** Opens the style picker (absent: no style button, e.g. read-only views). */
  onChooseStyle?: () => void
  /** Opens the clause library (absent: no menu item). */
  onOpenClauses?: () => void
  /** Makes many documents from a table (absent: no menu item). */
  onMakeCopies?: () => void
  onReloadLatest: () => void
  onOverwrite: () => void
  onPrint: () => void
  /** The finish bar has the main button: Print steps back. */
  quietPrint?: boolean
  /** Keeps a copy of the document as one of the user's templates (absent: no menu item). */
  onSaveAsTemplate?: () => void
  /** Sends the PDF to the user's Telegram (absent: no menu item). */
  onSendToTelegram?: () => void
  /** Saves the PDF to the user's Google Drive (absent: no menu item). */
  onSaveToDrive?: () => void
  /** Makes the document final (absent: no menu item). */
  onMakeFinal?: () => void
  /** When the document ends, to be reminded before it (absent: no menu item). */
  onEndDate?: () => void
  /** The day it ends, when one is saved. */
  endDate?: string
  /** Sends a read-only copy to the other party to comment and approve (absent: no menu item). */
  onSendForReview?: () => void
  /** Dictate at the caret (absent: no button). */
  onDictate?: () => void
  /** Dictation is open (the button shows as pressed). */
  dictating?: boolean
  /** Places still to fill in ("[payment deadline]"): a counter beside Print that goes to the next one. */
  gaps?: ToolbarGaps
  onExportServerPdf: () => void
  onExportServerDocx: () => void
  exportPending: boolean
  exportError: string | null
  leftPanelOpen: boolean
  rightPanelOpen: boolean
  /** The tab the right sidebar shows (or would open on). */
  rightPanelTab: 'assistant' | 'format'
  /** Unread assistant messages and proposals, shown on the Assistant button. */
  assistantUnread: number
  onToggleLeftPanel: () => void
  /** Opens the right sidebar on this tab; closes it when it already shows that tab. */
  onToggleRightTab: (tab: 'assistant' | 'format') => void
  onBack: () => void
  onImportFile?: (content: string, title: string) => void
  onApplyTelegramData?: (data: TelegramBridgeTransferPayload) => void
  onAppendToCanvas?: (text: string) => void
  onAppendToPrompt?: (text: string) => void
  onInsertImage?: (imageDataUrl: string, caption?: string) => void
  documentId?: string
}

const STATUS_LABEL_KEY: Record<SaveStatus, string> = {
  idle: 'editor.statusIdle',
  unsaved: 'editor.unsaved',
  saving: 'editor.saving',
  saved: 'editor.saved',
  error: 'editor.saveFailed',
  conflict: 'editor.conflict',
  offline: 'editor.offlineSaved',
}


/**
 * Top toolbar: back navigation, editable title, truthful save status,
 * preview toggle, export menu and print.
 */
export function EditorToolbar({
  title,
  onTitleChange,
  status,
  previewMode,
  languageLabel,
  onTogglePreview,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onSave,
  onShowHistory,
  onChooseStyle,
  onOpenClauses,
  onMakeCopies,
  onReloadLatest,
  onOverwrite,
  onPrint,
  quietPrint,
  onSaveAsTemplate,
  onSendToTelegram,
  onSaveToDrive,
  onMakeFinal,
  onEndDate,
  endDate,
  onSendForReview,
  onDictate,
  dictating,
  gaps,
  onExportServerPdf,
  onExportServerDocx,
  exportPending,
  exportError,
  leftPanelOpen,
  rightPanelOpen,
  rightPanelTab,
  assistantUnread,
  onToggleLeftPanel,
  onToggleRightTab,
  onBack,
  onImportFile,
  onApplyTelegramData,
  onAppendToCanvas,
  onAppendToPrompt,
  onInsertImage,
  documentId,
}: EditorToolbarProps) {
  const { t } = useI18n()
  const compact = useMediaQuery(COMPACT_LAYOUT_QUERY)
  const toolsRef = useRef<HTMLSpanElement>(null)

  return (
    <header className="editor-toolbar" data-testid="editor-toolbar">
      <div className="editor-toolbar__group editor-toolbar__group--start">
        <Button
          variant="ghost"
          icon={<ArrowLeftIcon size={16} />}
          onClick={onBack}
          aria-label={t('editor.back')}
          title={t('editor.back')}
          className="editor-toolbar__back"
        >
          <span className="editor-toolbar__label">{t('editor.back')}</span>
        </Button>

        <span className="editor-toolbar__divider" aria-hidden="true" />

        {/* On phones and tablets these move to the bottom bar. */}
        <Button
          variant="ghost"
          icon={<PanelLeftIcon size={16} />}
          aria-pressed={leftPanelOpen}
          onClick={onToggleLeftPanel}
          aria-label={t('editor.toggleFieldsPanel')}
          title={t('editor.toggleFieldsPanel')}
          className="editor-toolbar__panel-btn"
          data-testid="editor-open-fields"
        >
          <span className="editor-toolbar__label editor-toolbar__label--named">{t('editor.mobile.fields')}</span>
        </Button>

        {/* The page's heading for screen readers: the title field below is what people see. */}
        <h1 className="sr-only">{title.trim() || t('editor.untitled')}</h1>
        <input
          className="editor-toolbar__title"
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          placeholder={t('editor.untitled')}
          aria-label={t('editor.titleA11y')}
          data-testid="editor-title-input"
        />

        <Badge variant="neutral" className="editor-toolbar__language">
          {languageLabel}
        </Badge>
        <span
          className={['editor-save-status', `editor-save-status--${status}`].join(' ')}
          data-testid="editor-save-status"
          data-status={status}
          role="status"
        >
          {status === 'saving' ? (
            <span className="editor-save-status__dot" aria-hidden="true" />
          ) : status === 'saved' ? (
            <CheckIcon size={12} />
          ) : status === 'error' || status === 'conflict' ? (
            <AlertIcon size={12} />
          ) : status === 'offline' ? (
            <CloudOffIcon size={12} />
          ) : null}
          {/* Phones show the icon alone while all is well (the words stay for screen readers). */}
          {status !== 'idle' ? <span className="editor-save-status__text">{t(STATUS_LABEL_KEY[status] as never)}</span> : null}
        </span>

        {status === 'error' ? (
          <Button variant="ghost" size="sm" onClick={onSave}>
            {t('editor.retrySave')}
          </Button>
        ) : null}
        {status === 'conflict' ? (
          <span className="editor-toolbar__conflict">
            <Button variant="secondary" size="sm" onClick={onReloadLatest}>
              {t('editor.reloadVersion')}
            </Button>
            <Button variant="primary" size="sm" onClick={onOverwrite}>
              {t('editor.overwrite')}
            </Button>
          </span>
        ) : null}
      </div>
      {renderToolbarEnd({
        previewMode,
        onTogglePreview,
        rightPanelOpen,
        rightPanelTab,
        assistantUnread,
        onToggleRightTab,
        onUndo,
        onRedo,
        canUndo,
        canRedo,
        onSave,
        onShowHistory,
        onChooseStyle,
        onOpenClauses,
        onMakeCopies,
        onPrint,
        quietPrint,
        onSaveAsTemplate,
        onSendToTelegram,
        onSaveToDrive,
        onMakeFinal,
        onEndDate,
        endDate,
        onSendForReview,
        onDictate,
        dictating,
        gaps,
        onExportServerPdf,
        onExportServerDocx,
        exportPending,
        exportError,
        status,
        onImportFile,
        onApplyTelegramData,
        onAppendToCanvas,
        onAppendToPrompt,
        onInsertImage,
        documentId,
        compact,
        toolsRef,
        t,
      })}
    </header>
  )
}

type T = ReturnType<typeof useI18n>['t']

function renderToolbarEnd(props: {
  previewMode: boolean
  onTogglePreview: () => void
  rightPanelOpen: boolean
  rightPanelTab: 'assistant' | 'format'
  assistantUnread: number
  onToggleRightTab: (tab: 'assistant' | 'format') => void
  onUndo?: () => void
  onRedo?: () => void
  canUndo: boolean
  canRedo: boolean
  onSave: () => void
  onShowHistory?: () => void
  onChooseStyle?: () => void
  onOpenClauses?: () => void
  onMakeCopies?: () => void
  onPrint: () => void
  /** The finish bar has the main button: Print steps back. */
  quietPrint?: boolean
  onSaveAsTemplate?: () => void
  onSendToTelegram?: () => void
  onSaveToDrive?: () => void
  onMakeFinal?: () => void
  onEndDate?: () => void
  endDate?: string
  onSendForReview?: () => void
  onDictate?: () => void
  dictating?: boolean
  gaps?: ToolbarGaps
  onExportServerPdf: () => void
  onExportServerDocx: () => void
  exportPending: boolean
  exportError: string | null
  status: SaveStatus
  onImportFile?: (content: string, title: string) => void
  onApplyTelegramData?: (data: TelegramBridgeTransferPayload) => void
  onAppendToCanvas?: (text: string) => void
  onAppendToPrompt?: (text: string) => void
  onInsertImage?: (imageDataUrl: string, caption?: string) => void
  documentId?: string
  /** Tablets and phones: one row, with the file, phone, dictation and save actions in the More menu. */
  compact: boolean
  toolsRef: RefObject<HTMLSpanElement>
  t: T
}) {
  const { t, compact, toolsRef } = props
  /** The tools stay in the toolbar (hidden) because they own their dialogs; the menu presses them. */
  const pressTool = (tool: string): void =>
    toolsRef.current?.querySelector<HTMLElement>(`[data-tool="${tool}"] > button`)?.click()
  return (
    <div className="editor-toolbar__group editor-toolbar__group--end" data-testid="editor-toolbar-end">
      {props.onImportFile ? (
        <span className={['editor-toolbar__tools', compact ? 'editor-toolbar__tools--in-menu' : null].filter(Boolean).join(' ')} ref={toolsRef}>
          <span data-tool="open-file">
            <OpenLocalFileButton onImportIntoCurrent={props.onImportFile} compact />
          </span>
          <span data-tool="phone">
            <TelegramBridgeButton
              documentId={props.documentId}
              onImportIntoCurrent={props.onImportFile}
              onApplyTelegramData={props.onApplyTelegramData}
              compact
            />
          </span>
          <span data-tool="telegram-files">
            <EditorTelegramVaultDrawer
              onAppendToCanvas={props.onAppendToCanvas}
              onAppendToPrompt={props.onAppendToPrompt}
              onInsertImage={props.onInsertImage}
            />
          </span>
        </span>
      ) : null}
      {props.onUndo && props.onRedo ? (
        <span className="editor-toolbar__undo" role="group" aria-label={t('editor.undoGroup')}>
          <Button
            variant="ghost"
            icon={<UndoIcon size={16} />}
            onClick={props.onUndo}
            disabled={!props.canUndo}
            aria-label={t('editor.undo')}
            title={`${t('editor.undo')} (Ctrl+Z)`}
            data-testid="editor-undo"
          />
          <Button
            variant="ghost"
            icon={<RedoIcon size={16} />}
            onClick={props.onRedo}
            disabled={!props.canRedo}
            aria-label={t('editor.redo')}
            title={`${t('editor.redo')} (Ctrl+Shift+Z)`}
            data-testid="editor-redo"
          />
        </span>
      ) : null}
      {/* Format and Assistant open the right sidebar on their own tab (phones use the bottom bar). */}
      <span className="editor-toolbar__panels" role="group" aria-label={t('editor.sidePanels')}>
        {(
          [
            { tab: 'format', icon: <SlidersIcon size={16} />, label: t('assistant.tabFormat'), hint: t('editor.openFormat') },
            { tab: 'assistant', icon: <ChatIcon size={16} />, label: t('assistant.tabAssistant'), hint: t('editor.openAssistant') },
          ] as const
        ).map(({ tab, icon, label, hint }) => {
          const active = props.rightPanelOpen && props.rightPanelTab === tab
          const unread = tab === 'assistant' && !active ? props.assistantUnread : 0
          return (
            <Button
              key={tab}
              variant="ghost"
              icon={icon}
              aria-pressed={active}
              onClick={() => props.onToggleRightTab(tab)}
              aria-label={unread > 0 ? `${label} — ${t('assistant.unread', { count: String(unread) })}` : label}
              title={hint}
              className="editor-toolbar__panel-btn"
              data-testid={`editor-open-${tab}`}
            >
              <span className="editor-toolbar__label editor-toolbar__label--named">{label}</span>
              {unread > 0 ? <span className="editor-toolbar__badge" aria-hidden="true">{unread}</span> : null}
            </Button>
          )
        })}
      </span>

      {/* In preview the way back stays in sight; otherwise Preview, Style and History share one menu. */}
      {props.previewMode ? (
        <Button
          variant="secondary"
          icon={<EyeIcon size={16} />}
          aria-pressed
          onClick={props.onTogglePreview}
          data-testid="editor-preview-exit"
        >
          {t('editor.previewOff')}
        </Button>
      ) : null}

      <span className="editor-toolbar__more">
      <Popover
        label={
          <>
            <MoreIcon size={16} />
            <span className="editor-toolbar__label">{t('editor.more')}</span>
          </>
        }
        ariaLabel={t('editor.moreLabel')}
        panelClassName="editor-export-panel"
      >
        {(close) => (
          <div className="editor-export-menu" data-testid="editor-more-menu">
            <button
              type="button"
              className="editor-export-menu__item"
              onClick={() => {
                close()
                props.onTogglePreview()
              }}
              data-testid="editor-preview"
            >
              <EyeIcon size={16} />
              <span>
                <strong>{props.previewMode ? t('editor.previewOff') : t('editor.preview')}</strong>
                <small>{t('editor.previewHint')}</small>
              </span>
            </button>
            {props.onChooseStyle ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={() => {
                  close()
                  props.onChooseStyle?.()
                }}
                data-testid="editor-style"
              >
                <PageStyleIcon size={16} />
                <span>
                  <strong>{t('styles.button')}</strong>
                  <small>{t('editor.styleHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onOpenClauses ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={() => {
                  close()
                  props.onOpenClauses?.()
                }}
                data-testid="editor-clauses"
              >
                <ClauseIcon size={16} />
                <span>
                  <strong>{t('clauses.title')}</strong>
                  <small>{t('clauses.menuHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onMakeCopies ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={() => {
                  close()
                  props.onMakeCopies?.()
                }}
                data-testid="editor-make-copies"
              >
                <CopyIcon size={16} />
                <span>
                  <strong>{t('bulk.title')}</strong>
                  <small>{t('bulk.menuHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onShowHistory ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={() => {
                  close()
                  props.onShowHistory?.()
                }}
                data-testid="editor-history"
              >
                <HistoryIcon size={16} />
                <span>
                  <strong>{t('editor.history')}</strong>
                  <small>{t('editor.historyHint')}</small>
                </span>
              </button>
            ) : null}
            {compact ? (
              <div className="editor-export-menu__more" data-testid="editor-more-tools">
                {(
                  [
                    props.onDictate
                      ? { id: 'dictate', icon: <MicIcon size={16} />, label: t('dictation.button'), run: props.onDictate }
                      : null,
                    ...(props.onImportFile
                      ? [
                          { id: 'open-file', icon: <UploadIcon size={16} />, label: t('documents.openFile'), run: () => pressTool('open-file') },
                          { id: 'phone', icon: <SmartphoneIcon size={16} />, label: t('documents.connectTelegram'), run: () => pressTool('phone') },
                          {
                            id: 'telegram-files',
                            icon: <FolderIcon size={16} />,
                            label: t('editor.telegramVault.buttonLabel'),
                            run: () => pressTool('telegram-files'),
                          },
                        ]
                      : []),
                    { id: 'save', icon: <CheckIcon size={16} />, label: t('common.save'), run: props.onSave },
                  ] as ({ id: string; icon: ReactNode; label: string; run: () => void } | null)[]
                ).map((item) =>
                  item ? (
                    <button
                      key={item.id}
                      type="button"
                      className="editor-export-menu__item"
                      onClick={() => {
                        close()
                        item.run()
                      }}
                      disabled={item.id === 'save' && props.status === 'saving'}
                      data-testid={`editor-more-${item.id}`}
                    >
                      {item.icon}
                      <span>
                        <strong>{item.label}</strong>
                      </span>
                    </button>
                  ) : null,
                )}
              </div>
            ) : null}
          </div>
        )}
      </Popover>
      </span>

      {compact ? null : (
        <Button
          variant="secondary"
          onClick={props.onSave}
          disabled={props.status === 'saving'}
          className="editor-toolbar__save"
        >
          {t('common.save')}
        </Button>
      )}

      <Popover
        label={
          <>
            <DownloadIcon size={15} />
            <span className="editor-toolbar__label">{t('editor.export')}</span>
          </>
        }
        ariaLabel={t('editor.export')}
        panelClassName="editor-export-panel"
      >
        {() => (
          <div className="editor-export-menu" data-testid="editor-export-menu">
            <button type="button" className="editor-export-menu__item" onClick={props.onPrint}>
              <PrinterIcon size={16} />
              <span>
                <strong>{t('editor.exportPrintPdf')}</strong>
                <small>{t('editor.exportPrintPdfHint')}</small>
              </span>
            </button>
            <button
              type="button"
              className="editor-export-menu__item"
              onClick={props.onExportServerPdf}
              disabled={props.exportPending}
            >
              <DownloadIcon size={16} />
              <span>
                <strong>{t('editor.exportPdfServer')}</strong>
                <small>{t('editor.exportPdfServerHint')}</small>
              </span>
            </button>
            <button
              type="button"
              className="editor-export-menu__item"
              onClick={props.onExportServerDocx}
              disabled={props.exportPending}
              data-testid="editor-export-docx"
            >
              <DownloadIcon size={16} />
              <span>
                <strong>{t('editor.exportDocx')}</strong>
                <small>{t('editor.exportDocxHint')}</small>
              </span>
            </button>
            {props.onSaveToDrive ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={props.onSaveToDrive}
                disabled={props.exportPending}
                data-testid="editor-save-drive"
              >
                <UploadIcon size={16} />
                <span>
                  <strong>{t('google.drive.menu')}</strong>
                  <small>{t('google.drive.menuHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onSendToTelegram ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={props.onSendToTelegram}
                disabled={props.exportPending}
                data-testid="editor-send-telegram"
              >
                <SmartphoneIcon size={16} />
                <span>
                  <strong>{t('editor.sendTelegram')}</strong>
                  <small>{t('editor.sendTelegramHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onMakeFinal ? (
              <button type="button" className="editor-export-menu__item" onClick={props.onMakeFinal} data-testid="editor-make-final">
                <ShieldIcon size={16} />
                <span>
                  <strong>{t('final.menu')}</strong>
                  <small>{t('final.menuHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onEndDate ? (
              <button type="button" className="editor-export-menu__item" onClick={props.onEndDate} data-testid="editor-end-date">
                <BellIcon size={16} />
                <span>
                  <strong>{t('reminder.menu')}</strong>
                  <small>{props.endDate ? t('reminder.menuEnds', { date: props.endDate }) : t('reminder.menuHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onSendForReview ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={props.onSendForReview}
                data-testid="editor-send-review"
              >
                <UsersIcon size={16} />
                <span>
                  <strong>{t('reviews.menu')}</strong>
                  <small>{t('reviews.menuHint')}</small>
                </span>
              </button>
            ) : null}
            {props.onSaveAsTemplate ? (
              <button
                type="button"
                className="editor-export-menu__item"
                onClick={props.onSaveAsTemplate}
                data-testid="editor-save-as-template"
              >
                <CopyIcon size={16} />
                <span>
                  <strong>{t('editor.saveAsTemplate')}</strong>
                  <small>{t('editor.saveAsTemplateHint')}</small>
                </span>
              </button>
            ) : null}
            {props.exportPending ? (
              <p className="editor-export-menu__status" data-testid="export-pending">
                {t('editor.exportStarted')}
              </p>
            ) : null}
            {props.exportError ? (
              <p
                className="editor-export-menu__status editor-export-menu__status--error"
                role="alert"
                data-testid="export-error"
              >
                {props.exportError}
              </p>
            ) : null}
          </div>
        )}
      </Popover>

      {props.onDictate && !compact ? (
        <Button
          variant="secondary"
          icon={<MicIcon size={16} />}
          // Keep the caret in the page: the text goes in where it is.
          onMouseDown={(event) => event.preventDefault()}
          onClick={props.onDictate}
          aria-pressed={props.dictating ? true : false}
          className="editor-toolbar__dictate"
          aria-label={t('dictation.button')}
          title={t('dictation.buttonTitle')}
          data-testid="toolbar-dictate"
        >
          <span className="editor-toolbar__label editor-toolbar__label--named">{t('dictation.button')}</span>
        </Button>
      ) : null}

      {props.gaps && props.gaps.count > 0 ? (
        <Button
          variant="secondary"
          icon={<EditIcon size={16} />}
          onClick={props.gaps.onNext}
          className="editor-toolbar__gaps"
          title={props.gaps.title}
          data-testid="toolbar-gaps"
        >
          {props.gaps.label}
        </Button>
      ) : null}

      <Button
        variant={props.quietPrint ? 'secondary' : 'primary'}
        icon={<PrinterIcon size={16} />}
        onClick={props.onPrint}
        className="editor-toolbar__print"
        title={`${t('common.print')} (Ctrl+P)`}
        aria-keyshortcuts="Control+P Meta+P"
      >
        {t('common.print')}
      </Button>
    </div>
  )
}

