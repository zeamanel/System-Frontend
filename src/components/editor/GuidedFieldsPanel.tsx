import './GuidedFieldsPanel.css'
import { QuestionLabel } from '../questions/QuestionLabel'

import { forwardRef, useState, useEffect, useCallback, useImperativeHandle, useMemo, useRef } from 'react'
import { useI18n } from '../../i18n'
import { DOCUMENT_LANGUAGES, LANGUAGES } from '../../lib/languages'
import { detectSmartFieldKind, getSmartSuggestion } from '../../lib/ethiopian/smart-field'
import { clearSavedAnswers, getSavedSuggestionsForField } from '../../lib/saved-answers/party-memory'
import { listTelegramMediaVault, type TelegramVaultProfile } from '../../lib/api'
import { DatePicker, SmartSuggestionChip } from '../smart-fields'
import { RecentAnswerChips } from '../saved-answers'
import { useOrganization } from '../../hooks/use-organization'
import { SavedCustomers, SaveCustomerButton } from '../customers'
import { DocumentsField } from './DocumentsField'
import { FillFromData } from '../data/FillFromData'
import { LinkedRecords } from '../data/LinkedRecords'
import { customerTargets, type FieldFill } from '../../lib/customers/fill'
import { organizationSuggestionsForField } from '../../lib/organization/autofill'
import type { TemplateDetail, TemplateQuestion } from '../../lib/repositories'
import type { OutlineEntry } from '../../lib/editor/model'
import { Badge, Button, Input, Select, Spinner, Textarea } from '../ui'
import { QuestionSelect } from '../questions/QuestionSelect'
import { isSelectQuestion } from '../questions/select-question'
import { AlertIcon, PaperclipIcon, SparkIcon } from '../icons'
import { AiNotice } from '../layout/AiNotice'
import { FieldFileFillDialog } from './FieldFileFillDialog'
import { FileUploadField } from '../file-upload/FileUploadField'
import { uploadNameKey } from '../file-upload/upload-name'
import { MAX_TRANSLATION_CHARS } from '../../lib/field-fill/client'
import { ADDITIONAL_INSTRUCTIONS_FIELD_ID, missingAnswers } from '../../lib/editor/finish-path'
import { getPendingCustomer } from '../../lib/customers/pending'

export { ADDITIONAL_INSTRUCTIONS_FIELD_ID }

/** What the finish bar asks of the panel: the same as pressing Generate here. */
export interface GuidedFieldsHandle {
  /** Starts the draft; false when answers are missing (they are marked). */
  generate: () => boolean
  /** Brings the first field that stops the draft into view, ready to type in. */
  showFirstProblem: () => void
}

export interface GuidedFieldsPanelProps {
  template: TemplateDetail | null | undefined
  answers: Record<string, string>
  onAnswerChange: (questionId: string, value: string) => void
  language: string
  onLanguageChange: (language: string) => void
  hasContent: boolean
  generationPending: boolean
  generationFailed: boolean
  onGenerate: (answers: Record<string, string>) => void
  outline: OutlineEntry[]
  onOutlineSelect: (blockId: string) => void
  /**
   * "New customer": starts a fresh document for the next walk-in customer.
   * The open document is never modified (its saved answers stay intact).
   */
  onNewCustomer?: () => void
  /** The open document (links a customer used or saved here to it). */
  /** Writes a new value in place of an old one in the document's text (refreshing from a record). */
  onReplaceInDocument?: (oldText: string, newText: string) => void
  documentId?: string
  children?: React.ReactNode
}

export function isPartyFieldKey(key: string): boolean {
  if (!key) return false
  const k = key.toLowerCase().trim()
  if (
    k.includes('bank_name') ||
    k.includes('file_name') ||
    k.includes('document_name') ||
    k.includes('project_name') ||
    k.includes('property_') ||
    k.includes('business_purpose') ||
    k.includes('scope') ||
    k.includes('purpose') ||
    k.includes('duration') ||
    k.includes('date') ||
    k.includes('terms')
  ) {
    return false
  }
  return (
    k.includes('party') ||
    k.includes('lessor') ||
    k.includes('lessee') ||
    k.includes('landlord') ||
    k.includes('tenant') ||
    k.includes('buyer') ||
    k.includes('seller') ||
    k.includes('employer') ||
    k.includes('employee') ||
    k.includes('principal') ||
    k.includes('agent') ||
    k.includes('borrower') ||
    k.includes('lender') ||
    k.includes('guarantor') ||
    k.includes('applicant') ||
    k.includes('client') ||
    k.includes('contractor') ||
    k.includes('spousal') ||
    k.includes('partner') ||
    k.includes('witness') ||
    k === 'full_name' ||
    k === 'party_name'
  )
}

export interface BoundTelegramProfile {
  fieldKey: string
  roleLabel: string
  slotIndex: number
  fullName: string
  idNumber?: string
  phone?: string
  address?: string
  qalId: string
  text?: string
}

export interface PartySlotState {
  name: string
  profile?: BoundTelegramProfile
}

