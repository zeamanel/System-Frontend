import { lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ErrorBoundary } from '../errors/ErrorBoundary'
import { useI18n, tForLocale } from '../../i18n'
import type { MessageKey, MessageVars } from '../../i18n'
import { useCreateExportRequest, useDuplicateDocument, useSaveAsTemplate } from '../../hooks/use-documents'
import { useCreateGenerationRequest, useGenerationJob } from '../../hooks/use-generation'
import { generateKey } from '../../lib/api/idempotency'
import type { TelegramBridgeTransferPayload } from '../documents/TelegramBridgeButton'
import type { TelegramImageKind } from '../../lib/api/endpoints/telegram-bridge'
import type { DocumentDetailRecord, TemplateDetail } from '../../lib/repositories'
import { ExportUnavailableError } from '../../lib/repositories'
import type { ExportFormat } from '../../types/api'
import {
  addSignatureParty,
  addTableColumn,
  addTableRow,
  applyDocumentPreset,
  clampIndent,
  createImage,
  deserializeModel,
  createPageBreak,
  createParagraph,
  createSignature,
  createTable,
  documentOutline,
  insertBlocksAfter,
  mergeWithPrevious,
  moveBlock,
  removeBlock,
  removeSignatureParty,
  setPartyMark,
  setPhotoBox,
  togglePhotoBox,
  removeTableColumn,
  removeTableRow,
  setAlignment,
  setBilingualMode,
  setDocumentFont,
  removeEmptySideBoxes,
  setDocumentFontSize,
  setIndent,
  setMargins,
  setPageOrientation,
  setSpacing,
  setSideColumnPct,
  setSideImage,
  setSideMode,
  setTableHeaderRow,
  showSideBox,
  splitTextBlock,
  toggleList,
  updateBlock,
  updateImage,
  updateListItem,
  updatePageSetup,
  updateSecondaryText,
  updateSignatureParty,
  updateTableCell,
  withBlocks,
} from '../../lib/editor/model'
import { execInlineCommand, type InlineCommand } from '../../lib/editor/commands'
import { printableImageDataUrl } from '../../lib/editor/image'
import { pictureProblem } from '../../lib/editor/pictures'
import { cropToPhotoBox } from '../../lib/media/photo'
import { suggestsPhotoBox } from '../../lib/editor/photo-box'
import { escapePlainText, inlineHtmlToText } from '../../lib/editor/sanitize'
import { insertPlainText } from '../../lib/editor/commands'
import { probeEthiopicSupport } from '../../lib/editor/fonts'
import { triggerPrint } from '../../lib/editor/a4'
import { downloadExport, ExportDownloadError, exportDownloadUrl, exportFileName } from '../../lib/export/download'
import { forgetGeneration, rememberGeneration, runningGeneration } from '../../lib/generation/running'
import { saveReusableAnswers } from '../../lib/saved-answers/party-memory'
import { newId } from '../../lib/editor/ids'
import type { Block, DocumentModel, ImageBlock, ParagraphSpacing, TextAlign } from '../../lib/editor/types'
import { LANGUAGES } from '../../lib/languages'
import { Button, Dialog, Input, useToast } from '../ui'
import { ApiError } from '../../lib/api'
import { A4PagesCanvas } from './A4PagesCanvas'
import { VersionHistoryDialog } from './VersionHistoryDialog'
import { StylePickerDialog } from './StylePickerDialog'
import { InsertImageDialog } from './InsertImageDialog'
import { useGoogleConnection } from '../../hooks/use-google'
import { GoogleError, saveToDrive } from '../../lib/google/client'
import { googleErrorKey } from '../google/messages'
import { EndDateBar } from '../reminders/EndDateBar'
import { EndDateDialog } from '../reminders/EndDateDialog'
import { useDocumentReminder } from '../../hooks/use-reminders'
import { useFormatDate } from '../../hooks/use-format-date'
import { toLocalDate } from '../../lib/reminders/dates'
import { MakeFinalDialog } from '../final/MakeFinalDialog'
import { FinalError, finalizeDocument } from '../../lib/finals/client'
import { isPersonalDocument } from '../../lib/finals/privacy'
import { dialogOpen, isShortcut, shortcutLetter } from '../../lib/keyboard'
import { bookPictureDataUrl } from '../../lib/media/ai-picture'
import { EditorTelegramVaultDrawer } from './EditorTelegramVaultDrawer'
import type { SavedImageKind } from '../../lib/saved-images/types'
import { applyDocumentStyle, documentStyleId, suggestedStyles } from '../../lib/editor/styles'
import {
  brandingOffers,
  customerLetterheadApplied,
  lookLocked,
  lookMode,
  missingLetterhead,
  templateStyle,
  toggleBranding,
  toggleCustomerLetterhead,
  type BrandingKind,
} from '../../lib/editor/default-look'
import { useDocumentRecords } from '../../hooks/use-data'
import { RequestDialog } from '../data/RequestDialog'
import { PreferencesContext } from '../../preferences/context'
import type { DocumentStyleId } from '../../lib/editor/types'
import { useOrganization } from '../../hooks/use-organization'
import { useFeatures } from '../../hooks/use-features'
import { designLinkFor } from '../../designs/links'
import { DESIGN_CATALOG } from '../../designs/catalog'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../lib/query-keys'
import { BilingualFillPanel } from './BilingualFillPanel'
import { EditorToolbar } from './EditorToolbar'
import { FormatPanel, type FormatPanelCallbacks } from './FormatPanel'
import { GuidedFieldsPanel, SectionsOutline, type GuidedFieldsHandle } from './GuidedFieldsPanel'
import { FinishBar } from './FinishBar'
import { FinishDialog } from './FinishDialog'
import { finishStep, missingAnswers } from '../../lib/editor/finish-path'
import { flushSync } from 'react-dom'
import type { BlockLabels } from './blocks/BlockView'
import { findEditable, focusEditable, type EditableRef } from './caret'
import type { EditorApi } from './editor-api'
import { useDocumentEditor, type FieldSyncEvent } from './useDocumentEditor'
import { AssistantPanel } from './AssistantPanel'
import { useAssistant } from './useAssistant'
import { useIssueText } from './check-issue-text'
import { isPrintProblem, type DocumentCheckIssue, type DocumentCheckResult } from '../../lib/document-check/check'
import { consumePendingNotes } from '../../lib/assistant/pending-notes'
import { blockPlainText, pageIndexOf } from '../../lib/assistant/context'
import { buildStreamPreview, keepUnchanged, parseStreamBlocks } from '../../lib/editor/stream-preview'
import type { AssistantScope } from '../../lib/assistant/types'
import type { PageSlice } from '../../lib/editor/paginate'
import { COMPACT_LAYOUT_QUERY, useMediaQuery } from '../../hooks/use-media-query'
import { ChatIcon, DocumentIcon, PanelLeftIcon, SlidersIcon, XIcon } from '../icons'
import './editor.css'
import './editor-responsive.css'
import { TIP_KEYS } from '../../lib/tips'
import { countGap, countGaps, fillGap } from '../../lib/editor/gaps'
import { useGaps } from './useGaps'
import { GapFillBox } from './GapFillBox'
import { DictationPanel } from './DictationPanel'
import { SendForReviewDialog } from '../reviews/SendForReviewDialog'
import { ClauseLibraryDialog } from './ClauseLibraryDialog'
import { BulkCopiesDialog } from './BulkCopiesDialog'
import { clauseParagraphs } from '../../lib/clauses/client'
import type { Clause } from '../../lib/clauses/types'
import { useDictation } from './useDictation'
import { getSmartSuggestion } from '../../lib/ethiopian/smart-field'
import { useUsage } from '../../hooks/use-usage'

/** Loaded only when "Send to my Telegram" is used. */
const TelegramQrCode = lazy(() => import('../telegram/QrCode').then((module) => ({ default: module.QrCode })))

/** Printing goes ahead without the check if it takes longer than this. */
const PRINT_CHECK_TIMEOUT_MS = 4000
/** Problems listed in the print dialog; the rest are counted. */
const PRINT_CHECK_LISTED = 5

/** A picture is made smaller before it goes in, so a phone's photos are welcome as they are. */
const MAX_IMAGE_BYTES = 15 * 1024 * 1024
/** How a saved image goes onto the page: a logo centred, a stamp or signature at the start like on paper. */
const SAVED_IMAGE_LOOK: Record<SavedImageKind, Pick<ImageBlock, 'widthPct' | 'align'>> = {
  logo: { widthPct: 30, align: 'center' },
  stamp: { widthPct: 25, align: 'left' },
  signature: { widthPct: 30, align: 'left' },
  image: { widthPct: 50, align: 'center' },
}
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
const SIDE_IMAGE_TYPES = ['image/png', 'image/jpeg']

export interface EditorWorkspaceProps {
  document: DocumentDetailRecord
  template: TemplateDetail | null | undefined
  onBack: () => void
  refresh: () => Promise<DocumentDetailRecord | null>
  /**
   * Opens a fresh document from the same template for the next customer
   * (the route owns navigation). The open document is never modified.
   */
  onNewCustomer?: (input: NewCustomerDocumentInput) => Promise<void>
  /** Opens another document (the route owns navigation): a document just started from this template. */
  onOpenDocument?: (documentId: string) => void
}

export interface NewCustomerDocumentInput {
  templateId: string
  title: string
  documentTypeId?: string
  defaultStyle?: DocumentStyleId
  language: string
}

/**
 * The A4 document workspace: toolbar + guided fields (left) + paginated A4
 * canvas (centre) + formatting controls (right). Owns selection/focus state
 * and wires every block interaction to pure model operations.
 */

/** The one-time "click a paragraph / Ask AI" tip (per browser; sign-out keeps it). */
const BLOCK_TIP_KEY = TIP_KEYS.blockActions