function serializePartyContext(
  allSlots: Record<string, PartySlotState[]>,
  questions: TemplateQuestion[],
): string {
  const boundProfiles: BoundTelegramProfile[] = []
  for (const [key, slots] of Object.entries(allSlots)) {
    const q = questions.find((item) => (item.id === key || (item as { key?: string }).key === key))
    const roleLabel = q?.label ?? key
    slots.forEach((slot, idx) => {
      if (slot.profile && slot.profile.qalId) {
        boundProfiles.push({
          fieldKey: key,
          roleLabel,
          slotIndex: idx,
          fullName: slot.name || slot.profile.fullName || '',
          idNumber: slot.profile.idNumber,
          phone: slot.profile.phone,
          address: slot.profile.address,
          qalId: slot.profile.qalId,
          text: slot.profile.text,
        })
      }
    })
  }
  return boundProfiles.length > 0 ? JSON.stringify(boundProfiles) : ''
}

function isMultilineQuestion(question: { id: string; label: string; type?: string }): boolean {
  return (
    question.type === 'textarea' ||
    question.label.length > 35 ||
    /point|qualif|item|desc|experience|education|decision/i.test(question.id)
  )
}

/**
 * Left panel: guided document fields with independent scroll locking.
 * - Header: "DOCUMENT FIELDS" fixed at top with refresh profiles control
 * - Body: dynamic template input fields with inline Telegram ID mapping and co-party repeaters
 * - Footer: additional details/instructions, language selector, and actions pinned at bottom
 */
export const GuidedFieldsPanel = forwardRef<GuidedFieldsHandle, GuidedFieldsPanelProps>(function GuidedFieldsPanel({
  template,
  answers,
  onAnswerChange,
  language,
  onLanguageChange,
  hasContent,
  generationPending,
  generationFailed,
  onGenerate,
  onNewCustomer,
  documentId,
  onReplaceInDocument,
  children,
}, ref) {
  const { t } = useI18n()
  const organization = useOrganization()
  const [invalid, setInvalid] = useState<Record<string, boolean>>({})
  // "Fill from a file": shown on the field the user is in.
  const [focusedFieldId, setFocusedFieldId] = useState<string | null>(null)
  const [fillTarget, setFillTarget] = useState<{ id: string; label: string; apply: (value: string) => void } | null>(null)
  /** A file field whose file is being read (its text goes into the field it fills). */
  const [readTarget, setReadTarget] = useState<{ id: string; label: string; fills: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  // The ways to fill the fields from what is already saved: closed, so the questions come first.
  // A customer chosen on their own page is waiting in there to be filled in.
  const [fillOpen, setFillOpen] = useState(() => getPendingCustomer() !== null)
  const [telegramProfiles, setTelegramProfiles] = useState<TelegramVaultProfile[]>([])
  const [partySlots, setPartySlots] = useState<Record<string, PartySlotState[]>>({})

  const questions = useMemo(() => template?.questions ?? [], [template?.questions])
  const partyQuestions = useMemo(
    () =>
      questions.filter((q) =>
        isPartyFieldKey((q as { key?: string; id: string }).key ?? q.id),
      ),
    [questions],
  )
  const [addPartyMenuOpen, setAddPartyMenuOpen] = useState(false)
  const addPartyMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!addPartyMenuOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (
        addPartyMenuRef.current &&
        !addPartyMenuRef.current.contains(e.target as Node)
      ) {
        setAddPartyMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [addPartyMenuOpen])
  // The "fill from scanned ID" picker is only useful when an ID has been scanned.
  const hasScannedIds = telegramProfiles.length > 0
  const isPromptOnly = questions.length === 0
  const missingRequiredIds = missingAnswers(questions, answers)
  /** Marked by a refused Generate, until it is answered. */
  const showsRequired = (id: string): boolean => Boolean(invalid[id]) && missingRequiredIds.includes(id)
  /** Fields filled from an attached file (the text to translate): they have a length limit. */
  const fileFilledIds = new Set(questions.filter((q) => q.type === 'file' && q.fills).map((q) => q.fills as string))
  const tooLongIds = [...fileFilledIds].filter((id) => (answers[id] ?? '').trim().length > MAX_TRANSLATION_CHARS)

  const loadTelegramProfiles = useCallback(async () => {
    try {
      // Profiles only: the list without images.
      const list = await listTelegramMediaVault({ withoutImages: true })
      // Deduplicate profiles by qalId
      const dedupedMap = new Map<string, TelegramVaultProfile>()
      for (const item of list) {
        if (!item.qalId) continue
        if (!dedupedMap.has(item.qalId)) {
          dedupedMap.set(item.qalId, item)
        }
      }
      setTelegramProfiles(Array.from(dedupedMap.values()))
    } catch {
      // Graceful fallback
    }
  }, [])

  useEffect(() => {
    void loadTelegramProfiles()
  }, [loadTelegramProfiles])

  useEffect(() => {
    const handleCompleted = () => {
      void loadTelegramProfiles()
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('telegram-session-completed', handleCompleted)
      return () => {
        window.removeEventListener('telegram-session-completed', handleCompleted)
      }
    }
  }, [loadTelegramProfiles])

  const getSlots = (fieldKey: string, currentValue: string): PartySlotState[] => {
    if (partySlots[fieldKey] && partySlots[fieldKey].length > 0) {
      return partySlots[fieldKey]
    }
    return [{ name: currentValue || '' }]
  }

  const syncSlotsAndAnswers = (
    fieldKey: string,
    newSlots: PartySlotState[],
    _roleLabel: string,
  ) => {
    const updatedAll = { ...partySlots, [fieldKey]: newSlots }
    setPartySlots(updatedAll)

    // Combine primary and non-empty co-parties
    const names = newSlots.map((s) => s.name.trim()).filter(Boolean)
    const combined = names.join(', ')
    onAnswerChange(fieldKey, combined)

    // Serialize party context
    const serialized = serializePartyContext(updatedAll, questions)
    onAnswerChange('__party_context', serialized)
  }

  const handleTelegramSelect = (
    fieldKey: string,
    slotIdx: number,
    qalId: string,
    roleLabel: string,
    currentValue: string,
  ) => {
    const currentSlots = [...getSlots(fieldKey, currentValue)]
    while (currentSlots.length <= slotIdx) {
      currentSlots.push({ name: '' })
    }

    if (!qalId) {
      currentSlots[slotIdx] = {
        ...currentSlots[slotIdx],
        profile: undefined,
      }
      syncSlotsAndAnswers(fieldKey, currentSlots, roleLabel)
      return
    }

    const matched = telegramProfiles.find((p) => p.qalId === qalId)
    if (!matched) return

    const bound: BoundTelegramProfile = {
      fieldKey,
      roleLabel,
      slotIndex: slotIdx,
      fullName: matched.fullName || matched.accountLabel,
      idNumber: matched.idNumber,
      phone: matched.phone,
      address: matched.address,
      qalId: matched.qalId,
      text: matched.text,
    }

    currentSlots[slotIdx] = {
      name: bound.fullName,
      profile: bound,
    }

    syncSlotsAndAnswers(fieldKey, currentSlots, roleLabel)
  }

  const handleUnlinkTelegram = (
    fieldKey: string,
    slotIdx: number,
    roleLabel: string,
    currentValue: string,
  ) => {
    const currentSlots = [...getSlots(fieldKey, currentValue)]
    if (currentSlots[slotIdx]) {
      currentSlots[slotIdx] = {
        ...currentSlots[slotIdx],
        profile: undefined,
      }
      syncSlotsAndAnswers(fieldKey, currentSlots, roleLabel)
    }
  }

  const handlePrimaryChange = (
    fieldKey: string,
    value: string,
    roleLabel: string,
    currentValue: string,
  ) => {
    const currentSlots = [...getSlots(fieldKey, currentValue)]
    currentSlots[0] = {
      ...currentSlots[0],
      name: value,
    }
    syncSlotsAndAnswers(fieldKey, currentSlots, roleLabel)
  }

  /** Fill a saved customer into fields. Names go through the party slots; details are plain answers. */
  const handleCustomerFill = (fills: FieldFill[], targetId: string): void => {
    for (const fill of fills) {
      const question = questions.find((q) => q.id === fill.questionId)
      if (!question) continue
      if (fill.questionId === targetId && isPartyFieldKey((question as { key?: string; id: string }).key ?? question.id)) {
        handlePrimaryChange(fill.questionId, fill.value, question.label, answers[fill.questionId] ?? '')
      } else {
        onAnswerChange(fill.questionId, fill.value)
      }
    }
  }

  const handleAppendInstructions = (text: string): void => {
    const previous = (answers[ADDITIONAL_INSTRUCTIONS_FIELD_ID] ?? '').trim()
    onAnswerChange(ADDITIONAL_INSTRUCTIONS_FIELD_ID, previous ? `${previous}\n${text}` : text)
  }

  const handleCoPartyChange = (
    fieldKey: string,
    slotIdx: number,
    value: string,
    roleLabel: string,
    currentValue: string,
  ) => {
    const currentSlots = [...getSlots(fieldKey, currentValue)]
    if (currentSlots[slotIdx]) {
      currentSlots[slotIdx] = {
        ...currentSlots[slotIdx],
        name: value,
      }
      syncSlotsAndAnswers(fieldKey, currentSlots, roleLabel)
    }
  }

  const handleAddCoParty = (
    fieldKey: string,
    roleLabel: string,
    currentValue: string,
  ) => {
    const currentSlots = [...getSlots(fieldKey, currentValue)]
    if (currentSlots.length >= 5) return
    currentSlots.push({ name: '' })
    syncSlotsAndAnswers(fieldKey, currentSlots, roleLabel)
  }

  const handleHeaderAddParty = () => {
    if (partyQuestions.length === 0) return
    if (partyQuestions.length === 1) {
      const q = partyQuestions[0]
      const fieldKey = (q as { key?: string; id: string }).key ?? q.id
      const currentValue = answers[q.id] ?? ''
      handleAddCoParty(fieldKey, q.label, currentValue)
      return
    }
    setAddPartyMenuOpen((prev) => !prev)
  }

  const handleSelectRoleToAdd = (q: (typeof questions)[0]) => {
    const fieldKey = (q as { key?: string; id: string }).key ?? q.id
    const currentValue = answers[q.id] ?? ''
    handleAddCoParty(fieldKey, q.label, currentValue)
    setAddPartyMenuOpen(false)
  }

  const handleRemoveCoParty = (
    fieldKey: string,
    slotIdx: number,
    roleLabel: string,
    currentValue: string,
  ) => {
    const currentSlots = [...getSlots(fieldKey, currentValue)]
    if (currentSlots.length > 1 && slotIdx < currentSlots.length) {
      currentSlots.splice(slotIdx, 1)
      const reindexed = currentSlots.map((s, idx) => ({
        ...s,
        profile: s.profile ? { ...s.profile, slotIndex: idx } : undefined,
      }))
      syncSlotsAndAnswers(fieldKey, reindexed, roleLabel)
    }
  }

  const languageOptions = (
    template?.supportedLanguages?.length ? template.supportedLanguages : [...DOCUMENT_LANGUAGES]
  ).map((code) => ({
    value: code,
    label: `${LANGUAGES[code]?.nativeName ?? code} (${LANGUAGES[code]?.englishName ?? code})`,
  }))

  const getPayloadAnswers = (): Record<string, string> => {
    const serialized = serializePartyContext(partySlots, questions)
    if (serialized) {
      return { ...answers, __party_context: serialized }
    }
    return answers
  }

  const startGenerate = (): boolean => {
    const problems = [...missingRequiredIds, ...tooLongIds]
    setInvalid(Object.fromEntries(problems.map((id) => [id, true])))
    if (problems.length > 0) return false
    if (hasContent) setConfirming(true)
    else onGenerate(getPayloadAnswers())
    return true
  }

  const showFirstProblem = (): void => {
    const problems = new Set([...missingRequiredIds, ...tooLongIds])
    const first = questions.find((q) => problems.has(q.id))?.id ?? ADDITIONAL_INSTRUCTIONS_FIELD_ID
    const field = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[data-question]') ?? []).find(
      (element) => element.dataset.question === first,
    )
    if (!field) return
    field.scrollIntoView?.({ block: 'center' })
    field
      .querySelector<HTMLElement>('input:not([type="hidden"]), textarea, select, button:not(.field-fill-trigger)')
      ?.focus({ preventScroll: true })
  }

  const handleGenerateClick = (): void => {
    // Never a button that seems to do nothing: go to what is missing.
    if (!startGenerate()) showFirstProblem()
  }

  useImperativeHandle(ref, () => ({ generate: startGenerate, showFirstProblem }))

  const handleConfirmGenerate = (): void => {
    setConfirming(false)
    onGenerate(getPayloadAnswers())
  }

  const handleNewCustomer = (): void => {
    // Forget the previous customer's autocomplete suggestions on this PC,
    // then let the workspace open a new document. Answers of the open
    // document are deliberately left untouched.
    clearSavedAnswers()
    setPartySlots({})
    setInvalid({})
    onNewCustomer?.()
  }


  /** Instructions, language and Generate: the footer, or the top of the panel for prompt-only templates. */
  const generateControls = (
    <>
        <div className="editor-panel__field" data-question={ADDITIONAL_INSTRUCTIONS_FIELD_ID}>
          <Textarea
            id={`field-${ADDITIONAL_INSTRUCTIONS_FIELD_ID}`}
            rows={isPromptOnly ? 10 : 3}
            autoFocus={isPromptOnly && !hasContent}
            label={
              isPromptOnly ? (
                t('editor.promptOnlyLabel')
              ) : (
                <>
                  {t('editor.additionalInstructionsLabel')}
                  <Badge variant="neutral">{t('wizard.optionalTag')}</Badge>
                </>
              )
            }
            placeholder={t(isPromptOnly ? 'editor.promptOnlyPlaceholder' : 'editor.additionalInstructionsPlaceholder')}
            value={answers[ADDITIONAL_INSTRUCTIONS_FIELD_ID] ?? ''}
            onChange={(event) =>
              onAnswerChange(ADDITIONAL_INSTRUCTIONS_FIELD_ID, event.target.value)
            }
          />
        </div>

        <Select
          id="editor-language-select"
          label={t('flow.language')}
          options={languageOptions}
          value={language}
          onChange={(event) => onLanguageChange(event.target.value)}
        />
        {fileFilledIds.size > 0 ? (
          <p className="guided-file-field__hint" data-testid="translation-target-note">
            {t('fileRead.targetLanguage')}
          </p>
        ) : null}

        {confirming ? (
          <div className="editor-panel__confirm" role="alertdialog" aria-label={t('editor.regenerate')}>
            <p>{t('editor.regenerateConfirm')}</p>
            <div className="editor-panel__confirm-actions">
              <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </Button>
              <Button variant="primary" size="sm" onClick={handleConfirmGenerate}>
                {t('editor.regenerateConfirmAction')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="guided-fields-panel__action">
            {!isPromptOnly && !generationPending && missingRequiredIds.length > 0 ? (
              <p
                className={[
                  'guided-fields-panel__missing',
                  missingRequiredIds.some(showsRequired) ? 'guided-fields-panel__missing--asked' : null,
                ]
                  .filter(Boolean)
                  .join(' ')}
                role="status"
                data-testid="missing-answers"
              >
                {missingRequiredIds.length === 1
                  ? t('path.missingOne')
                  : t('path.missing', { count: String(missingRequiredIds.length) })}
              </p>
            ) : null}
            <Button
              variant="secondary"
              fullWidth
              icon={<SparkIcon size={15} />}
              loading={generationPending}
              disabled={generationPending || (isPromptOnly && missingRequiredIds.length > 0)}
              onClick={handleGenerateClick}
            >
              {hasContent ? t('editor.regenerate') : t('editor.generate')}
            </Button>
          </div>
        )}

        {generationPending ? (
          <p className="editor-panel__status editor-panel__status--muted" data-testid="editor-generating">
            <Spinner size={14} /> {t('editor.generating')}
          </p>
        ) : null}

        {generationFailed ? (
          <p className="editor-panel__status editor-panel__status--error" role="alert">
            <AlertIcon size={14} /> {t('editor.generateFailed')}
          </p>
        ) : null}

        <AiNotice />
    </>
  )

  return (
    <section
      ref={panelRef}
      className="editor-panel__section guided-fields-panel"
      aria-labelledby="editor-fields-title"
      data-testid="guided-fields-panel"
    >
      <header className="guided-fields-panel__header" data-testid="guided-fields-header">
        <div className="guided-fields-panel__header-top">
          <h2 id="editor-fields-title" className="editor-panel__title">
            {t('editor.panelFields')}
          </h2>
          <div className="guided-fields-panel__header-actions">
            {partyQuestions.length > 0 ? (
              <div className="guided-fields-panel__add-party-wrapper" ref={addPartyMenuRef}>
                <button
                  type="button"
                  className="guided-fields-panel__header-add-btn"
                  data-testid="header-add-party-btn"
                  onClick={handleHeaderAddParty}
                  title={t('editor.fields.addCoParty')}
                  aria-label={t('editor.fields.addCoParty')}
                  aria-expanded={partyQuestions.length > 1 ? addPartyMenuOpen : undefined}
                >
                  <span className="guided-fields-panel__header-add-label">
                    {t('editor.fields.addCoParty')}
                  </span>
                  {partyQuestions.length > 1 ? (
                    <span className="guided-fields-panel__caret">▾</span>
                  ) : null}
                </button>

                {partyQuestions.length > 1 && addPartyMenuOpen ? (
                  <div
                    className="guided-fields-panel__add-party-menu"
                    data-testid="header-add-party-menu"
                    role="menu"
                  >
                    {partyQuestions.map((pq) => {
                      const pqKey = (pq as { key?: string; id: string }).key ?? pq.id
                      const pqSlots = getSlots(pqKey, answers[pq.id] ?? '')
                      const isMax = pqSlots.length >= 5
                      return (
                        <button
                          key={pq.id}
                          type="button"
                          role="menuitem"
                          className="guided-fields-panel__add-party-menu-item"
                          data-testid={`add-co-party-btn-${pqKey}`}
                          disabled={isMax}
                          onClick={() => handleSelectRoleToAdd(pq)}
                        >
                          + {pq.label} {isMax ? '(Max 5)' : ''}
                        </button>
                      )
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}

            <button
              type="button"
              className="guided-fields-panel__reset-btn"
              data-testid="new-customer-reset-btn"
              onClick={handleNewCustomer}
              disabled={!onNewCustomer}
              title={t('editor.fields.newCustomerReset')}
              aria-label={t('editor.fields.newCustomerReset')}
            >
              {t('editor.fields.newCustomerShort')}
            </button>
          </div>
        </div>
      </header>

      {/* While a generation runs every field is read-only (its answers are being used). */}
      <fieldset className="guided-fields-panel__lock" disabled={generationPending} data-testid="guided-fields-lock">
      <div className="guided-fields-panel__body" data-testid="guided-fields-body">
        {isPromptOnly ? (
          // "Write anything": the instructions are the whole form, so they lead the panel
          // and stay there after generating (to refine and regenerate).
          <div className="guided-fields-panel__prompt" data-testid="guided-fields-prompt">
            {generateControls}
          </div>
        ) : null}
        <div className="guided-fields-panel__list">
          <LinkedRecords
            documentId={documentId}
            questions={questions}
            answers={answers}
            onAnswerChange={onAnswerChange}
            onReplaceInDocument={onReplaceInDocument}
          />
          <section className={['fill-for-me', fillOpen ? 'fill-for-me--open' : null].filter(Boolean).join(' ')}>
            <button
              type="button"
              className="fill-for-me__toggle"
              aria-expanded={fillOpen}
              aria-controls="fill-for-me-ways"
              onClick={() => setFillOpen((current) => !current)}
              data-testid="fill-for-me"
            >
              <span>
                <strong>{t('editor.fillForMe')}</strong>
                <small>{t('editor.fillForMeHint')}</small>
              </span>
              <span aria-hidden="true">{fillOpen ? '▴' : '▾'}</span>
            </button>
            {/* Hidden, not removed: a search under way is still there when it is opened again. */}
            <div id="fill-for-me-ways" className="fill-for-me__ways" hidden={!fillOpen}>
              <SavedCustomers
                questions={questions}
                answers={answers}
                onFill={(fills) => handleCustomerFill(fills, fills[0]?.questionId ?? '')}
                onAppendInstructions={handleAppendInstructions}
                documentId={documentId}
              />
              <FillFromData
                questions={questions}
                answers={answers}
                documentLanguage={language}
                onFill={(fills, nameQuestionId) => handleCustomerFill(fills, nameQuestionId)}
                documentId={documentId}
                templateId={template?.id}
              />
              <Button
                variant="ghost"
                size="sm"
                data-testid="refresh-telegram-vault-btn"
                onClick={() => void loadTelegramProfiles()}
              >
                ↻ {t('editor.refreshTelegram')}
              </Button>
            </div>
          </section>
          {questions.map((question) => {
            if (question.type === 'file_upload') {
              return (
                <div key={question.id} className="editor-panel__field" data-question={question.id} data-testid={`upload-field-${question.id}`}>
                  <FileUploadField
                    id={`field-${question.id}`}
                    label={
                      <>
                        <QuestionLabel question={question} language={language} />
                        {question.required ? <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge> : null}
                      </>
                    }
                    value={answers[question.id] ?? ''}
                    fileName={answers[uploadNameKey(question.id)] ?? ''}
                    onChange={(inputId, name) => {
                      onAnswerChange(question.id, inputId)
                      onAnswerChange(uploadNameKey(question.id), name)
                    }}
                    error={showsRequired(question.id) ? t('editor.fieldRequired') : undefined}
                  />
                </div>
              )
            }
            if (question.type === 'documents') {
              return (
                <div key={question.id} data-question={question.id}>
                <DocumentsField
                  id={question.id}
                  label={
                    <>
                      <QuestionLabel question={question} language={language} />
                      {question.required ? <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge> : null}
                    </>
                  }
                  value={answers[question.id] ?? ''}
                  onChange={(next) => onAnswerChange(question.id, next)}
                  accepts={question.accepts}
                  currentDocumentId={documentId}
                  error={showsRequired(question.id) ? t('editor.fieldRequired') : undefined}
                />
                </div>
              )
            }
            if (question.type === 'file' && question.fills) {
              const fills = question.fills
              const attached = answers[question.id] ?? ''
              const target = questions.find((q) => q.id === fills)
              return (
                <div key={question.id} className="editor-panel__field guided-file-field" data-question={question.id} data-testid={`file-field-${question.id}`}>
                  <span className="field__label">
                    <QuestionLabel question={question} language={language} />
                    {question.required ? <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge> : null}
                  </span>
                  {attached ? (
                    <p className="guided-file-field__attached" data-testid={`file-field-attached-${question.id}`}>
                      <PaperclipIcon size={13} /> {t('fileRead.attached', { name: attached, field: target?.label ?? '' })}
                    </p>
                  ) : (
                    <p className="guided-file-field__hint">{t('fileRead.hint')}</p>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<PaperclipIcon size={14} />}
                    onClick={() => setReadTarget({ id: question.id, label: question.label, fills })}
                    data-testid={`file-field-attach-${question.id}`}
                  >
                    {attached ? t('fileRead.replace') : t('fileRead.attach')}
                  </Button>
                </div>
              )
            }
            const fieldKey = (question as { key?: string; id: string }).key ?? question.id
            const isParty = isPartyFieldKey(fieldKey)
            const currentValue = answers[question.id] ?? ''
            const slots = isParty ? getSlots(fieldKey, currentValue) : []
            const primarySlot = isParty ? slots[0] : null
            const primaryDisplayValue = isParty
              ? (primarySlot?.name ?? currentValue)
              : currentValue

            // Ethiopian legal smart inputs
            const suggestion = getSmartSuggestion(question, currentValue, language)
            // Previously used party/company values from earlier documents
            const fromOrganization = organizationSuggestionsForField(
              question.id,
              question.label,
              organization.data,
            ).filter((value) => value !== currentValue)
            const recents = getSavedSuggestionsForField(question.id, question.label).filter(
              (recent) => recent !== currentValue && !fromOrganization.includes(recent),
            )
            const pick = (value: string): void => {
              if (isParty) {
                handlePrimaryChange(fieldKey, value, question.label, currentValue)
              } else {
                onAnswerChange(question.id, value)
              }
            }

            return (
              <div
                key={question.id}
                className="editor-panel__field editor-panel__field--fillable"
                data-question={question.id}
                onFocusCapture={() => setFocusedFieldId(question.id)}
              >
                {focusedFieldId === question.id ? (
                  <button
                    type="button"
                    className="field-fill-trigger"
                    data-testid={`field-fill-trigger-${question.id}`}
                    title={t('fieldFill.button')}
                    aria-label={`${t('fieldFill.button')}: ${question.label}`}
                    onClick={() => setFillTarget({ id: question.id, label: question.label, apply: pick })}
                  >
                    <PaperclipIcon size={13} /> {t('fieldFill.short')}
                  </button>
                ) : null}
                {isParty ? (
                  <div className="field">
                    <div className="guided-fields-panel__field-header-row">
                      <label className="field__label" htmlFor={`field-${question.id}`}>
                        <QuestionLabel question={question} language={language} />
                        {question.required ? (
                          <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge>
                        ) : null}
                      </label>
                    </div>

                    <div className="guided-field__input-with-addon">
                      {isMultilineQuestion(question) ? (
                        <Textarea
                          id={`field-${question.id}`}
                          bare
                          rows={3}
                          value={primaryDisplayValue}
                          onChange={(e) =>
                            handlePrimaryChange(
                              fieldKey,
                              e.target.value,
                              question.label,
                              currentValue,
                            )
                          }
                          placeholder={t('editor.fieldPlaceholder')}
                          aria-invalid={showsRequired(question.id) || undefined}
                        />
                      ) : (
                        <Input
                          id={`field-${question.id}`}
                          bare
                          value={primaryDisplayValue}
                          onChange={(e) =>
                            handlePrimaryChange(
                              fieldKey,
                              e.target.value,
                              question.label,
                              currentValue,
                            )
                          }
                          placeholder={t('editor.fieldPlaceholder')}
                          aria-invalid={showsRequired(question.id) || undefined}
                        />
                      )}
                      {hasScannedIds ? (
                        <select
                          data-testid={`party-telegram-select-${fieldKey}-0`}
                          className="guided-fields-panel__party-select"
                          value={primarySlot?.profile?.qalId ?? ''}
                          aria-label={t('editor.fields.mapTelegramId')}
                          title={t('editor.fields.mapTelegramHint')}
                          data-tooltip={t('editor.fields.mapTelegramHint')}
                          onChange={(e) =>
                            handleTelegramSelect(
                              fieldKey,
                              0,
                              e.target.value,
                              question.label,
                              currentValue,
                            )
                          }
                        >
                          <option value="">{t('editor.fields.mapTelegramShort')}</option>
                          {telegramProfiles.map((acc) => (
                            <option key={acc.qalId} value={acc.qalId}>
                              {acc.fullName || acc.accountLabel} (ID: {acc.qalId})
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>

                    {showsRequired(question.id) ? (
                      <p className="field__error" role="alert">
                        {t('editor.fieldRequired')}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <>
                    {isSelectQuestion(question) ? (
                      <QuestionSelect
                        id={`field-${question.id}`}
                        question={question}
                        label={
                          <>
                            <QuestionLabel question={question} language={language} />
                            {question.required ? (
                              <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge>
                            ) : null}
                          </>
                        }
                        value={currentValue}
                        error={showsRequired(question.id) ? t('editor.fieldRequired') : undefined}
                        onChange={(value) => onAnswerChange(question.id, value)}
                      />
                    ) : isMultilineQuestion(question) ? (
                      <Textarea
                        id={`field-${question.id}`}
                        label={
                          <>
                            <QuestionLabel question={question} language={language} />
                            {question.required ? (
                              <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge>
                            ) : null}
                          </>
                        }
                        hint={
                          fileFilledIds.has(question.id)
                            ? t('fileRead.count', {
                                count: currentValue.trim().length.toLocaleString(),
                                max: MAX_TRANSLATION_CHARS.toLocaleString(),
                              })
                            : t('editor.fieldMultilineHint')
                        }
                        hintMode={fileFilledIds.has(question.id) ? undefined : 'focus'}
                        error={
                          fileFilledIds.has(question.id) && currentValue.trim().length > MAX_TRANSLATION_CHARS
                            ? t('fileRead.tooLong', { max: MAX_TRANSLATION_CHARS.toLocaleString() })
                            : showsRequired(question.id)
                              ? t('editor.fieldRequired')
                              : undefined
                        }
                        value={currentValue}
                        rows={fileFilledIds.has(question.id) ? 10 : 3}
                        onChange={(e) => onAnswerChange(question.id, e.target.value)}
                        placeholder={t('editor.fieldPlaceholder')}
                      />
                    ) : (
                      <Input
                        id={`field-${question.id}`}
                        label={
                          <>
                            <QuestionLabel question={question} language={language} />
                            {question.required ? (
                              <Badge variant="neutral">{t('editor.fieldsRequired')}</Badge>
                            ) : null}
                          </>
                        }
                        error={showsRequired(question.id) ? t('editor.fieldRequired') : undefined}
                        value={currentValue}
                        onChange={(e) => onAnswerChange(question.id, e.target.value)}
                        placeholder={t('editor.fieldPlaceholder')}
                      />
                    )}
                  </>
                )}

                {/* Primary Telegram bound profile verified pill */}
                {isParty && primarySlot?.profile ? (
                  <div
                    className="guided-fields-panel__linked-pill"
                    data-testid={`party-telegram-pill-${fieldKey}-0`}
                  >
                    <span className="guided-fields-panel__linked-badge">
                      ✈️ {t('editor.fields.linkedTelegramBadge')}:
                    </span>
                    <span className="guided-fields-panel__linked-details">
                      {primarySlot.profile.fullName} (ID: {primarySlot.profile.qalId}
                      {primarySlot.profile.idNumber ? ` | ${primarySlot.profile.idNumber}` : ''}
                      {primarySlot.profile.address ? ` | ${primarySlot.profile.address}` : ''}
                      {primarySlot.profile.phone ? ` | ${primarySlot.profile.phone}` : ''})
                    </span>
                    <button
                      type="button"
                      className="guided-fields-panel__unlink-btn"
                      data-testid={`unlink-party-telegram-${fieldKey}-0`}
                      onClick={() => handleUnlinkTelegram(fieldKey, 0, question.label, currentValue)}
                      aria-label={t('editor.unlinkTelegram')}
                      title={t('editor.unlinkTelegram')}
                    >
                      ✕
                    </button>
                  </div>
                ) : null}

                {/* Co-party repeatable slots (Index 1..N) */}
                {isParty &&
                  slots.slice(1).map((coSlot, sliceIdx) => {
                    const idx = sliceIdx + 1
                    return (
                      <div
                        key={`co-party-${fieldKey}-${idx}`}
                        className="guided-fields-panel__co-party-row"
                      >
                        <div className="guided-fields-panel__co-party-header">
                          <label
                            className="field__label guided-fields-panel__co-party-label"
                            htmlFor={`co-party-input-${fieldKey}-${idx}`}
                          >
                            <span>
                              {question.label} #{idx + 1}
                            </span>
                          </label>
                          <button
                            type="button"
                            className="guided-fields-panel__remove-co-party-btn"
                            data-testid={`remove-co-party-btn-${fieldKey}-${idx}`}
                            onClick={() =>
                              handleRemoveCoParty(fieldKey, idx, question.label, currentValue)
                            }
                            aria-label={t('editor.fields.removeCoParty')}
                            title={`${t('editor.fields.removeCoParty')} (${question.label} #${idx + 1})`}
                          >
                            ✕ {t('editor.fields.removeCoParty')}
                          </button>
                        </div>
                        <div className="guided-field__input-with-addon">
                          <input
                            id={`co-party-input-${fieldKey}-${idx}`}
                            data-testid={`co-party-input-${fieldKey}-${idx}`}
                            className="input guided-fields-panel__co-party-input"
                            value={coSlot.name}
                            placeholder={t('editor.fieldPlaceholder')}
                            onChange={(e) =>
                              handleCoPartyChange(
                                fieldKey,
                                idx,
                                e.target.value,
                                question.label,
                                currentValue,
                              )
                            }
                          />
                          {hasScannedIds ? (
                            <select
                              data-testid={`party-telegram-select-${fieldKey}-${idx}`}
                              className="guided-fields-panel__party-select"
                              value={coSlot.profile?.qalId ?? ''}
                              aria-label={t('editor.fields.mapTelegramId')}
                              title={t('editor.fields.mapTelegramHint')}
                              data-tooltip={t('editor.fields.mapTelegramHint')}
                              onChange={(e) =>
                                handleTelegramSelect(
                                  fieldKey,
                                  idx,
                                  e.target.value,
                                  question.label,
                                  currentValue,
                                )
                              }
                            >
                              <option value="">{t('editor.fields.mapTelegramShort')}</option>
                              {telegramProfiles.map((acc) => (
                                <option key={acc.qalId} value={acc.qalId}>
                                  {acc.fullName || acc.accountLabel} (ID: {acc.qalId})
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </div>
                        {coSlot.profile ? (
                          <div
                            className="guided-fields-panel__linked-pill"
                            data-testid={`party-telegram-pill-${fieldKey}-${idx}`}
                          >
                            <span className="guided-fields-panel__linked-badge">
                              ✈️ {t('editor.fields.linkedTelegramBadge')}:
                            </span>
                            <span className="guided-fields-panel__linked-details">
                              {coSlot.profile.fullName} (ID: {coSlot.profile.qalId}
                              {coSlot.profile.idNumber ? ` | ${coSlot.profile.idNumber}` : ''}
                              {coSlot.profile.address ? ` | ${coSlot.profile.address}` : ''}
                              {coSlot.profile.phone ? ` | ${coSlot.profile.phone}` : ''})
                            </span>
                            <button
                              type="button"
                              className="guided-fields-panel__unlink-btn"
                              data-testid={`unlink-party-telegram-${fieldKey}-${idx}`}
                              onClick={() =>
                                handleUnlinkTelegram(fieldKey, idx, question.label, currentValue)
                              }
                              aria-label={t('editor.unlinkTelegram')}
                              title={t('editor.unlinkTelegram')}
                            >
                              ✕
                            </button>
                          </div>
                        ) : null}
                      </div>
                    )
                  })}


                {suggestion || detectSmartFieldKind(question) === 'date' ? (
                  <div className="guided-smart-row">
                    {detectSmartFieldKind(question) === 'date' ? (
                      <DatePicker value={currentValue} language={language} onPick={pick} />
                    ) : null}
                    {suggestion ? (
                      <SmartSuggestionChip
                        suggestion={suggestion}
                        onApply={(formatted) => {
                          if (isParty) {
                            handlePrimaryChange(fieldKey, formatted, question.label, currentValue)
                          } else {
                            onAnswerChange(question.id, formatted)
                          }
                        }}
                      />
                    ) : null}
                  </div>
                ) : null}
                <RecentAnswerChips
                  suggestions={fromOrganization}
                  label={t('organization.fromOrg')}
                  icon="⌂"
                  onPick={pick}
                />
                <RecentAnswerChips suggestions={recents} onPick={pick} />
                {customerTargets(questions).some((target) => target.id === question.id) ? (
                  <SaveCustomerButton questions={questions} answers={answers} fieldId={question.id} documentId={documentId} />
                ) : null}
              </div>
            )
          })}
        </div>
        {children}
      </div>

      {isPromptOnly ? null : (
        <footer className="guided-fields-panel__footer" data-testid="guided-fields-footer">
          {generateControls}
        </footer>
      )}
      </fieldset>
      {readTarget ? (
        <FieldFileFillDialog
          open
          mode="document"
          fieldId={readTarget.id}
          fieldLabel={readTarget.label}
          language={language}
          onUse={() => undefined}
          onUseText={(text, sourceName) => {
            onAnswerChange(readTarget.fills, text)
            onAnswerChange(readTarget.id, sourceName)
            setInvalid((current) => ({ ...current, [readTarget.fills]: false }))
          }}
          onClose={() => setReadTarget(null)}
        />
      ) : null}
      {fillTarget ? (
        <FieldFileFillDialog
          open
          fieldId={fillTarget.id}
          fieldLabel={fillTarget.label}
          language={language}
          onUse={(value) => fillTarget.apply(value)}
          onClose={() => setFillTarget(null)}
        />
      ) : null}
    </section>
  )
})

/** Left panel, part 2: document sections outline. */
export function SectionsOutline({
  outline,
  onSelect,
}: {
  outline: OutlineEntry[]
  onSelect: (blockId: string) => void
}) {
  const { t } = useI18n()
  return (
    <section className="editor-panel__section" aria-labelledby="editor-sections-title">
      <h2 id="editor-sections-title" className="editor-panel__title">
        {t('editor.panelSections')}
      </h2>
      {outline.length === 0 ? (
        <p className="editor-panel__hint">{t('editor.outlineEmpty')}</p>
      ) : (
        <ul className="editor-outline">
          {outline.map((entry) => (
            <li
              key={entry.id}
              className={`editor-outline__item editor-outline__item--l${entry.level}`}
            >
              <button type="button" onClick={() => onSelect(entry.id)}>
                <span className="editor-outline__text">{entry.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