function readFlag(key: string): boolean {
  try {
    return globalThis.localStorage?.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeFlag(key: string): void {
  try {
    globalThis.localStorage?.setItem(key, '1')
  } catch {
    // Storage unavailable: the tip may show again next time.
  }
}

export function EditorWorkspace({
  document: doc,
  template,
  onBack,
  refresh,
  onNewCustomer,
  onOpenDocument,
}: EditorWorkspaceProps) {
  const { t, locale } = useI18n()
  const toast = useToast()

  // Field-sync reports go to the assistant thread (created below).
  const fieldSyncHandlerRef = useRef<((event: FieldSyncEvent) => void) | null>(null)
  // One "please wait" notice per few seconds, however many edits are refused.
  const lockedNoticeAtRef = useRef(0)
  const editor = useDocumentEditor({
    document: doc,
    refresh,
    onFieldSynced: (event) => fieldSyncHandlerRef.current?.(event),
    onLockedEdit: () => {
      const now = Date.now()
      if (now - lockedNoticeAtRef.current < 4000) return
      lockedNoticeAtRef.current = now
      toast.push(t('editor.lockedWhileGenerating'))
    },
  })
  const { model, updateModel } = editor

  // Document-scoped translator: labels rendered inside the A4 paper
  // (signature captions, page numbers) follow the document's language,
  // not the workspace UI locale.
  const tDoc = useMemo(
    () => (key: MessageKey, vars?: MessageVars) => tForLocale(editor.language, key, vars),
    [editor.language],
  )

  const [activeRef, setActiveRefState] = useState<EditableRef | null>(null)
  const focusRef = useRef<EditableRef | null>(null)
  const pendingFocusRef = useRef<{ ref: EditableRef; position: 'start' | 'end' } | null>(null)
  const [previewMode, setPreviewMode] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [styleOpen, setStyleOpen] = useState(false)
  const [imageDialogOpen, setImageDialogOpen] = useState(false)
  /** "Add an image" for one party's signature line (a signature on it, a stamp over it), not for the text. */
  const [imageTarget, setImageTarget] = useState<{ blockId: string; partyId: string; partyLabel: string } | null>(null)
  const [telegramImagesOpen, setTelegramImagesOpen] = useState(false)
  const organization = useOrganization()
  const organizationProfile = organization.data ?? null
  /** The organization sets the look: this member keeps the style, font and text size. */
  const lookIsLocked = lookLocked(organizationProfile)
  const preferences = useContext(PreferencesContext)?.preferences
  const lookContext = useMemo(
    () => ({
      organization: organizationProfile,
      personal: { occupation: preferences?.occupation, documentLook: preferences?.documentLook },
    }),
    [organizationProfile, preferences?.documentLook, preferences?.occupation],
  )
  const features = useFeatures()
  const designLink = features.designs ? designLinkFor(template?.documentTypeId) : null
  const linkedDesign = designLink ? DESIGN_CATALOG.find((entry) => entry.id === designLink.designId) : undefined
  const queryClient = useQueryClient()
  const [imageError, setImageError] = useState<string | null>(null)
  // Format stays the default tab; the panel switches to the assistant when
  // it has something to say after a generation.
  const [rightTab, setRightTab] = useState<'assistant' | 'format'>('format')
  // Tablets and phones: panels are sheets over the page, one at a time.
  const compact = useMediaQuery(COMPACT_LAYOUT_QUERY)
  const [leftOpen, setLeftOpen] = useState(() => {
    if (typeof window === 'undefined') return true
    if (window.innerWidth <= 960) {
      // Start on the fields only while the document is still empty.
      return !editor.model.blocks.some(
        (block) => (block.type === 'paragraph' || block.type === 'heading') && block.html.trim() !== '',
      )
    }
    return Boolean(template || doc.templateId) || window.innerWidth >= 1180
  })
  const [rightOpen, setRightOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 1540,
  )
  const toggleLeft = useCallback((): void => {
    setLeftOpen((current) => {
      if (!current && compact) setRightOpen(false)
      return !current
    })
  }, [compact])
  const closePanels = useCallback((): void => {
    setLeftOpen(false)
    setRightOpen(false)
  }, [])
  const showRightTab = useCallback(
    (tab: 'assistant' | 'format'): void => {
      setRightTab(tab)
      setRightOpen(true)
      if (compact) setLeftOpen(false)
    },
    [compact],
  )
  // The Format and Assistant buttons: open the sidebar on that tab, or close it when it already shows it.
  const toggleRightTab = useCallback(
    (tab: 'assistant' | 'format'): void => {
      if (rightOpen && rightTab === tab) setRightOpen(false)
      else showRightTab(tab)
    },
    [rightOpen, rightTab, showRightTab],
  )
  // Escape closes a sheet on small screens.
  useEffect(() => {
    if (!compact || !(leftOpen || rightOpen)) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closePanels()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [closePanels, compact, leftOpen, rightOpen])
  const [ethiopicSupport] = useState(() => probeEthiopicSupport())

  const hasContent = useMemo(
    () =>
      model.blocks.some(
        (block) =>
          (block.type === 'paragraph' || block.type === 'heading') && block.html.trim() !== '',
      ),
    [model.blocks],
  )

  // Auto-focus on initial mount: when opening a blank template document, focus
  // the first field in GuidedFieldsPanel (if questions exist) or the blank canvas.
  useEffect(() => {
    if (hasContent) return
    const timer = setTimeout(() => {
      if (template?.questions?.length) {
        const firstField = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(
          `#field-${template.questions[0].id}`,
        )
        if (firstField) {
          firstField.focus()
          return
        }
      }
      const instructionsField = document.querySelector<HTMLTextAreaElement>(
        '#field-additional_instructions',
      )
      if (instructionsField && (!template || template.questions.length === 0)) {
        instructionsField.focus()
        return
      }
      if (model.blocks[0]) {
        const firstEditable = findEditable(document, { blockId: model.blocks[0].id })
        if (firstEditable) focusEditable(firstEditable, 'start')
      }
    }, 50)
    return () => clearTimeout(timer)
    // Run once on mount for blank initial state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- generation (initial + in-place regeneration) ----
  const createJob = useCreateGenerationRequest()
  // Left while the AI was writing: pick the job up again (this component is new for each document).
  const [resumedRequestId] = useState(() => runningGeneration(doc.id))
  const [genRequestId, setGenRequestId] = useState<string | null>(resumedRequestId)
  // One idempotency key per confirmed regeneration action; minted fresh for
  // the next action once this one is submitted.
  const regenKeyRef = useRef<string | null>(null)
  const job = useGenerationJob(genRequestId)
  const jobData = job.data ?? null
  const generationPending =
    createJob.isPending ||
    // Asking how a resumed job is doing: locked until known (not while offline).
    (genRequestId !== null && job.isLoading) ||
    (jobData !== null && jobData.status !== 'completed' && jobData.status !== 'failed')
  // While the AI writes, the page shows the paragraphs finished so far (then, when
  // regenerating, the old text they replace, dimmed). The preview stays up until the
  // finished document is adopted, so the old text never flashes back in between.
  const [streamAdopted, setStreamAdopted] = useState(resumedRequestId === null)
  const lastStreamRef = useRef<string | undefined>(undefined)
  const streamingNow = jobData !== null && (jobData.status === 'pending' || jobData.status === 'processing')
  if (streamingNow && jobData.partialContent) lastStreamRef.current = jobData.partialContent
  /** A resumed job was seen writing here (rather than finished while the user was away). */
  const seenWritingRef = useRef(false)
  if (streamingNow) seenWritingRef.current = true
  const streamSource = streamingNow
    ? jobData.partialContent
    : jobData?.status === 'completed' && !streamAdopted
      ? (jobData.content ?? lastStreamRef.current)
      : undefined
  const streamBlocksRef = useRef<Block[]>([])
  const streamPreview = useMemo(() => {
    const blocks = keepUnchanged(streamBlocksRef.current, parseStreamBlocks(streamSource, model.language))
    streamBlocksRef.current = blocks
    return blocks.length > 0 ? buildStreamPreview(model, blocks) : null
  }, [model, streamSource])

  // The text is about to be replaced: lock it so nothing typed meanwhile is lost.
  const { setBlocksLocked } = editor
  // Also while the streamed preview waits for the finished document to be adopted.
  const pageLocked = generationPending || streamPreview !== null
  useLayoutEffect(() => {
    setBlocksLocked(pageLocked)
  }, [pageLocked, setBlocksLocked])

  // ---- export ----
  const exportMutation = useCreateExportRequest()

  // ---- My templates ----
  const saveTemplateMutation = useSaveAsTemplate()
  const duplicateMutation = useDuplicateDocument()
  const [templateName, setTemplateName] = useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const saveAsTemplate = async (): Promise<void> => {
    const title = templateName?.trim()
    if (!title) return
    try {
      // The template is a copy of what is saved: save the latest edits first.
      if (!(await editor.saveAll())) throw new Error('unsaved')
      await saveTemplateMutation.mutateAsync({ id: doc.id, title })
      setTemplateName(null)
      toast.push(t('editor.saveTemplate.saved'), { variant: 'success' })
    } catch {
      toast.push(t('editor.saveTemplate.failed'), { variant: 'error' })
    }
  }
  /** On a template: a new document from it (a copy), opened in its place. */
  const startFromTemplate = async (): Promise<void> => {
    try {
      if (!(await editor.saveAll())) throw new Error('unsaved')
      const started = await duplicateMutation.mutateAsync(doc.id)
      onOpenDocument?.(started.id)
    } catch {
      toast.push(t('editor.saveTemplate.failed'), { variant: 'error' })
    }
  }
  const [exportError, setExportError] = useState<string | null>(null)

  const activeBlock = useMemo<Block | null>(
    () => model.blocks.find((block) => block.id === activeRef?.blockId) ?? null,
    [model.blocks, activeRef],
  )

  const outline = useMemo(() => documentOutline(model), [model])

  // ---- assistant ----
  const assistantQuestions = useMemo(
    () => (template?.questions ?? []).map((q) => ({ id: q.id, label: q.label, required: q.required })),
    [template?.questions],
  )
  const questionLabels = useMemo(
    () => Object.fromEntries(assistantQuestions.map((q) => [q.id, q.label])),
    [assistantQuestions],
  )
  // What the assistant works on. It follows the selection ("this block") until the user picks
  // the whole document or the page, which then sticks until they pick the selection again.
  const [pages, setPages] = useState<PageSlice[][]>([])
  const [pinnedScope, setPinnedScope] = useState<'document' | 'page' | null>(null)
  const cursorPage = useMemo(
    () => (activeRef ? pageIndexOf(pages, model, activeRef) : -1),
    [activeRef, model, pages],
  )
  const assistantScope: AssistantScope =
    pinnedScope === 'page' ? (cursorPage >= 0 ? 'page' : 'document') : (pinnedScope ?? (activeBlock ? 'block' : 'document'))
  const handleScopeChange = useCallback((scope: AssistantScope): void => {
    setPinnedScope(scope === 'block' ? null : scope)
  }, [])
  const getCursorPage = useCallback(() => (cursorPage >= 0 ? (pages[cursorPage] ?? null) : null), [cursorPage, pages])

  const assistant = useAssistant({
    documentId: doc.id,
    editor,
    questions: assistantQuestions,
    selectedBlockId: activeRef?.blockId ?? null,
    scope: assistantScope,
    getPage: getCursorPage,
    onNotice: (text) => toast.push(text),
    documentLanguage: editor.language,
    labels: {
      blockGone: t('assistant.blockGone'),
      keptEditedBlocks: (count) => t(count === 1 ? 'assistant.keptEditedOne' : 'assistant.keptEdited', { count: String(count) }),
      requestFailed: t('assistant.requestFailed'),
      answerMessage: (question, answer) => t('assistant.answerMessage', { question, answer }),
      side: {
        nothing: t('assistant.side.nothing'),
        reply: (count, language) =>
          t(count === 1 ? 'assistant.side.replyOne' : 'assistant.side.reply', {
            count: String(count),
            language: t(`assistant.side.lang.${language}`),
          }),
        replyMissing: (count) => t('assistant.side.replyMissing', { count: String(count) }),
        unavailable: (reason) =>
          t(
            reason === 'demo'
              ? 'assistant.side.unavailable.demo'
              : reason === 'quota'
                ? 'assistant.side.unavailable.quota'
                : reason === 'rate-limit'
                  ? 'assistant.side.unavailable.rateLimit'
                  : 'assistant.side.unavailable.failed',
          ),
        checkNothing: t('assistant.side.checkNothing'),
        checkClean: t('assistant.side.checkClean'),
        checkReply: (count) =>
          t(count === 1 ? 'assistant.side.checkReplyOne' : 'assistant.side.checkReply', { count: String(count) }),
        checkTruncated: (count) => t('assistant.side.checkTruncated', { count: String(count) }),
        checkTerm: (source, variant, preferred) => t('assistant.side.checkTerm', { source, variant, preferred }),
        checkUnavailable: (reason) =>
          t(
            reason === 'demo'
              ? 'assistant.side.checkUnavailable.demo'
              : reason === 'quota'
                ? 'assistant.side.unavailable.quota'
                : reason === 'rate-limit'
                  ? 'assistant.side.unavailable.rateLimit'
                  : 'assistant.side.checkUnavailable.failed',
          ),
      },
    },
    interfaceLanguage: locale,
  })
  fieldSyncHandlerRef.current = assistant.postFieldSync

  const openAssistant = useCallback((): void => showRightTab('assistant'), [showRightTab])

  // Today's AI allowance, shown in the assistant panel and refreshed after each request.
  const usage = useUsage()
  const assistantBusy = assistant.sending || assistant.checking
  const wasBusyRef = useRef(false)
  useEffect(() => {
    if (wasBusyRef.current && !assistantBusy) void queryClient.invalidateQueries({ queryKey: queryKeys.usage.all })
    wasBusyRef.current = assistantBusy
  }, [assistantBusy, queryClient])

  const { postGenerationNotes } = assistant
  // ---- first-time guidance: "click a paragraph to edit it, or Ask AI next to it" ----
  // Shown once (per browser) right after a generated document lands; gone for good on
  // "Got it" or the first use of Ask AI.
  const [blockTipVisible, setBlockTipVisible] = useState(false)
  const offerBlockTip = useCallback((): void => {
    if (!readFlag(BLOCK_TIP_KEY)) setBlockTipVisible(true)
  }, [])
  const dismissBlockTip = useCallback((): void => {
    setBlockTipVisible(false)
    writeFlag(BLOCK_TIP_KEY)
  }, [])

  const showGenerationNotes = useCallback((): void => {
    const pending = consumePendingNotes(doc.id)
    if (!pending) return
    postGenerationNotes(pending.notes)
    openAssistant()
    offerBlockTip()
  }, [doc.id, offerBlockTip, openAssistant, postGenerationNotes])

  const tipBlockId = useMemo(
    () =>
      model.blocks.find((block) => (block.type === 'paragraph' || block.type === 'heading') && block.html.replace(/<[^>]*>/g, '').trim())
        ?.id ?? null,
    [model.blocks],
  )

  // Notes from a generation that finished before this editor opened (guided flow).
  useEffect(() => {
    showGenerationNotes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Reading the panel clears its unread badge.
  const assistantVisible = rightOpen && rightTab === 'assistant'
  const { unread: assistantUnread, markRead: markAssistantRead } = assistant
  useEffect(() => {
    if (assistantVisible && assistantUnread > 0) markAssistantRead()
  }, [assistantVisible, assistantUnread, markAssistantRead])

  const highlightTimerRef = useRef<number | null>(null)
  const handleShowBlock = useCallback((blockId: string): void => {
    if (!blockId) return
    // On phones and tablets the panels cover the page: go back to it first.
    if (compact) closePanels()
    const element = Array.from(document.querySelectorAll<HTMLElement>('[data-block-id]')).find(
      (node) => node.getAttribute('data-block-id') === blockId,
    )
    if (!element) return
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    document
      .querySelectorAll('.doc-block--assistant-focus')
      .forEach((node) => node.classList.remove('doc-block--assistant-focus'))
    element.classList.add('doc-block--assistant-focus')
    if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
    highlightTimerRef.current = window.setTimeout(() => {
      element.classList.remove('doc-block--assistant-focus')
    }, 2500)
  }, [closePanels, compact])

  const selectedText = useMemo(() => {
    if (!activeBlock) return null
    const text = blockPlainText(activeBlock).trim()
    return text || null
  }, [activeBlock])

  // ---- new customer: a fresh document, never a cleared copy of this one ----
  const startingNewCustomerRef = useRef(false)
  const handleNewCustomer = useCallback(async (): Promise<void> => {
    if (!onNewCustomer || startingNewCustomerRef.current) return
    if (!window.confirm(t('editor.newCustomerConfirm'))) return
    startingNewCustomerRef.current = true
    try {
      await editor.flush()
      await onNewCustomer({
        templateId: template?.id ?? editor.templateId,
        title: template?.title ?? doc.title,
        documentTypeId: template?.documentTypeId,
        ...(template?.defaultStyle ? { defaultStyle: template.defaultStyle } : {}),
        language: editor.language,
      })
    } catch {
      toast.push(t('editor.newCustomerFailed'))
    } finally {
      startingNewCustomerRef.current = false
    }
  }, [doc.title, editor, onNewCustomer, t, template, toast])

  const setActiveRef = useCallback((ref: EditableRef | null): void => {
    setActiveRefState(ref)
    if (ref) focusRef.current = ref
  }, [])

  // "Ask AI" next to a block: the assistant works on that block, ready to type.
  const handleAskAi = useCallback(
    (blockId: string): void => {
      if (activeRef?.blockId !== blockId) setActiveRef({ blockId })
      setPinnedScope(null)
      showRightTab('assistant')
      dismissBlockTip()
      window.setTimeout(() => document.querySelector<HTMLTextAreaElement>('[data-testid="assistant-input"]')?.focus(), 0)
    },
    [activeRef?.blockId, dismissBlockTip, setActiveRef, showRightTab],
  )
  const askAiLabels = useMemo(
    () => ({ label: t('editor.askAi'), shortLabel: t('editor.askAiShort'), title: t('editor.askAiTitle'), onAsk: handleAskAi }),
    [handleAskAi, t],
  )

  // Apply queued focus after the model re-renders (split/insert/remove ops).
  useLayoutEffect(() => {
    const pending = pendingFocusRef.current
    if (!pending) return
    pendingFocusRef.current = null
    focusEditable(findEditable(document, pending.ref), pending.position)
  })

  const queueFocus = useCallback((ref: EditableRef, position: 'start' | 'end' = 'end'): void => {
    pendingFocusRef.current = { ref, position }
  }, [])

  // ---- undo / redo ----
  const { undo: undoModel, redo: redoModel } = editor
  const handleUndo = useCallback((): void => {
    const blockId = undoModel()
    if (blockId) queueFocus({ blockId }, 'end')
  }, [queueFocus, undoModel])
  const handleRedo = useCallback((): void => {
    const blockId = redoModel()
    if (blockId) queueFocus({ blockId }, 'end')
  }, [queueFocus, redoModel])

  // Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl+Y on the page use the document's own history.
  // In a form field (guided fields, the assistant box) the browser's undo for that field still applies.
  const undoKeysRef = useRef({ handleUndo, handleRedo })
  undoKeysRef.current = { handleUndo, handleRedo }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = shortcutLetter(event)
      const isUndo = key === 'z' && !event.shiftKey
      const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && !event.metaKey)
      if (!isUndo && !isRedo) return
      const target = event.target instanceof HTMLElement ? event.target : null
      const inCanvas = Boolean(target?.closest('[data-editor-canvas-root]'))
      const onPage = !target || target === document.body || inCanvas
      if (!onPage) return
      event.preventDefault()
      if (isUndo) undoKeysRef.current.handleUndo()
      else undoKeysRef.current.handleRedo()
    }
    // Edit menu / context menu "Undo" inside the page arrives as beforeinput.
    const onBeforeInput = (event: InputEvent): void => {
      if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return
      const target = event.target instanceof HTMLElement ? event.target : null
      if (!target?.closest('[data-editor-canvas-root]')) return
      event.preventDefault()
      if (event.inputType === 'historyUndo') undoKeysRef.current.handleUndo()
      else undoKeysRef.current.handleRedo()
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('beforeinput', onBeforeInput)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('beforeinput', onBeforeInput)
    }
  }, [])

  /** Run a model op and queue focus for its result. */
  const applyOp = useCallback(
    (
      op: (current: DocumentModel) => { model: DocumentModel; focusId: string | null },
      position: 'start' | 'end' = 'start',
    ): void => {
      const result = op(model)
      updateModel(() => result.model)
      if (result.focusId) queueFocus({ blockId: result.focusId }, position)
    },
    [model, queueFocus, updateModel],
  )

  /** Ordered list of every caret surface in the document. */
  const focusableRefs = useMemo<EditableRef[]>(() => {
    const refs: EditableRef[] = []
    for (const block of model.blocks) {
      if (block.type === 'paragraph' || block.type === 'heading') {
        refs.push({ blockId: block.id })
      } else if (block.type === 'list') {
        block.items.forEach((item) => refs.push({ blockId: block.id, itemId: item.id }))
      } else if (block.type === 'table') {
        block.rows.forEach((row) =>
          row.cells.forEach((cell) => refs.push({ blockId: block.id, cellId: cell.id })),
        )
      } else if (block.type === 'signature') {
        block.parties.forEach((party) =>
          refs.push({ blockId: block.id, partyId: party.id, partyField: 'label' }),
        )
      }
    }
    return refs
  }, [model.blocks])

  const handleFocusNeighbour = useCallback(
    (ref: EditableRef, direction: 'up' | 'down'): void => {
      const index = focusableRefs.findIndex(
        (candidate) =>
          candidate.blockId === ref.blockId &&
          candidate.itemId === ref.itemId &&
          candidate.cellId === ref.cellId,
      )
      const target =
        direction === 'up' ? focusableRefs[index - 1] : focusableRefs[index + 1]
      if (target) focusEditable(findEditable(document, target), direction === 'up' ? 'end' : 'start')
    },
    [focusableRefs],
  )

  const handleBackspaceAtStart = useCallback(
    (ref: EditableRef): void => {
      const index = model.blocks.findIndex((block) => block.id === ref.blockId)
      if (index === -1) return
      const block = model.blocks[index]

      // Inside a list item: merge with the previous item, or convert to
      // paragraphs when it is the first item.
      if (block.type === 'list' && ref.itemId) {
        const itemIndex = block.items.findIndex((item) => item.id === ref.itemId)
        if (itemIndex > 0) {
          const previous = block.items[itemIndex - 1]
          const current = block.items[itemIndex]
          updateModel((m) =>
            updateBlock(m, block.id, (candidate) => {
              if (candidate.type !== 'list') return candidate
              return {
                ...candidate,
                items: candidate.items
                  .map((item) =>
                    item.id === previous.id
                      ? { ...item, html: `${item.html}${current.html}` }
                      : item,
                  )
                  .filter((item) => item.id !== current.id),
              }
            }),
          )
          queueFocus({ blockId: block.id, itemId: previous.id }, 'end')
          return
        }
        applyOp((current) => toggleList(current, block.id, block.ordered), 'end')
        return
      }

      if (block.type !== 'paragraph' && block.type !== 'heading') return
      const previous = model.blocks[index - 1]
      if (!previous) return

      if (previous.type === 'list') {
        // Fold the paragraph into the list as a trailing item.
        updateModel((current) =>
          withBlocks(current, (blocks) => [
            ...blocks.slice(0, index - 1),
            { ...previous, items: [...previous.items, { id: newId('item'), html: block.html }] },
            ...blocks.slice(index + 1),
          ]),
        )
        queueFocus({ blockId: previous.id, itemId: previous.items[previous.items.length - 1].id }, 'end')
        return
      }

      if (previous.type === 'paragraph' || previous.type === 'heading') {
        applyOp((current) => mergeWithPrevious(current, block.id), 'end')
        return
      }

      // Previous block is atomic (image/table/signature/page-break): remove it.
      updateModel((current) => removeBlock(current, previous.id).model)
      queueFocus({ blockId: block.id }, 'start')
    },
    [applyOp, model.blocks, queueFocus, updateModel],
  )

  // ---- EditorApi: block DOM events → model ops ----
  // Rebuilt every render (it closes over the current model), but blocks get one
  // stable object that forwards to the latest version, so a keystroke in one
  // block does not re-render the others (BlockView is memoised).
  const apiImpl: EditorApi = ({
      // Typing in one place is one undo step until a pause (see useDocumentEditor).
      updateText: (blockId, html) =>
        updateModel(
          (current) =>
            updateBlock(current, blockId, (block) =>
              (block.type === 'paragraph' || block.type === 'heading') && block.html !== html ? { ...block, html } : block,
            ),
          { coalesce: `text:${blockId}` },
        ),
      // Like the main text: what the cell holds goes into the model as it is (it is cleaned when
      // loaded and saved). Cleaning on every keystroke changed a trailing space, which rewrote the
      // cell and sent the caret back to the start ("abc def" came out "fedabc").
      updateSecondaryText: (blockId, html) =>
        updateModel(
          (current) =>
            updateBlock(current, blockId, (block) =>
              (block.type === 'paragraph' || block.type === 'heading') && block.secondaryHtml !== html
                ? { ...block, secondaryHtml: html }
                : block,
            ),
          { coalesce: `secondary:${blockId}` },
        ),
      setSideImage: (blockId, file) => handleSideImage(blockId, file),
      setSideColumnPct: (blockId, pct) => updateModel((current) => setSideColumnPct(current, blockId, pct)),
      setSideMode: (blockId, mode) => updateModel((current) => setSideMode(current, blockId, mode)),
      showSideBox: (blockId) => updateModel((current) => showSideBox(current, blockId)),
      updateListItem: (blockId, itemId, html) =>
        updateModel((current) => updateListItem(current, blockId, itemId, html), { coalesce: `item:${itemId}` }),
      updateTableCell: (blockId, cellId, html) =>
        updateModel((current) => updateTableCell(current, blockId, cellId, html), { coalesce: `cell:${cellId}` }),
      updateSignatureField: (blockId, partyId, field, html) =>
        updateModel(
          (current) => updateSignatureParty(current, blockId, partyId, { [field]: html }),
          { coalesce: `party:${partyId}:${field}` },
        ),
      splitBlock: (blockId, before, after) =>
        applyOp((current) => splitTextBlock(current, blockId, before, after), 'start'),
      splitListItem: (blockId, itemId, before, after) => {
        const newItemId = newId('item')
        updateModel((current) =>
          updateBlock(updateListItem(current, blockId, itemId, before), blockId, (block) => {
            if (block.type !== 'list') return block
            const index = block.items.findIndex((candidate) => candidate.id === itemId)
            const items = [...block.items]
            items.splice(index === -1 ? block.items.length : index + 1, 0, {
              id: newItemId,
              html: after,
            })
            return { ...block, items }
          }),
        )
        queueFocus({ blockId, itemId: newItemId }, 'start')
      },
      backspaceAtStart: (ref) => handleBackspaceAtStart(ref),
      focusNeighbour: (ref, direction) => handleFocusNeighbour(ref, direction),
      indentAt: (ref, delta) => {
        const block = model.blocks.find((candidate) => candidate.id === ref.blockId)
        if (block && (block.type === 'paragraph' || block.type === 'list')) {
          const currentLevel = block.indent
          updateModel((m) => setIndent(m, ref.blockId, clampIndent(currentLevel + delta)))
        }
      },
      setActiveRef,
    })
  const apiImplRef = useRef(apiImpl)
  apiImplRef.current = apiImpl
  const api = useMemo<EditorApi>(
    () => ({
      updateText: (...args) => apiImplRef.current.updateText(...args),
      updateSecondaryText: (...args) => apiImplRef.current.updateSecondaryText(...args),
      setSideImage: (...args) => apiImplRef.current.setSideImage(...args),
      setSideColumnPct: (...args) => apiImplRef.current.setSideColumnPct(...args),
      setSideMode: (...args) => apiImplRef.current.setSideMode(...args),
      showSideBox: (...args) => apiImplRef.current.showSideBox(...args),
      updateListItem: (...args) => apiImplRef.current.updateListItem(...args),
      updateTableCell: (...args) => apiImplRef.current.updateTableCell(...args),
      updateSignatureField: (...args) => apiImplRef.current.updateSignatureField(...args),
      splitBlock: (...args) => apiImplRef.current.splitBlock(...args),
      splitListItem: (...args) => apiImplRef.current.splitListItem(...args),
      backspaceAtStart: (...args) => apiImplRef.current.backspaceAtStart(...args),
      focusNeighbour: (...args) => apiImplRef.current.focusNeighbour(...args),
      indentAt: (...args) => apiImplRef.current.indentAt(...args),
      setActiveRef: (...args) => apiImplRef.current.setActiveRef(...args),
    }),
    [],
  )

  const insertAfterActive = useCallback(
    (factory: () => Block): void => {
      const block = factory()
      updateModel((current) => insertBlocksAfter(current, activeRef?.blockId ?? null, [block]))
      queueFocus({ blockId: block.id }, 'start')
    },
    [activeRef?.blockId, queueFocus, updateModel],
  )

  const handleInlineCommand = useCallback(
    (command: InlineCommand): void => {
      // Bold / italic / underline is its own undo step, apart from the typing around it.
      editor.breakUndoGroup()
      const applied = execInlineCommand(command)
      editor.breakUndoGroup()
      // execCommand mutates the DOM directly; mirror it into the model so the
      // change autosaves. (It also fires `input`, which normally does this.)
      if (applied && activeRef) {
        const element = findEditable(document, activeRef)
        if (element) {
          const html = element.innerHTML
          updateModel((current) =>
            updateBlock(current, activeRef.blockId, (block) => {
              if (block.type === 'paragraph' || block.type === 'heading') {
                return { ...block, html }
              }
              if (block.type === 'list' && activeRef.itemId) {
                return {
                  ...block,
                  items: block.items.map((item) =>
                    item.id === activeRef.itemId ? { ...item, html } : item,
                  ),
                }
              }
              if (block.type === 'table' && activeRef.cellId) {
                return {
                  ...block,
                  rows: block.rows.map((row) => ({
                    ...row,
                    cells: row.cells.map((cell) =>
                      cell.id === activeRef.cellId ? { ...cell, html } : cell,
                    ),
                  })),
                }
              }
              return block
            }),
          )
        }
      }
    },
    [activeRef, editor, updateModel],
  )

  /**
   * Every picture goes through here on its way in: PNG or JPEG only (a GIF or
   * WebP is redrawn as PNG: the PDF and the Word file carry nothing else),
   * made smaller, and turned away with a reason when it could not be saved
   * with the document. Nothing may show on the page and be gone tomorrow.
   */
  const modelNowRef = useRef(model)
  modelNowRef.current = model
  const preparePicture = useCallback(async (dataUrl: string): Promise<{ src: string } | { problem: MessageKey }> => {
    const src = await printableImageDataUrl(dataUrl)
    const problem = src ? pictureProblem(modelNowRef.current, src) : 'unusable'
    if (problem === 'full') return { problem: 'editor.imagesFull' }
    return src && !problem ? { src } : { problem: 'editor.imageNotPrintable' }
  }, [])
  /** The same, telling the user when it cannot go in (null). */
  const pictureOrToast = useCallback(
    async (dataUrl: string): Promise<string | null> => {
      const picture = await preparePicture(dataUrl)
      if ('src' in picture) return picture.src
      toast.push(t(picture.problem), { variant: 'error' })
      return null
    },
    [preparePicture, t, toast],
  )

  const handleInsertImage = useCallback(
    (file: File): void => {
      setImageError(null)
      if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
        setImageError(t('editor.imageTooLarge'))
        return
      }
      const reader = new FileReader()
      reader.onload = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : ''
        const picture = await preparePicture(dataUrl)
        if ('problem' in picture) {
          setImageError(t(picture.problem))
          return
        }
        insertAfterActive(() => createImage(picture.src, file.name.replace(/\.[^.]+$/, '')))
      }
      reader.onerror = () => setImageError(t('editor.imageTooLarge'))
      reader.readAsDataURL(file)
    },
    [insertAfterActive, preparePicture, t],
  )

  // A picture in the side cell: PNG or JPEG only (those are the ones the PDF and Word file can carry).
  const handleSideImage = useCallback(
    (blockId: string, file: File | null): void => {
      if (!file) {
        updateModel((current) => setSideImage(current, blockId, null))
        return
      }
      if (!SIDE_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
        toast.push(t('editor.side.imageInvalid'), { variant: 'error' })
        return
      }
      const reader = new FileReader()
      reader.onload = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : ''
        const src = await pictureOrToast(dataUrl)
        if (!src) return
        updateModel((current) =>
          setSideImage(current, blockId, { src, alt: file.name.replace(/\.[^.]+$/, '') }),
        )
      }
      reader.onerror = () => toast.push(t('editor.side.imageInvalid'), { variant: 'error' })
      reader.readAsDataURL(file)
    },
    [pictureOrToast, t, toast, updateModel],
  )

  const handleGenerate = useCallback(
    async (answers: Record<string, string>): Promise<void> => {
      // Remember reusable party/company details for the next document.
      saveReusableAnswers(answers)
      try {
        const response = await createJob.mutateAsync({
          documentType: template?.id ?? doc.templateId ?? 'custom-ai-document',
          answers: { ...answers, title: editor.title },
          language: editor.language,
          documentId: doc.id,
          idempotencyKey: (regenKeyRef.current ??= generateKey()),
        })
        regenKeyRef.current = null
        rememberGeneration(doc.id, response.id)
        lastStreamRef.current = undefined
        setStreamAdopted(false)
        setGenRequestId(response.id)
        // On a phone the fields cover the page: step aside, so the draft is seen being written.
        if (compact) closePanels()
      } catch (error) {
        // A refusal before the job starts (a file kept 24 hours that is gone, too few AI
        // credits left for a big file...) says why; other failures show in the job status.
        if (error instanceof ApiError && [404, 410, 413, 422, 429].includes(error.status) && error.message) {
          toast.push(error.message, { variant: 'error' })
        }
      }
    },
    [closePanels, compact, createJob, doc.id, doc.templateId, editor.language, editor.title, template?.id, toast],
  )

  // Adopt regenerated content when the in-place job completes.
  const generationComplete = jobData?.status === 'completed'
  useEffect(() => {
    if (!generationComplete || !jobData?.documentId) {
      if (generationComplete) setStreamAdopted(true)
      return
    }
    // Finished while the user was away, and this page holds edits not saved yet: keep them.
    // Saving them says the document has changed, and the user chooses.
    if (genRequestId === resumedRequestId && !seenWritingRef.current && editor.status !== 'idle' && editor.status !== 'saved') {
      setStreamAdopted(true)
      return
    }
    let cancelled = false
    void (async () => {
      const fresh = await refresh().catch(() => null)
      if (cancelled) return
      if (fresh) {
        // Undo brings back the text from before the regeneration.
        editor.adoptSnapshot(fresh, { keepLook: true, undoable: true })
        // `hasContent` is the page before this text: empty means it is the first draft.
        toast.push(t(hasContent ? 'editor.regenerated' : 'path.draftReady'))
        showGenerationNotes()
        offerBlockTip()
      }
      setStreamAdopted(true)
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generationComplete])

  // The result or the failure is on this page now: nothing to pick up next time. A job the server
  // does not know (another account on this device) is forgotten too.
  const generationSettled =
    (generationComplete && streamAdopted) ||
    jobData?.status === 'failed' ||
    (job.error instanceof ApiError && job.error.status === 404)
  useEffect(() => {
    if (generationSettled && genRequestId) forgetGeneration(doc.id, genRequestId)
  }, [doc.id, genRequestId, generationSettled])

  const [telegramMedia, setTelegramMedia] = useState<{
    url: string
    mimeType?: string | null
    kind?: TelegramImageKind | null
    caption?: string
  } | null>(null)

  const handleInsertTelegramImage = useCallback(async (): Promise<void> => {
    if (!telegramMedia?.url) return
    const src = await pictureOrToast(telegramMedia.url)
    if (!src) return
    const imgBlock = createImage(src, telegramMedia.caption || 'Telegram Attachment')
    updateModel((current) =>
      insertBlocksAfter(current, activeRef?.blockId ?? null, [imgBlock]),
    )
  }, [activeRef?.blockId, pictureOrToast, telegramMedia, updateModel])

  const handleImportFile = useCallback((serializedContent: string, newTitle: string) => {
    const parsed = deserializeModel(serializedContent, editor.language)
    if (parsed) {
      editor.updateModel(() => parsed)
      if (newTitle) {
        editor.setTitle(newTitle)
      }
    }
  }, [editor])

  const handleApplyTelegramData = useCallback(
    (data: TelegramBridgeTransferPayload) => {
      if (data.content) {
        handleImportFile(data.content, data.title ?? "")
      }
      if (data.imageDataUrl) {
        setTelegramMedia({
          url: data.imageDataUrl,
          mimeType: data.mimeType,
          kind: data.imageKind,
          caption: data.filename ?? 'Telegram Attachment',
        })
        if (data.imageKind === 'media_photo') {
          void pictureOrToast(data.imageDataUrl).then((src) => {
            if (src) updateModel((current) => insertBlocksAfter(current, null, [createImage(src, data.filename || 'Photo')]))
          })
        }
      }
      if (data.profile) {
        const p = data.profile
        const currentAnswers = { ...editor.answers }
        const questions = template?.questions ?? []

        const setFieldIfEmpty = (matcher: (id: string, label: string) => boolean, val?: string) => {
          if (!val) return
          const match = questions.find((q) => matcher(q.id.toLowerCase(), (q.label ?? "").toLowerCase()))
          if (match) {
            if (!currentAnswers[match.id]?.trim()) {
              editor.setAnswer(match.id, val)
              currentAnswers[match.id] = val
            }
            return
          }
          const candidates = ["applicant_name", "party_a_name", "full_name", "seller_name", "client_name"]
          for (const k of candidates) {
            if (matcher(k, k)) {
              if (!currentAnswers[k]?.trim()) {
                editor.setAnswer(k, val)
                currentAnswers[k] = val
              }
              break
            }
          }
        }

        if (p.fullName) {
          setFieldIfEmpty((id, lbl) => id.includes("name") || lbl.includes("name") || lbl.includes("ስም") || id.includes("party_a") || id.includes("applicant"), p.fullName)
        }
        if (p.phone) {
          setFieldIfEmpty((id, lbl) => id.includes("phone") || lbl.includes("phone") || lbl.includes("ስልክ"), p.phone)
        }
        if (p.address) {
          setFieldIfEmpty((id, lbl) => id.includes("address") || lbl.includes("address") || lbl.includes("አድራሻ"), p.address)
        }
        if (p.idNumber) {
          setFieldIfEmpty((id, lbl) => id.includes("id") || lbl.includes("id") || lbl.includes("መታወቂያ") || id.includes("kebele"), p.idNumber)
        }

        const profileLines = [
          p.fullName ? `Full Name: ${p.fullName}` : null,
          p.phone ? `Phone: ${p.phone}` : null,
          p.address ? `Address: ${p.address}` : null,
          p.idNumber ? `ID Number: ${p.idNumber}` : null,
          p.extraInfo ? `Note: ${p.extraInfo}` : null,
        ].filter(Boolean).join("\n")

        if (profileLines) {
          const prev = currentAnswers.additional_instructions?.trim()
          const updated = prev ? `${prev}\n\n[Telegram Profile]:\n${profileLines}` : `[Telegram Profile]:\n${profileLines}`
          editor.setAnswer("additional_instructions", updated)
        }
      }
    },
    [editor, template, handleImportFile, pictureOrToast, updateModel],
  )

  const handleAppendToCanvas = useCallback(
    (text: string) => {
      if (!text.trim()) return
      const newBlock = createParagraph(text.trim())
      updateModel((current) => insertBlocksAfter(current, null, [newBlock]))
      toast.push(t('editor.telegramVault.insertToCanvas') + ' ✓')
    },
    [updateModel, toast, t],
  )

  // ── Dictation: the text goes in where the caret was when it started ──────
  const dictation = useDictation({ language: editor.language })
  const dictationTargetRef = useRef<{ element: HTMLElement; range: Range } | null>(null)
  /** Where the checked text goes: the page (at the caret), or the assistant's message box. */
  const [dictationFor, setDictationFor] = useState<'page' | 'assistant'>('page')
  const [dictatedForAssistant, setDictatedForAssistant] = useState<{ id: number; text: string } | null>(null)

  const handleDictateToAssistant = useCallback((): void => {
    if (dictation.state.phase !== 'idle') {
      dictation.cancel()
      if (dictationFor === 'assistant') return
    }
    dictationTargetRef.current = null
    setDictationFor('assistant')
    void dictation.start()
  }, [dictation, dictationFor])

  const handleDictate = useCallback((): void => {
    if (dictation.state.phase !== 'idle') {
      dictation.cancel()
      if (dictationFor === 'page') return
    }
    setDictationFor('page')
    const selection = document.getSelection()
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null
    const node = range?.startContainer ?? null
    const element = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>('[contenteditable="true"]') ?? null
    dictationTargetRef.current = range && element?.closest('.doc-paper') ? { element, range: range.cloneRange() } : null
    void dictation.start()
  }, [dictation, dictationFor])

  const handleInsertDictation = useCallback(
    (text: string): void => {
      const clean = text.replace(/\s*\n+\s*/g, ' ').trim()
      const target = dictationTargetRef.current
      dictationTargetRef.current = null
      dictation.cancel()
      if (!clean) return
      editor.breakUndoGroup()
      if (target && target.element.isConnected) {
        target.element.focus({ preventScroll: true })
        const selection = document.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(target.range)
        // A space between the words already there and the dictated ones.
        const { startContainer, startOffset } = target.range
        const before = startContainer.nodeType === Node.TEXT_NODE && startOffset > 0 ? (startContainer.textContent ?? '')[startOffset - 1] : ''
        const spaced = before && !/\s/.test(before) && !/^[.,;:!?።፣፤)]/.test(clean) ? ` ${clean}` : clean
        if (insertPlainText(spaced)) {
          editor.breakUndoGroup()
          return
        }
      }
      // No caret in the page (or it is gone): a new paragraph after the active block.
      insertAfterActive(() => createParagraph(escapePlainText(clean)))
      editor.breakUndoGroup()
    },
    [dictation, editor, insertAfterActive],
  )

  // ── Clause library: saved passages inserted after the paragraph the caret is in ──
  const [clausesOpen, setClausesOpen] = useState(false)
  // Many documents from one table (the gaps filled from its columns).
  const [copiesOpen, setCopiesOpen] = useState(false)
  const [clauseDraft, setClauseDraft] = useState('')

  const handleOpenClauses = useCallback((): void => {
    // "Save as clause" starts from the selected text, or the paragraph the caret is in.
    const selection = document.getSelection()
    const anchorNode = selection?.anchorNode ?? null
    const inPage = (anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement)?.closest('.doc-paper')
    const selected = inPage && selection && !selection.isCollapsed ? selection.toString().trim() : ''
    setClauseDraft(selected || (activeBlock && activeBlock.type !== 'image' ? blockPlainText(activeBlock).trim() : ''))
    setClausesOpen(true)
  }, [activeBlock])

  const handleInsertClause = useCallback(
    (clause: Clause): void => {
      const blocks = clauseParagraphs(clause.body).map((text) => createParagraph(escapePlainText(text)))
      const last = blocks[blocks.length - 1]
      if (!last) return
      editor.breakUndoGroup()
      updateModel((current) => insertBlocksAfter(current, activeRef?.blockId ?? null, blocks))
      editor.breakUndoGroup()
      // Caret at the clause's end once the dialog has closed (closing gives focus back to
      // what opened it) and the pages show the new block (a frame or two later).
      let tries = 0
      const focusInserted = (): void => {
        // The block's wrapper carries the id too: the text inside it is what takes the caret.
        const found = findEditable(document, { blockId: last.id })
        const element = found?.isContentEditable ? found : found?.querySelector<HTMLElement>('[contenteditable="true"]')
        if (element && !document.querySelector('dialog[open]')) focusEditable(element, 'end')
        else if (++tries < 20) window.requestAnimationFrame(focusInserted)
      }
      window.setTimeout(focusInserted, 0)
      toast.push(t('clauses.inserted', { title: clause.title }), { variant: 'success' })
    },
    [activeRef?.blockId, editor, t, toast, updateModel],
  )

  const handleAppendToPrompt = useCallback(
    (text: string) => {
      if (!text.trim()) return
      const prev = editor.answers.additional_instructions?.trim()
      const updated = prev ? `${prev}\n\n${text.trim()}` : text.trim()
      editor.setAnswer('additional_instructions', updated)
      toast.push(t('editor.telegramVault.appendToPrompt') + ' ✓')
    },
    [editor, toast, t],
  )

  // Pictures added before GIF and WebP were converted on insert: made PNG once when the
  // document opens, so the PDF and the Word file no longer leave them out.
  const imagesConvertedRef = useRef(false)
  useEffect(() => {
    if (imagesConvertedRef.current || pageLocked || doc.access === 'view' || doc.kind === 'design') return
    const old = model.blocks.filter((block) => block.type === 'image' && /^data:image\/(gif|webp)[;,]/i.test(block.src))
    if (old.length === 0) return
    imagesConvertedRef.current = true
    void (async () => {
      const converted = new Map<string, string>()
      for (const block of old) {
        const src = block.type === 'image' ? await printableImageDataUrl(block.src) : null
        if (src) converted.set(block.id, src)
      }
      if (converted.size === 0) return
      updateModel((current) => ({
        ...current,
        blocks: current.blocks.map((block) => {
          const src = block.type === 'image' ? converted.get(block.id) : undefined
          return src && block.type === 'image' ? { ...block, src } : block
        }),
      }))
    })()
  }, [doc.access, doc.kind, model.blocks, pageLocked, updateModel])

  // A photo for a photo box: cropped to the box's shape and size, then set on the block.
  const handlePhotoBoxFile = useCallback(
    (blockId: string, file: File): void => {
      const block = editor.model.blocks.find((candidate) => candidate.id === blockId)
      const box = block && (block.type === 'heading' || block.type === 'paragraph') ? block.photoBox : undefined
      const size = box?.size ?? '3x4'
      cropToPhotoBox(file, size)
        .then(async (cropped) => {
          const src = await pictureOrToast(cropped)
          if (src) updateModel((current) => setPhotoBox(current, blockId, { size, src, alt: file.name.replace(/\.[^.]+$/, '') }))
        })
        .catch(() => toast.push(t('editor.photoBox.failed'), { variant: 'error' }))
    },
    [editor.model, pictureOrToast, toast, t, updateModel],
  )

  // A signature on a party's line, or a stamp over it.
  const placeOnSignatureLine = useCallback(
    async (target: { blockId: string; partyId: string }, slot: 'signature' | 'stamp', dataUrl: string, alt: string): Promise<void> => {
      const printable = await pictureOrToast(dataUrl)
      if (!printable) return
      updateModel((current) => setPartyMark(current, target.blockId, target.partyId, slot, { src: printable, alt }))
    },
    [pictureOrToast, updateModel],
  )

  const handleSignatureLineFile = useCallback(
    (target: { blockId: string; partyId: string }, slot: 'signature' | 'stamp', file: File): void => {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
        toast.push(t('editor.imageTooLarge'), { variant: 'error' })
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : ''
        void placeOnSignatureLine(target, slot, dataUrl, file.name.replace(/\.[^.]+$/, ''))
      }
      reader.onerror = () => toast.push(t('editor.imageTooLarge'), { variant: 'error' })
      reader.readAsDataURL(file)
    },
    [placeOnSignatureLine, toast, t],
  )

  // A saved logo, stamp or signature: sized and placed for what it is (still adjustable in the Format panel).
  const handleInsertSavedImage = useCallback(
    async (dataUrl: string, name: string, kind: SavedImageKind): Promise<void> => {
      const printable = await pictureOrToast(dataUrl)
      if (!printable) return
      insertAfterActive(() => ({ ...createImage(printable, name), ...SAVED_IMAGE_LOOK[kind] }))
    },
    [insertAfterActive, pictureOrToast],
  )

  // A picture the AI drew for a book: full text width, kept at print size (throws so the panel can say it failed).
  const handleInsertGenerated = useCallback(
    async (dataUrl: string, name: string): Promise<void> => {
      // Already sized for print by the line above: only checked here, not made smaller again.
      const picture = await bookPictureDataUrl(dataUrl)
      const problem = pictureProblem(modelNowRef.current, picture)
      if (problem === 'full') {
        toast.push(t('editor.imagesFull'), { variant: 'error' })
        return
      }
      if (problem) throw new Error('The picture cannot be saved with the document')
      insertAfterActive(() => ({ ...createImage(picture, name), widthPct: 100, align: 'center' }))
    },
    [insertAfterActive, t, toast],
  )
  const isBook = Boolean(template?.documentTypeId.startsWith('book_'))

  const handleInsertVaultImage = useCallback(
    async (imageDataUrl: string, caption?: string) => {
      if (!imageDataUrl) return
      const printable = await pictureOrToast(imageDataUrl)
      if (!printable) return
      const imgBlock = createImage(printable, caption || 'Telegram Image')
      updateModel((current) => insertBlocksAfter(current, null, [imgBlock]))
      toast.push(t('editor.telegramVault.insertImage') + ' ✓')
    },
    [pictureOrToast, updateModel, toast, t],
  )

  // ---- branding on demand (letterhead, own header, a print shop's footer line, a customer's letterhead) ----
  const shopMode = lookMode(lookContext) === 'customers'
  const linkedRecords = useDocumentRecords(shopMode && doc.access !== 'view' && doc.kind !== 'design' ? doc.id : undefined)
  const [askLetterhead, setAskLetterhead] = useState<{ id: string; name: string } | null>(null)
  const brandingButtons = useMemo(() => {
    if (doc.access === 'view' || doc.kind === 'design') return []
    // A print shop: each customer this document was made for, with their own letterhead (or a way to ask for it).
    const seen = new Set<string>()
    const customers = (shopMode ? (linkedRecords.data ?? []) : [])
      .filter((link) => link.collection === 'customer' && !seen.has(link.recordId) && seen.add(link.recordId))
      .map((link) => {
        const branding = link.branding
        if (!branding) {
          return {
            id: `ask-${link.recordId}`,
            label: t('look.askCustomer', { name: link.displayName }),
            pressed: false,
            onClick: () => setAskLetterhead({ id: link.recordId, name: link.displayName }),
          }
        }
        const applied = customerLetterheadApplied(model, branding)
        return {
          id: `customer-${link.recordId}`,
          label: t(applied ? 'look.removeCustomer' : 'look.addCustomer', { name: link.displayName }),
          pressed: applied,
          onClick: () => updateModel((current) => toggleCustomerLetterhead(current, branding)),
        }
      })
    const labels: Record<BrandingKind, [MessageKey, MessageKey]> = {
      letterhead: ['look.addLetterhead', 'look.removeLetterhead'],
      'personal-header': ['look.addHeader', 'look.removeHeader'],
      'customer-footer': ['look.addFooter', 'look.removeFooter'],
    }
    // A CV or an application form gets a photo box offer (a photo, or an empty box to glue one in).
    const hasPhotoBox = model.blocks.some((block) => (block.type === 'heading' || block.type === 'paragraph') && block.photoBox)
    const photoOffer =
      template && suggestsPhotoBox(template.documentTypeId)
        ? [
            {
              id: 'photo-box',
              label: t(hasPhotoBox ? 'look.removePhotoBox' : 'look.addPhotoBox'),
              pressed: hasPhotoBox,
              onClick: () => updateModel((current) => togglePhotoBox(current)),
            },
          ]
        : []
    return [
      ...customers,
      ...brandingOffers(model, lookContext).map((offer) => ({
        id: offer.kind,
        label: t(labels[offer.kind][offer.applied ? 1 : 0]),
        pressed: offer.applied,
        onClick: () => updateModel((current) => toggleBranding(current, offer.kind, lookContext)),
      })),
      ...photoOffer,
    ]
  }, [doc.access, doc.kind, linkedRecords.data, lookContext, model, shopMode, t, template, updateModel])

  // ---- print (with pre-print check) ----
  const [printCheck, setPrintCheck] = useState<DocumentCheckResult | null>(null)
  /** An organization's letter about to be printed without its letterhead (asked once per document). */
  const [letterheadAsk, setLetterheadAsk] = useState(false)
  const letterheadAskedRef = useRef(false)
  const issueText = useIssueText()
  const { runCheck, postCheck } = assistant

  // ---- the last step: check, then print or share ----
  const [finishOpen, setFinishOpen] = useState(false)
  /** The last check from there, and the exact text it was made on: an edit makes it out of date. */
  const [finishCheck, setFinishCheck] = useState<{ model: DocumentModel; result: DocumentCheckResult } | null>(null)
  const [finishChecking, setFinishChecking] = useState(false)
  const modelRef = useRef(model)
  modelRef.current = model
  const finishCheckRef = useRef(finishCheck)
  finishCheckRef.current = finishCheck
  const finishChecked = finishCheck?.model === model && !finishCheck.result.issues.some(isPrintProblem)

  const openFinish = useCallback(async (): Promise<void> => {
    setFinishOpen(true)
    if (finishCheckRef.current?.model === modelRef.current) return
    setFinishCheck(null)
    setFinishChecking(true)
    // As before printing: the answers typed last are put into the text first.
    editor.flushFieldSync()
    void editor.flush()
    await new Promise((resolve) => window.setTimeout(resolve, 50))
    const checkedModel = modelRef.current
    const result = await Promise.race([
      runCheck({ post: false, purpose: 'print' }).catch(() => null),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), PRINT_CHECK_TIMEOUT_MS)),
    ])
    setFinishCheck(result ? { model: checkedModel, result } : null)
    setFinishChecking(false)
  }, [editor, runCheck])

  const handlePrint = useCallback(async (options?: { skipLetterhead?: boolean }): Promise<void> => {
    if (
      !options?.skipLetterhead &&
      !letterheadAskedRef.current &&
      template &&
      missingLetterhead(editor.model, { ...lookContext, template: { defaultStyle: template.defaultStyle, documentTypeId: template.documentTypeId } })
    ) {
      letterheadAskedRef.current = true
      setLetterheadAsk(true)
      return
    }
    // Carry pending field edits into the text and let React render them
    // before checking and before the browser snapshots the page.
    editor.flushFieldSync()
    void editor.flush()
    await new Promise((resolve) => window.setTimeout(resolve, 50))
    // The last step has just shown what the check found in this very text: do not ask twice.
    if (finishCheckRef.current?.model === modelRef.current) {
      triggerPrint()
      return
    }
    let result: DocumentCheckResult | null = null
    try {
      // A slow or failed check never blocks printing.
      result = await Promise.race([
        runCheck({ post: false, purpose: 'print' }),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), PRINT_CHECK_TIMEOUT_MS)),
      ])
    } catch {
      result = null
    }
    if (result && result.issues.some(isPrintProblem)) {
      setPrintCheck(result)
      return
    }
    triggerPrint()
  }, [editor, lookContext, runCheck, template])

  // Ctrl/Cmd+P prints as the Print button does (with its check), and Ctrl/Cmd+S saves now;
  // the browser's own would print the screen unchecked and save the web page.
  const pageKeysRef = useRef({ print: handlePrint, save: editor.save })
  pageKeysRef.current = { print: handlePrint, save: editor.save }
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const print = isShortcut(event, 'p')
      if (!print && !isShortcut(event, 's')) return
      event.preventDefault()
      if (event.repeat || dialogOpen()) return
      if (print) void pageKeysRef.current.print()
      else void pageKeysRef.current.save()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const reviewPrintProblems = useCallback((): void => {
    if (printCheck) postCheck(printCheck)
    setPrintCheck(null)
    openAssistant()
  }, [openAssistant, postCheck, printCheck])

  const reviewFinishProblems = useCallback((): void => {
    if (finishCheck) postCheck(finishCheck.result)
    setFinishOpen(false)
    openAssistant()
  }, [finishCheck, openAssistant, postCheck])

  const printAnyway = useCallback((): void => {
    setPrintCheck(null)
    // Let the dialog close before the browser snapshots the page.
    window.setTimeout(triggerPrint, 50)
  }, [])

  const handleExportServer = useCallback(async (format: ExportFormat): Promise<void> => {
    setExportError(null)
    // The file is rendered from the saved document: never export stale content.
    if (!(await editor.flush())) {
      setExportError(t('editor.exportNeedsSave'))
      return
    }
    try {
      const result = await exportMutation.mutateAsync({ documentId: doc.id, format })
      const url = exportDownloadUrl(result)
      if (!url) throw new Error('missing download link')
      await downloadExport(url, exportFileName(editor.title, format))
      toast.push(t(format === 'docx' ? 'editor.exportDownloadedDocx' : 'editor.exportDownloaded'), { variant: 'success' })
    } catch (error) {
      setExportError(
        error instanceof ExportUnavailableError
          ? t('editor.exportUnavailable')
          : error instanceof ExportDownloadError && error.status === 410
            ? t('editor.exportExpired')
            : t('editor.exportFailed'),
      )
    }
  }, [doc.id, editor, exportMutation, t, toast])

  // ---- Send to my Telegram: a one-time link to the bot, shown with a QR code for a phone ----
  const [telegramLink, setTelegramLink] = useState<string | null>(null)
  const handleSendToTelegram = useCallback(async (): Promise<boolean> => {
    setExportError(null)
    // The bot sends the saved document: save the latest edits first.
    if (!(await editor.flush())) {
      setExportError(t('editor.exportNeedsSave'))
      return false
    }
    try {
      const result = await exportMutation.mutateAsync({ documentId: doc.id, format: 'pdf', delivery: 'telegram' })
      if (!result.deepLink) throw new Error('missing link')
      setTelegramLink(result.deepLink)
      return true
    } catch (error) {
      setExportError(error instanceof ExportUnavailableError ? t('editor.sendTelegramUnavailable') : t('editor.exportFailed'))
      return false
    }
  }, [doc.id, editor, exportMutation, t])

  // ---- Make final: locked, with a verification code on every copy (the page then reloads as final) ----
  const [finalOpen, setFinalOpen] = useState(false)
  const handleMakeFinal = useCallback(
    async (showText: boolean, acceptProblems: boolean): Promise<void> => {
      // Only the saved text is made final: save the latest edits first.
      if (!(await editor.flush())) throw new FinalError('failed')
      const final = await finalizeDocument(doc.id, showText, acceptProblems)
      setFinalOpen(false)
      toast.push(t('final.done', { code: final.code }), { variant: 'success' })
      await refresh()
    },
    [doc.id, editor, refresh, t, toast],
  )

  const reviewFinalProblems = useCallback(
    (issues: DocumentCheckIssue[]): void => {
      setFinalOpen(false)
      postCheck({ ok: false, summary: { errors: issues.length, warnings: 0 }, issues })
      openAssistant()
    },
    [openAssistant, postCheck],
  )

  // ---- When the document ends, and a reminder before it ----
  const canEnd = !doc.isTemplate && doc.access !== 'view'
  const [endDateOpen, setEndDateOpen] = useState(false)
  const endsOn = useDocumentReminder(doc.id)?.endsOn
  const formatDate = useFormatDate()

  // ---- Save to my Google Drive: the saved document, as PDF, into the SenedDesk folder ----
  const google = useGoogleConnection().data
  const [drivePending, setDrivePending] = useState(false)
  const handleSaveToDrive = useCallback(async (): Promise<void> => {
    setExportError(null)
    if (!google.connected) {
      setExportError(t('google.error.notConnected'))
      return
    }
    if (!(await editor.flush())) {
      setExportError(t('editor.exportNeedsSave'))
      return
    }
    setDrivePending(true)
    try {
      await saveToDrive(doc.id, 'pdf')
      toast.push(t('google.drive.saved'), { variant: 'success' })
    } catch (error) {
      setExportError(t(googleErrorKey(error instanceof GoogleError ? error.reason : 'failed')))
    } finally {
      setDrivePending(false)
    }
  }, [doc.id, editor, google.connected, t, toast])

  const handleOutlineSelect = useCallback((blockId: string): void => {
    document
      .querySelector<HTMLElement>(`[data-block-id="${blockId}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    focusEditable(findEditable(document, { blockId }), 'end')
  }, [])

  const blockLabels = useMemo<BlockLabels>(
    () => ({
      signatureCaption: tDoc('editor.signatureCaption'),
      printName: tDoc('editor.printName'),
      date: tDoc('editor.dateLabel'),
      pageBreak: tDoc('editor.pageBreakLabel'),
      emptyText: tDoc('editor.emptyBlockHint'),
      tableHint: tDoc('editor.tableHint'),
      bilingualPlaceholder: tDoc('editor.bilingualPlaceholder'),
      sideMenu: t('editor.side.menu'),
      sideChooseText: t('editor.side.chooseText'),
      sideChooseImage: t('editor.side.chooseImage'),
      sideRemoveBox: t('editor.side.removeBox'),
      sideAddBox: t('editor.side.addBox'),
      sideReplaceImage: t('editor.side.replaceImage'),
      sideRemoveImage: t('editor.side.removeImage'),
      sideWidthGroup: t('editor.side.widthGroup'),
      photo: tDoc('editor.photoBox.caption'),
    }),
    [t, tDoc],
  )

  const formatCallbacks = useMemo<FormatPanelCallbacks>(
    () => ({
      onSetFont: (font) => {
        if (!lookIsLocked) updateModel((current) => setDocumentFont(current, font))
      },
      onSetFontSize: (size) => {
        if (!lookIsLocked) updateModel((current) => setDocumentFontSize(current, size))
      },
      onInlineCommand: (command) => handleInlineCommand(command),
      onSetAlign: (align: TextAlign) => {
        if (activeRef) updateModel((current) => setAlignment(current, activeRef.blockId, align))
      },
      onSetSpacing: (spacing: ParagraphSpacing) => {
        if (activeRef) updateModel((current) => setSpacing(current, activeRef.blockId, spacing))
      },
      onSetHeadingLevel: (level) => {
        if (!activeRef) return
        if (level === null) {
          updateModel((current) =>
            updateBlock(current, activeRef.blockId, (block) =>
              block.type === 'heading'
                ? {
                    id: block.id,
                    type: 'paragraph',
                    html: block.html,
                    align: block.align,
                    indent: 0,
                    spacing: 'normal' as ParagraphSpacing,
                  }
                : block,
            ),
          )
          return
        }
        updateModel((current) =>
          updateBlock(current, activeRef.blockId, (block) => {
            if (block.type === 'heading') return { ...block, level }
            if (block.type === 'paragraph') {
              return { id: block.id, type: 'heading', level, html: block.html, align: block.align }
            }
            return block
          }),
        )
      },
      onToggleList: (ordered) => {
        if (activeRef) applyOp((current) => toggleList(current, activeRef.blockId, ordered), 'end')
      },
      onIndent: (delta) => {
        if (activeRef) api.indentAt(activeRef, delta)
      },
      onMoveBlock: (delta) => {
        if (activeRef) updateModel((current) => moveBlock(current, activeRef.blockId, delta))
      },
      onDeleteBlock: () => {
        if (!activeRef) return
        const result = removeBlock(model, activeRef.blockId)
        updateModel(() => result.model)
        if (result.focusId) queueFocus({ blockId: result.focusId }, 'end')
      },
      onInsertTable: () => insertAfterActive(() => createTable(2, 2, true)),
      onInsertSignature: () =>
        insertAfterActive(() => createSignature([tDoc('editor.signatureCaption')])),
      onInsertPageBreak: () => insertAfterActive(() => createPageBreak()),
      onInsertImage: (file) => handleInsertImage(file),
      onOpenInsertImage: () => setImageDialogOpen(true),
      onUpdateImage: (patch) => {
        if (activeRef) updateModel((current) => updateImage(current, activeRef.blockId, patch))
      },
      onAddTableRows: (count) => {
        if (!activeRef) return
        updateModel((current) =>
          count === 1
            ? addTableRow(current, activeRef.blockId)
            : removeTableRow(current, activeRef.blockId),
        )
      },
      onAddTableColumns: (count) => {
        if (!activeRef) return
        updateModel((current) =>
          count === 1
            ? addTableColumn(current, activeRef.blockId)
            : removeTableColumn(current, activeRef.blockId),
        )
      },
      onToggleTableHeader: () => {
        if (!activeRef) return
        const block = model.blocks.find((b) => b.id === activeRef.blockId)
        if (block?.type === 'table') {
          updateModel((current) =>
            setTableHeaderRow(current, activeRef.blockId, !block.headerRow),
          )
        }
      },
      onAddSignatureParty: () => {
        if (activeRef) updateModel((current) => addSignatureParty(current, activeRef.blockId))
      },
      onRemoveSignatureParty: (partyId) => {
        if (activeRef) {
          updateModel((current) => removeSignatureParty(current, activeRef.blockId, partyId))
        }
      },
      onOpenPartyImage: (partyId) => {
        if (!activeRef) return
        const block = model.blocks.find((candidate) => candidate.id === activeRef.blockId)
        const party = block?.type === 'signature' ? block.parties.find((candidate) => candidate.id === partyId) : undefined
        if (!party) return
        setImageTarget({ blockId: activeRef.blockId, partyId, partyLabel: inlineHtmlToText(party.label).trim() || tDoc('editor.signatureCaption') })
        setImageDialogOpen(true)
      },
      onRemovePartyMark: (partyId, slot) => {
        if (activeRef) updateModel((current) => setPartyMark(current, activeRef.blockId, partyId, slot, null))
      },
      onSetPhotoBox: (box) => {
        if (activeRef) updateModel((current) => setPhotoBox(current, activeRef.blockId, box))
      },
      onPickPhotoBoxFile: (file) => {
        if (activeRef) handlePhotoBoxFile(activeRef.blockId, file)
      },
      onSetOrientation: (orientation) =>
        updateModel((current) => setPageOrientation(current, orientation)),
      onUpdateMargins: (patch) => updateModel((current) => setMargins(current, patch)),
      onUpdatePageSetup: (patch) => updateModel((current) => updatePageSetup(current, patch)),
      onApplyPreset: (preset) => updateModel((current) => applyDocumentPreset(current, preset)),
      onUpdateBlockHtml: (blockId, html) =>
        updateModel((current) =>
          updateBlock(
            current,
            blockId,
            (block) =>
              block.type === 'paragraph' || block.type === 'heading' ? { ...block, html } : block,
          ),
        ),
      onToggleBilingual: () =>
        updateModel((current) => setBilingualMode(current, !current.page.bilingual)),
      onRemoveEmptySideBoxes: () => updateModel((current) => removeEmptySideBoxes(current)),
      onUpdateSecondaryHtml: (blockId, html) =>
        updateModel((current) => updateSecondaryText(current, blockId, html)),
    }),
    [
      activeRef,
      api,
      applyOp,
      handleInlineCommand,
      handleInsertImage,
      handlePhotoBoxFile,
      insertAfterActive,
      lookIsLocked,
      model,
      queueFocus,
      tDoc,
      updateModel,
    ],
  )

  // ---- Gaps still to fill ("[payment deadline]") ----
  const workspaceRef = useRef<HTMLDivElement>(null)
  // When the caret leaves a paragraph: numbers in its Arabic text go back to typed order.
  const { tidyAfterTyping } = editor
  useEffect(() => {
    const root = workspaceRef.current
    if (!root) return
    let timer = 0
    const onFocusOut = (event: FocusEvent): void => {
      if (!(event.target instanceof HTMLElement) || !event.target.isContentEditable) return
      window.clearTimeout(timer)
      // After the focus has moved, so the block the caret went to is the one left alone.
      timer = window.setTimeout(tidyAfterTyping, 0)
    }
    root.addEventListener('focusout', onFocusOut)
    return () => {
      window.clearTimeout(timer)
      root.removeEventListener('focusout', onFocusOut)
    }
  }, [tidyAfterTyping])

  const gapsEnabled = !previewMode && !pageLocked
  const gaps = useGaps(workspaceRef, gapsEnabled)
  const gapCount = useMemo(() => (gapsEnabled ? countGaps(model) : 0), [gapsEnabled, model])

  // ---- the way to paper: one next step ----
  const showsPath = !doc.isTemplate && doc.access !== 'view' && doc.kind !== 'design'
  const fieldsRef = useRef<GuidedFieldsHandle>(null)
  const missing = missingAnswers(template?.questions ?? [], editor.answers).length
  const pathStep = finishStep({ hasContent, missing, checked: finishChecked })
  const handleNextStep = (): void => {
    if (pathStep === 'check' && gapCount > 0) gaps.next()
    else if (pathStep === 'check' || pathStep === 'print') void openFinish()
    else if (!fieldsRef.current?.generate()) {
      // Shown before the field is focused, within the same tap: a phone then brings up its keyboard.
      flushSync(() => {
        setLeftOpen(true)
        if (compact) setRightOpen(false)
      })
      fieldsRef.current?.showFirstProblem()
    }
  }
  const handleFillGap = useCallback(
    (value: string, all: boolean): void => {
      const gap = gaps.active
      if (!gap) return
      const before = countGaps(model)
      const next = fillGap(model, gap.gap, value, all ? undefined : gap.target)
      if (next === model) return
      gaps.filled(gap)
      updateModel(() => next)
      if (countGaps(next) === 0 && before > 0) {
        gaps.close()
        toast.push(t('editor.gaps.done'), { variant: 'success' })
      }
    },
    [gaps, model, t, toast, updateModel],
  )

  const workspaceClass = [
    'editor-workspace',
    leftOpen ? 'editor-workspace--left-open' : null,
    rightOpen ? 'editor-workspace--right-open' : null,
    showsPath ? 'editor-workspace--path' : null,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={workspaceClass} ref={workspaceRef}>
      <EditorToolbar
        title={editor.title}
        onTitleChange={editor.setTitle}
        status={editor.status}
        previewMode={previewMode}
        languageLabel={
          LANGUAGES[editor.language as keyof typeof LANGUAGES]?.nativeName ??
          editor.language.toUpperCase()
        }
        onTogglePreview={() => setPreviewMode((current) => !current)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={editor.canUndo && !generationPending}
        canRedo={editor.canRedo && !generationPending}
        onSave={() => void editor.save()}
        onShowHistory={() => setHistoryOpen(true)}
        onChooseStyle={() => setStyleOpen(true)}
        onOpenClauses={doc.access === 'view' || doc.kind === 'design' ? undefined : handleOpenClauses}
        onMakeCopies={doc.access === 'view' || doc.kind === 'design' ? undefined : () => setCopiesOpen(true)}
        onReloadLatest={() => void editor.reloadLatest()}
        onOverwrite={() => void editor.overwrite()}
        onPrint={() => void handlePrint()}
        quietPrint={showsPath}
        onSaveAsTemplate={doc.isTemplate || doc.access === 'view' ? undefined : () => setTemplateName(editor.title)}
        onSendToTelegram={() => void handleSendToTelegram()}
        onSaveToDrive={google.allowed && doc.access !== 'view' && doc.kind !== 'design' ? () => void handleSaveToDrive() : undefined}
        onMakeFinal={doc.isTemplate || doc.access === 'view' || doc.kind === 'design' ? undefined : () => setFinalOpen(true)}
        onEndDate={canEnd ? () => setEndDateOpen(true) : undefined}
        endDate={endsOn ? formatDate(toLocalDate(endsOn)) : undefined}
        onSendForReview={doc.isTemplate || doc.access === 'view' || doc.kind === 'design' ? undefined : () => setReviewOpen(true)}
        onDictate={pageLocked || previewMode || doc.access === 'view' ? undefined : handleDictate}
        dictating={dictation.state.phase !== 'idle' && dictationFor === 'page'}
        gaps={
          gapCount > 0
            ? {
                count: gapCount,
                label: gapCount === 1 ? t('editor.gaps.countOne') : t('editor.gaps.count', { count: String(gapCount) }),
                title: t('editor.gaps.countTitle'),
                onNext: gaps.next,
              }
            : undefined
        }
        onExportServerPdf={() => void handleExportServer('pdf')}
        onExportServerDocx={() => void handleExportServer('docx')}
        exportPending={exportMutation.isPending || drivePending}
        exportError={exportError}
        leftPanelOpen={leftOpen}
        rightPanelOpen={rightOpen}
        rightPanelTab={rightTab}
        assistantUnread={assistant.unread}
        onToggleLeftPanel={toggleLeft}
        onToggleRightTab={toggleRightTab}
        onBack={onBack}
        onImportFile={handleImportFile}
        onApplyTelegramData={handleApplyTelegramData}
        onAppendToCanvas={handleAppendToCanvas}
        onAppendToPrompt={handleAppendToPrompt}
        onInsertImage={handleInsertVaultImage}
        documentId={doc.id}
      />

      {showsPath ? (
        <FinishBar
          step={pathStep}
          missing={template?.questions.length ? missing : 0}
          gaps={gapCount}
          writing={pageLocked}
          failed={jobData?.status === 'failed'}
          onNext={handleNextStep}
          onPrintOrShare={() => void openFinish()}
        />
      ) : null}

      {editor.recovered ? (
        <div className="editor-recovered" role="status">
          {t('editor.recovered')}
        </div>
      ) : doc.isTemplate && onOpenDocument ? (
        <div className="editor-recovered editor-template-banner" role="status" data-testid="editor-template-banner">
          <span>{t('editor.templateBanner')}</span>
          <Button variant="secondary" size="sm" loading={duplicateMutation.isPending} onClick={() => void startFromTemplate()} data-testid="editor-template-start">
            {t('editor.templateBannerStart')}
          </Button>
        </div>
      ) : canEnd && onOpenDocument ? (
        <EndDateBar
          document={{ id: doc.id, title: editor.title }}
          onChangeDate={() => setEndDateOpen(true)}
          onOpenDocument={onOpenDocument}
          beforeRenew={() => editor.saveAll()}
          className="editor-recovered"
        />
      ) : null}

      <aside className="editor-side editor-side--left" aria-hidden={!leftOpen}>
        <div className="editor-side__sheet-bar">
          <span className="editor-side__sheet-title">{t('editor.panelFields')}</span>
          <button type="button" className="editor-side__sheet-close" onClick={closePanels}>
            <XIcon size={16} />
            <span>{t('editor.mobile.backToPage')}</span>
          </button>
        </div>
        <GuidedFieldsPanel
          ref={fieldsRef}
          template={template ?? null}
          answers={editor.answers}
          onAnswerChange={editor.setAnswer}
          language={editor.language}
          onLanguageChange={editor.setLanguage}
          hasContent={hasContent}
          generationPending={generationPending}
          generationFailed={jobData?.status === 'failed'}
          onGenerate={(answers) => void handleGenerate(answers)}
          outline={outline}
          onOutlineSelect={handleOutlineSelect}
          onNewCustomer={onNewCustomer ? () => void handleNewCustomer() : undefined}
          documentId={doc.id}
          onReplaceInDocument={(oldText, newText) => {
            editor.breakUndoGroup()
            updateModel((current) => fillGap(current, oldText, newText))
            editor.breakUndoGroup()
          }}
        >
        {telegramMedia ? (
          <div className="telegram-media-tray" data-testid="telegram-media-tray">
            <div className="telegram-media-tray__header">
              <span className="telegram-media-tray__title">
                {t('documents.telegramImageReceived')}
              </span>
              {telegramMedia.kind ? (
                <span className="telegram-media-tray__badge">
                  {telegramMedia.kind === 'id_card'
                    ? t('telegramFiles.idCardBadge')
                    : telegramMedia.kind === 'document_text'
                      ? t('telegramFiles.documentBadge')
                      : t('telegramFiles.mediaBadge')}
                </span>
              ) : null}
            </div>
            <img
              src={telegramMedia.url}
              alt={telegramMedia.caption || 'Telegram Attachment'}
              className="telegram-media-tray__thumbnail"
              data-testid="telegram-media-thumbnail"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleInsertTelegramImage()}
              data-testid="insert-telegram-image-button"
            >
              {t('editor.insertTelegramImage')}
            </Button>
          </div>
        ) : null}
        {model.page.bilingual ? (
          <BilingualFillPanel
            block={activeBlock}
            documentLanguage={editor.language}
            templateId={doc.templateId ?? template?.id ?? undefined}
            onApplySecondary={(blockId, html) =>
              updateModel((current) => updateSecondaryText(current, blockId, html))
            }
          />
        ) : null}
        {/* Nothing to jump to yet: nothing between the questions and Generate. */}
        {outline.length > 0 ? <SectionsOutline outline={outline} onSelect={handleOutlineSelect} /> : null}
        </GuidedFieldsPanel>
      </aside>

      {/* Mounted only while open: nothing is loaded, and none of its text is on the page, before it is asked for. */}
      {imageDialogOpen ? (
        <InsertImageDialog
          open
          onClose={() => {
            setImageDialogOpen(false)
            setImageTarget(null)
          }}
          onPickFile={(file, slot) => (imageTarget && slot ? handleSignatureLineFile(imageTarget, slot, file) : handleInsertImage(file))}
          onOpenTelegram={doc.access === 'view' ? undefined : () => setTelegramImagesOpen(true)}
          onInsertImage={(dataUrl, name, kind) =>
            void (imageTarget
              ? // A saved signature goes on the line; anything else over it, as a stamp.
                placeOnSignatureLine(imageTarget, kind === 'signature' ? 'signature' : 'stamp', dataUrl, name)
              : handleInsertSavedImage(dataUrl, name, kind))
          }
          documentId={doc.id}
          organization={organizationProfile}
          target={imageTarget ? { partyLabel: imageTarget.partyLabel } : undefined}
          onInsertGenerated={isBook && doc.access !== 'view' ? handleInsertGenerated : undefined}
        />
      ) : null}
      {endDateOpen ? <EndDateDialog documentId={doc.id} onClose={() => setEndDateOpen(false)} /> : null}
      {finishOpen ? (
        <FinishDialog
          onClose={() => setFinishOpen(false)}
          check={finishChecking ? 'checking' : (finishCheck?.result ?? 'failed')}
          onReview={reviewFinishProblems}
          onPrint={() => {
            // Closed first, so the browser prints the page and not the window over it.
            setFinishOpen(false)
            void handlePrint()
          }}
          onPdf={() => void handleExportServer('pdf')}
          onWord={() => void handleExportServer('docx')}
          onTelegram={() => void handleSendToTelegram().then((sent) => sent && setFinishOpen(false))}
          onMakeFinal={() => {
            setFinishOpen(false)
            setFinalOpen(true)
          }}
          exportPending={exportMutation.isPending || drivePending}
          exportError={exportError}
        />
      ) : null}
      {finalOpen ? (
        <MakeFinalDialog
          open
          onClose={() => setFinalOpen(false)}
          onConfirm={handleMakeFinal}
          onReview={reviewFinalProblems}
          personal={isPersonalDocument(template?.documentTypeId, template?.category)}
        />
      ) : null}
      {telegramImagesOpen ? (
        <EditorTelegramVaultDrawer
          isOpen
          renderTrigger={false}
          onClose={() => setTelegramImagesOpen(false)}
          onInsertImage={(imageDataUrl, caption) => {
            void handleInsertVaultImage(imageDataUrl, caption)
            setTelegramImagesOpen(false)
          }}
        />
      ) : null}

      <StylePickerDialog
        open={styleOpen}
        onClose={() => setStyleOpen(false)}
        current={documentStyleId(editor.model)}
        suggested={template ? [templateStyle(template)].filter((id) => id !== 'standard') : suggestedStyles(undefined)}
        letterheadIncomplete={
          !organizationProfile?.logoMediaId ||
          !organizationProfile.letterhead.headerLines.some((line) => line.trim())
        }
        locked={lookIsLocked}
        onChoose={(id) => {
          if (lookIsLocked) return
          editor.updateModel((current) => applyDocumentStyle(current, id, organizationProfile))
          toast.push(t('styles.applied'))
        }}
        graphicDesign={
          designLink && linkedDesign
            ? {
                designId: designLink.designId,
                name: t(linkedDesign.titleKey),
                title: [t(linkedDesign.titleKey), editor.title].filter(Boolean).join(' — '),
                fields: () => designLink.fill(editor.answers),
                beforeOpen: async () => {
                  if (await editor.saveAll()) return true
                  toast.push(t('styles.design.saveFirst'), { variant: 'error' })
                  return false
                },
              }
            : undefined
        }
      />

      <VersionHistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        documentId={doc.id}
        currentVersion={editor.savedVersion}
        currentModel={model}
        beforeRestore={async () => {
          if (!(await editor.saveAll())) throw new Error('unsaved')
        }}
        onRestored={(restored, version) => {
          editor.adoptSnapshot(restored)
          queryClient.setQueryData(queryKeys.documents.detail(restored.id), restored)
          toast.push(t('history.restored', { version: String(version) }), { variant: 'success' })
        }}
        onFailed={(reason) => toast.push(t(reason === 'save' ? 'history.saveFirst' : 'history.restoreFailed'), { variant: 'error' })}
      />

      <A4PagesCanvas
        model={streamPreview?.model ?? model}
        editable={!previewMode && !pageLocked}
        lockedNotice={pageLocked ? t('editor.generatingLocked') : undefined}
        activeBlockId={activeRef?.blockId ?? null}
        api={api}
        blockLabels={blockLabels}
        draftMark={model.page.draft ? tDoc('editor.draftMark') : undefined}
        formatPageLabel={(current, total) =>
          total === null
            ? tDoc('editor.pageOnly', { current: String(current) })
            : tDoc('editor.pageOf', { current: String(current), total: String(total) })
        }
        pageNumbers={
          previewMode || pageLocked
            ? undefined
            : {
                onUpdatePageSetup: (patch) => updateModel((current) => updatePageSetup(current, patch)),
                labels: {
                  numbers: t('editor.pageNumbersShort'),
                  startAt: t('editor.pageNumberStart'),
                  automaticHint: t('editor.pageNumbersAutoHint'),
                  startAria: t('editor.pageNumberStartAria'),
                },
              }
        }
        pageAriaLabel={t('editor.pageAriaLabel')}
        zoomLabel={t('editor.zoomLabel')}
        fitLabel={t('editor.zoomFit')}
        pagesLabel={(count) =>
          count === 1 ? t('editor.pagesCountOne') : t('editor.pagesCount', { count: String(count) })
        }
        focusRef={focusRef}
        onPagesChange={setPages}
        blockTones={streamPreview?.tones}
        streamTailId={streamPreview?.tailId ?? null}
        askAi={askAiLabels}
        branding={previewMode || pageLocked ? undefined : { label: t('look.brandingLabel'), buttons: brandingButtons }}
        tip={
          blockTipVisible
            ? { text: t('editor.tipBlocks'), dismissLabel: t('editor.tipDismiss'), onDismiss: dismissBlockTip, highlightBlockId: tipBlockId }
            : undefined
        }
      />

      <aside className="editor-side editor-side--right" aria-hidden={!rightOpen}>
        <div className="editor-side__sheet-bar">
          <span className="editor-side__sheet-title">
            {rightTab === 'assistant' ? t('assistant.tabAssistant') : t('assistant.tabFormat')}
          </span>
          <button type="button" className="editor-side__sheet-close" onClick={closePanels}>
            <XIcon size={16} />
            <span>{t('editor.mobile.backToPage')}</span>
          </button>
        </div>
        <div className="editor-side-tabs" role="tablist" aria-label={t('assistant.tabsLabel')}>
          <button
            type="button"
            role="tab"
            id="editor-tab-assistant"
            aria-selected={rightTab === 'assistant'}
            aria-controls="editor-tabpanel-assistant"
            className="editor-side-tabs__tab"
            onClick={() => setRightTab('assistant')}
            data-testid="editor-tab-assistant"
          >
            {t('assistant.tabAssistant')}
            {assistant.unread > 0 && rightTab !== 'assistant' ? (
              <span className="editor-side-tabs__badge" aria-label={t('assistant.unread', { count: String(assistant.unread) })}>
                {assistant.unread}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            id="editor-tab-format"
            aria-selected={rightTab === 'format'}
            aria-controls="editor-tabpanel-format"
            className="editor-side-tabs__tab"
            onClick={() => setRightTab('format')}
            data-testid="editor-tab-format"
          >
            {t('assistant.tabFormat')}
          </button>
        </div>
        {rightTab === 'assistant' ? (
          <div role="tabpanel" id="editor-tabpanel-assistant" aria-labelledby="editor-tab-assistant" className="editor-side-tabpanel editor-side-tabpanel--assistant">
            <AssistantPanel
              assistant={assistant}
              selectedText={selectedText}
              scope={assistantScope}
              onScopeChange={handleScopeChange}
              pageNumber={cursorPage >= 0 ? cursorPage + 1 : null}
              saveStatus={editor.status}
              lastSavedAt={editor.lastSavedAt}
              questionLabels={questionLabels}
              onShowBlock={handleShowBlock}
              bilingual={Boolean(model.page.bilingual)}
              onDictate={handleDictateToAssistant}
              dictating={dictation.state.phase !== 'idle' && dictationFor === 'assistant'}
              dictatedText={dictatedForAssistant}
              documentType={template?.documentTypeId ?? template?.id ?? doc.templateId}
              allowance={
                usage.data?.dailyQuotaLimit !== undefined && usage.data?.creditsUsedToday !== undefined
                  ? { used: usage.data.creditsUsedToday, limit: usage.data.dailyQuotaLimit }
                  : null
              }
            />
          </div>
        ) : (
          <div role="tabpanel" id="editor-tabpanel-format" aria-labelledby="editor-tab-format" className="editor-side-tabpanel">
            <FormatPanel
              model={model}
              activeBlock={activeBlock}
              ethiopicSupport={ethiopicSupport}
              imageError={imageError}
              callbacks={formatCallbacks}
              lookLocked={lookIsLocked}
            />
          </div>
        )}
      </aside>

      {compact && (leftOpen || rightOpen) ? (
        <div className="editor-scrim" onClick={closePanels} aria-hidden="true" />
      ) : null}

      <nav className="editor-mobile-bar" aria-label={t('editor.mobile.bar')}>
        <button
          type="button"
          className="editor-mobile-bar__btn"
          aria-pressed={leftOpen}
          onClick={toggleLeft}
        >
          <PanelLeftIcon size={20} />
          <span>{t('editor.mobile.fields')}</span>
        </button>
        <button
          type="button"
          className="editor-mobile-bar__btn"
          aria-pressed={!leftOpen && !rightOpen}
          onClick={closePanels}
        >
          <DocumentIcon size={20} />
          <span>{t('editor.mobile.page')}</span>
        </button>
        <button
          type="button"
          className="editor-mobile-bar__btn"
          aria-pressed={rightOpen && rightTab === 'assistant'}
          onClick={() => toggleRightTab('assistant')}
        >
          <ChatIcon size={20} />
          <span>{t('assistant.tabAssistant')}</span>
          {assistant.unread > 0 && !(rightOpen && rightTab === 'assistant') ? (
            <span className="editor-mobile-bar__badge">{assistant.unread}</span>
          ) : null}
        </button>
        <button
          type="button"
          className="editor-mobile-bar__btn"
          aria-pressed={rightOpen && rightTab === 'format'}
          onClick={() => toggleRightTab('format')}
        >
          <SlidersIcon size={20} />
          <span>{t('assistant.tabFormat')}</span>
        </button>
      </nav>

      <Dialog
        open={telegramLink !== null}
        onClose={() => setTelegramLink(null)}
        title={t('editor.sendTelegramTitle')}
        closeLabel={t('common.close')}
        width="sm"
      >
        <p className="editor-dialog__text">{t('editor.sendTelegramBody')}</p>
        {telegramLink ? (
          <div className="editor-telegram-send" data-testid="send-telegram-dialog">
            {/* Without the code, the button below still opens Telegram. */}
            <ErrorBoundary fallback={null}>
              <Suspense fallback={null}>
                <TelegramQrCode value={telegramLink} label={t('editor.sendTelegramQr')} />
              </Suspense>
            </ErrorBoundary>
            <a className="btn btn--primary btn--md" href={telegramLink} target="_blank" rel="noopener noreferrer" data-testid="send-telegram-open">
              {t('editor.sendTelegramOpen')}
            </a>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={templateName !== null}
        onClose={() => setTemplateName(null)}
        title={t('editor.saveAsTemplate')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTemplateName(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              loading={saveTemplateMutation.isPending}
              disabled={!templateName?.trim()}
              onClick={() => void saveAsTemplate()}
              data-testid="save-template-confirm"
            >
              {t('editor.saveTemplate.save')}
            </Button>
          </>
        }
      >
        <p className="editor-dialog__text">{t('editor.saveTemplate.body')}</p>
        <Input
          id="save-template-name"
          label={t('editor.saveTemplate.name')}
          value={templateName ?? ''}
          maxLength={200}
          onChange={(event) => setTemplateName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void saveAsTemplate()
          }}
          data-testid="save-template-name"
        />
      </Dialog>

      {askLetterhead ? (
        <RequestDialog
          open
          onClose={() => setAskLetterhead(null)}
          collection="customer"
          canSeeSensitive={false}
          record={askLetterhead}
          letterhead
        />
      ) : null}

      <Dialog
        open={letterheadAsk}
        onClose={() => setLetterheadAsk(false)}
        title={t('look.printAskTitle')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setLetterheadAsk(false)
                void handlePrint({ skipLetterhead: true })
              }}
              data-testid="letterhead-ask-without"
            >
              {t('look.printWithout')}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setLetterheadAsk(false)
                updateModel((current) => toggleBranding(current, 'letterhead', lookContext))
                // Let the letterhead render before the page is checked and printed.
                window.setTimeout(() => void handlePrint({ skipLetterhead: true }), 80)
              }}
              data-testid="letterhead-ask-add"
            >
              {t('look.printAdd')}
            </Button>
          </>
        }
      >
        <p data-testid="letterhead-ask">{t('look.printAskBody', { name: organizationProfile?.name ?? '' })}</p>
      </Dialog>

      <Dialog
        open={printCheck !== null}
        onClose={() => setPrintCheck(null)}
        title={t('check.print.title')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="primary" onClick={reviewPrintProblems} data-testid="print-check-review">
              {t('check.print.review')}
            </Button>
            <Button variant="secondary" onClick={printAnyway} data-testid="print-check-anyway">
              {t('check.print.anyway')}
            </Button>
          </>
        }
      >
        {printCheck ? (
          <div data-testid="print-check-dialog">
            <p>
              {t(printCheck.issues.filter(isPrintProblem).length === 1 ? 'check.print.bodyOne' : 'check.print.body', {
                errors: String(printCheck.issues.filter(isPrintProblem).length),
              })}
            </p>
            <ul className="print-check__list">
              {printCheck.issues
                .filter(isPrintProblem)
                .slice(0, PRINT_CHECK_LISTED)
                .map((issue) => (
                  <li key={issue.id}>{issueText(issue)}</li>
                ))}
            </ul>
            {printCheck.issues.filter(isPrintProblem).length > PRINT_CHECK_LISTED ? (
              <p>{t('check.print.more', { count: String(printCheck.issues.filter(isPrintProblem).length - PRINT_CHECK_LISTED) })}</p>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      <BulkCopiesDialog
        open={copiesOpen}
        onClose={() => setCopiesOpen(false)}
        model={model}
        title={editor.title}
        language={editor.language}
        templateId={doc.templateId}
      />

      <ClauseLibraryDialog
        open={clausesOpen}
        onClose={() => setClausesOpen(false)}
        language={editor.language}
        draftText={clauseDraft}
        canInsert={!pageLocked && !previewMode}
        onInsert={handleInsertClause}
      />

      <SendForReviewDialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        documentId={doc.id}
        beforeCreate={() => editor.flush()}
        onWorkOn={(author, text) => {
          setReviewOpen(false)
          openAssistant()
          // The whole document: the comment may be about any part of it. The message stays within the API's 2,000 characters.
          void assistant.send(t('reviews.workOnMessage', { name: author, text: text.slice(0, 1600) }), { scope: 'document' })
        }}
      />

      <DictationPanel
        state={dictation.state}
        onStop={dictation.stop}
        onCancel={() => {
          dictationTargetRef.current = null
          dictation.cancel()
        }}
        onRetry={() => void dictation.start()}
        onTextChange={dictation.setText}
        onInsert={
          dictationFor === 'assistant'
            ? (text) => {
                dictation.cancel()
                const clean = text.trim()
                if (clean) setDictatedForAssistant({ id: Date.now(), text: clean })
              }
            : handleInsertDictation
        }
        insertLabel={dictationFor === 'assistant' ? t('dictation.useInMessage') : undefined}
      />

      {gaps.active ? (
        <GapFillBox
          gap={gaps.active}
          count={countGap(model, gaps.active.gap)}
          labels={{
            title: t('editor.gaps.title'),
            allPlaces: (count) => t('editor.gaps.allPlaces', { count: String(count) }),
            fill: t('editor.gaps.fill'),
            skip: t('editor.gaps.skip'),
            close: t('editor.gaps.close'),
            hint: t('editor.gaps.hint'),
            useSuggestion: t('editor.gaps.useSuggestion'),
          }}
          suggest={(label, value) => getSmartSuggestion({ label }, value, editor.language)?.formatted ?? null}
          onFill={handleFillGap}
          onSkip={(step) => (step === 1 ? gaps.next() : gaps.previous())}
          onClose={gaps.close}
        />
      ) : null}
    </div>
  )
}





