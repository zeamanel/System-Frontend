import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { useI18n } from '../../i18n'
import type { DocumentCheckIssue, DocumentCheckResult } from '../../lib/document-check/check'
import { diffWords } from '../../lib/assistant/diff'
import { useIssueText } from './check-issue-text'
import type {
  AssistantMessage,
  AssistantOfflineInfo,
  AssistantProposal,
  AssistantQuestion,
  AssistantScope,
} from '../../lib/assistant/types'
import { ChevronDownIcon, MicIcon } from '../icons'
import { Button } from '../ui'
import type { SaveStatus } from './useDocumentEditor'
import type { AssistantController } from './useAssistant'
import './AssistantPanel.css'

export interface AssistantPanelProps {
  assistant: AssistantController
  /** Plain text of the selected block, or null when nothing is selected. */
  selectedText: string | null
  /** What a message works on, and how the user changes it. */
  scope: AssistantScope
  onScopeChange: (scope: AssistantScope) => void
  /** Page with the cursor (1-based), or null when no block is selected. */
  pageNumber: number | null
  saveStatus: SaveStatus
  lastSavedAt: number | null
  questionLabels: Record<string, string>
  /** Scroll to and briefly highlight a block on the A4 page. */
  onShowBlock: (blockId: string) => void
  /** Bilingual side-by-side is on: the side column can be translated by the assistant. */
  bilingual?: boolean
  /** Speak the message instead of typing it (absent: no microphone button). */
  onDictate?: () => void
  /** Dictation for the message is under way. */
  dictating?: boolean
  /** Text spoken and checked: added to the message (a new `id` each time). */
  dictatedText?: { id: number; text: string } | null
  /** The document's template (its id or type): contracts get clause actions. */
  documentType?: string | null
  /** Today's AI credits, used and allowed (absent when unknown). */
  allowance?: { used: number; limit: number } | null
}

/** Contracts and agreements: they get "add a termination / dispute clause" actions. */
const CONTRACT_TYPE = /contract|agreement|lease|rental|sale|service|employment|loan|partnership/i

/** Actions behind "More": the everyday ones stay in view, the conversation gets the room. */
const MORE_ACTIONS = [
  { id: 'shorten', contractsOnly: false },
  { id: 'simplify', contractsOnly: false },
  { id: 'termination', contractsOnly: true },
  { id: 'dispute', contractsOnly: true },
] as const

/** Today's AI allowance: what is left, in a word and a thin bar. */
function AllowanceMeter({ used, limit }: { used: number; limit: number }) {
  const { t } = useI18n()
  const left = Math.max(0, Math.min(100, Math.round(((limit - used) / limit) * 100)))
  const low = left <= 15
  return (
    <div
      className={`assistant-allowance${low ? ' assistant-allowance--low' : ''}`}
      title={t('assistant.allowanceTitle', { used: String(Math.min(used, limit)), limit: String(limit) })}
      data-testid="assistant-allowance"
    >
      <span className="assistant-allowance__text">
        {left === 0 ? t('assistant.allowanceUsedUp') : t('assistant.allowance', { percent: String(left) })}
      </span>
      <span
        className="assistant-allowance__bar"
        role="meter"
        aria-label={t('assistant.allowanceLabel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={left}
        aria-valuetext={t('assistant.allowance', { percent: String(left) })}
      >
        <span style={{ width: `${left}%` }} />
      </span>
    </div>
  )
}

/**
 * The editor's assistant conversation. Everything the assistant says after
 * generating a document lands here; proposals show a word diff and are only
 * applied when the user presses Apply, with Undo afterwards. Completion is
 * reported from the real save state, never assumed.
 */
export function AssistantPanel({
  assistant,
  selectedText,
  scope,
  onScopeChange,
  pageNumber,
  saveStatus,
  lastSavedAt,
  questionLabels,
  onShowBlock,
  bilingual = false,
  onDictate,
  dictating = false,
  dictatedText = null,
  documentType = null,
  allowance = null,
}: AssistantPanelProps) {
  const { t } = useI18n()
  const [draft, setDraft] = useState('')
  const [moreActions, setMoreActions] = useState(false)
  const listRef = useRef<HTMLOListElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  // Spoken text joins what is already typed, ready to edit or send.
  const dictatedId = dictatedText?.id
  useEffect(() => {
    if (!dictatedText) return
    setDraft((current) => (current.trim() ? `${current.trimEnd()} ${dictatedText.text}` : dictatedText.text).slice(0, 2000))
    inputRef.current?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per dictation
  }, [dictatedId])

  useEffect(() => {
    const list = listRef.current
    if (list && typeof list.scrollTo === 'function') {
      list.scrollTo({ top: list.scrollHeight })
    }
  }, [assistant.messages.length, assistant.sending, assistant.checking])

  const submit = (text: string): void => {
    if (!text.trim() || assistant.sending) return
    void assistant.send(text)
    setDraft('')
  }

  const handleSubmit = (event: FormEvent): void => {
    event.preventDefault()
    submit(draft)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit(draft)
    }
  }

  return (
    <section className="assistant-panel" aria-labelledby="assistant-panel-title" data-testid="assistant-panel">
      <header className="assistant-panel__header">
        <h2 id="assistant-panel-title" className="editor-panel__title">
          {t('assistant.title')}
        </h2>
        {assistant.messages.length > 0 ? (
          <button
            type="button"
            className="assistant-panel__link"
            onClick={assistant.clearThread}
            aria-label={t('assistant.clearLabel')}
            title={t('assistant.clearLabel')}
          >
            {t('assistant.clear')}
          </button>
        ) : null}
      </header>
      <p className="assistant-panel__disclaimer">{t('assistant.disclaimer')}</p>
      {allowance && allowance.limit > 0 ? <AllowanceMeter used={allowance.used} limit={allowance.limit} /> : null}

      <ol className="assistant-thread" ref={listRef} aria-live="polite" data-testid="assistant-thread">
        {assistant.messages.length === 0 ? (
          <li className="assistant-thread__empty">{t('assistant.empty')}</li>
        ) : null}
        {assistant.messages.map((message) => (
          <li key={message.id} className={`assistant-msg assistant-msg--${message.role}`}>
            <MessageView
              message={message}
              assistant={assistant}
              saveStatus={saveStatus}
              lastSavedAt={lastSavedAt}
              questionLabels={questionLabels}
              onShowBlock={onShowBlock}
              bilingual={bilingual}
            />
          </li>
        ))}
        {assistant.sending && !assistant.messages.some((m) => m.kind === 'reply' && m.streaming) ? (
          <li className="assistant-msg assistant-msg--assistant assistant-msg--pending" data-testid="assistant-thinking">
            {t('assistant.sending')}
          </li>
        ) : null}
        {assistant.checking ? (
          <li className="assistant-msg assistant-msg--assistant assistant-msg--pending">{t('check.running')}</li>
        ) : null}
      </ol>

      <div className="assistant-quick">
        <button
          type="button"
          className="assistant-chip"
          disabled={assistant.checking}
          onClick={() => void assistant.runCheck()}
          data-testid="assistant-check"
        >
          {t('assistant.quick.review')}
        </button>
        <QuickChip label={t('assistant.quick.missing')} disabled={assistant.sending} onSelect={() => submit(t('assistant.quick.missingPrompt'))} />
        <QuickChip
          label={t('assistant.quick.improve')}
          disabled={assistant.sending}
          onSelect={() =>
            submit(
              t(
                scope === 'block'
                  ? 'assistant.quick.improvePrompt'
                  : scope === 'page'
                    ? 'assistant.quick.improvePromptPage'
                    : 'assistant.quick.improvePromptDocument',
              ),
            )
          }
          testId="assistant-improve"
        />
        <button
          type="button"
          className="assistant-chip assistant-chip--more"
          aria-expanded={moreActions}
          onClick={() => setMoreActions((open) => !open)}
          data-testid="assistant-more"
        >
          {t('assistant.quick.more')}
          <ChevronDownIcon size={12} />
        </button>
        {moreActions
          ? MORE_ACTIONS.filter((action) => !action.contractsOnly || (documentType && CONTRACT_TYPE.test(documentType))).map((action) => (
              <QuickChip
                key={action.id}
                label={t(`assistant.quick.${action.id}`)}
                disabled={assistant.sending}
                onSelect={() => {
                  setMoreActions(false)
                  submit(t(`assistant.quick.${action.id}Prompt`))
                }}
                testId={`assistant-${action.id}`}
              />
            ))
          : null}
      </div>

      {bilingual ? <SideColumnSection assistant={assistant} /> : null}

      <form className="assistant-composer" onSubmit={handleSubmit}>
        {/* A new key when what the assistant works on changes: the line flashes, so the link
            between a click on the page and the panel is visible. */}
        <p
          key={`${scope}:${scope === 'block' ? (selectedText ?? '') : scope === 'page' ? String(pageNumber) : ''}`}
          className="assistant-composer__context assistant-composer__context--changed"
          data-testid="assistant-context"
        >
          <span>
            {scope === 'block' && selectedText
              ? t('assistant.contextSelected', { text: truncate(selectedText, 60) })
              : scope === 'page' && pageNumber !== null
                ? t('assistant.contextPage', { page: String(pageNumber) })
                : t('assistant.contextWhole')}
          </span>
          {scope !== 'document' ? (
            <button
              type="button"
              className="assistant-composer__clear"
              onClick={() => onScopeChange('document')}
              aria-label={t('assistant.scope.clear')}
              title={t('assistant.scope.clear')}
              data-testid="assistant-scope-clear"
            >
              ×
            </button>
          ) : null}
        </p>
        <div className="assistant-scope" role="radiogroup" aria-label={t('assistant.scope.label')} data-testid="assistant-scope">
          <ScopeOption
            label={t('assistant.scope.document')}
            checked={scope === 'document'}
            onSelect={() => onScopeChange('document')}
            testId="assistant-scope-document"
          />
          <ScopeOption
            label={pageNumber !== null ? t('assistant.scope.page', { page: String(pageNumber) }) : t('assistant.scope.pageNone')}
            checked={scope === 'page'}
            disabled={pageNumber === null}
            title={pageNumber === null ? t('assistant.scope.needCursor') : undefined}
            onSelect={() => onScopeChange('page')}
            testId="assistant-scope-page"
          />
          <ScopeOption
            label={t('assistant.scope.block')}
            checked={scope === 'block'}
            disabled={!selectedText}
            title={!selectedText ? t('assistant.scope.needCursor') : undefined}
            onSelect={() => onScopeChange('block')}
            testId="assistant-scope-block"
          />
        </div>
        <textarea
          ref={inputRef}
          className="assistant-composer__input"
          value={draft}
          rows={2}
          maxLength={2000}
          placeholder={t('assistant.placeholder')}
          aria-label={t('assistant.placeholder')}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          data-testid="assistant-input"
        />
        <div className="assistant-composer__actions">
          {onDictate ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={<MicIcon size={16} />}
              onClick={onDictate}
              disabled={assistant.sending}
              aria-pressed={dictating}
              aria-label={t('assistant.dictate')}
              title={t('assistant.dictate')}
              className="assistant-composer__mic"
              data-testid="assistant-dictate"
            />
          ) : null}
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={!draft.trim() || assistant.sending}
            loading={assistant.sending}
            data-testid="assistant-send"
          >
            {t('assistant.send')}
          </Button>
        </div>
      </form>
    </section>
  )
}

function QuickChip({
  label,
  disabled,
  onSelect,
  testId,
}: {
  label: string
  disabled: boolean
  onSelect: () => void
  testId?: string
}) {
  return (
    <button type="button" className="assistant-chip" disabled={disabled} onClick={onSelect} data-testid={testId}>
      {label}
    </button>
  )
}

function ScopeOption({
  label,
  checked,
  disabled,
  title,
  onSelect,
  testId,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  title?: string
  onSelect: () => void
  testId: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      className={`assistant-scope__option${checked ? ' assistant-scope__option--checked' : ''}`}
      disabled={disabled}
      title={title}
      // Keep the cursor in the document: the page and the selection come from it.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onSelect}
      data-testid={testId}
    >
      {label}
    </button>
  )
}

/** A long line to fill in ("________________") reads as a short one in the narrow panel. */
function shortBlanks(text: string): string {
  return text.replace(/_{7,}/g, '______')
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

/**
 * Bilingual mode only: the assistant writes the side column. One button translates every
 * paragraph in the chosen scope that has no side translation yet; another checks the whole
 * document's translations (terms translated two ways, translations that say something else).
 * Each result comes back as a proposal to accept or reject.
 */
function SideColumnSection({ assistant }: { assistant: AssistantController }) {
  const { t } = useI18n()
  const count = assistant.sideTranslationCount()
  const checkCount = assistant.translationCheckCount()
  return (
    <section className="assistant-side" aria-label={t('assistant.side.title')} data-testid="assistant-side">
      <p className="assistant-notes__label">{t('assistant.side.title')}</p>
      <label className="assistant-side__language">
        <span>{t('assistant.side.into')}</span>
        <select
          className="assistant-side__select"
          value={assistant.sideLanguage}
          disabled={assistant.sending}
          onChange={(event) => assistant.setSideLanguage(event.target.value as typeof assistant.sideLanguage)}
          data-testid="assistant-side-language"
        >
          {assistant.sideLanguageOptions.map((language) => (
            <option key={language} value={language}>
              {t(`assistant.side.lang.${language}`)}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="secondary"
        size="sm"
        disabled={assistant.sending || count === 0}
        onClick={() => void assistant.translateSideColumn()}
        data-testid="assistant-side-translate"
      >
        {t('assistant.side.translate')}
      </Button>
      <p className="assistant-side__hint" data-testid="assistant-side-hint">
        {count === 0
          ? t('assistant.side.none')
          : `${t(count === 1 ? 'assistant.side.countOne' : 'assistant.side.count', { count: String(count) })} ${t('assistant.side.hint')}`}
      </p>
      <Button
        variant="secondary"
        size="sm"
        disabled={assistant.sending || checkCount === 0}
        onClick={() => void assistant.checkSideTranslation()}
        data-testid="assistant-side-check"
      >
        {t('assistant.side.check')}
      </Button>
      <p className="assistant-side__hint">{checkCount === 0 ? t('assistant.side.checkNone') : t('assistant.side.checkHint')}</p>
    </section>
  )
}

interface MessageViewProps {
  message: AssistantMessage
  assistant: AssistantController
  saveStatus: SaveStatus
  lastSavedAt: number | null
  questionLabels: Record<string, string>
  onShowBlock: (blockId: string) => void
  bilingual: boolean
}

function MessageView({ message, assistant, saveStatus, lastSavedAt, questionLabels, onShowBlock, bilingual }: MessageViewProps) {
  const { t } = useI18n()

  switch (message.kind) {
    case 'text':
      return <p className="assistant-msg__text">{message.text}</p>

    case 'notice':
      return (
        <p className={`assistant-msg__notice assistant-msg__notice--${message.tone}`} role={message.tone === 'error' ? 'alert' : undefined}>
          {message.text}
        </p>
      )

    case 'side-stale':
      return (
        <div className="assistant-msg__sync" data-testid="assistant-side-stale">
          <p className="assistant-msg__text">
            {message.status === 'dismissed'
              ? t('assistant.side.staleDismissed')
              : message.status === 'done'
                ? t('assistant.side.staleDone')
                : message.status === 'working'
                  ? t('assistant.side.working')
                  : t(message.blockIds.length === 1 ? 'assistant.side.staleOne' : 'assistant.side.stale', {
                      count: String(message.blockIds.length),
                    })}
          </p>
          {message.status === 'pending' && bilingual ? (
            <div className="assistant-actions">
              <Button
                variant="secondary"
                size="sm"
                disabled={assistant.sending}
                onClick={() => void assistant.updateStaleTranslations(message.id)}
                data-testid="assistant-side-update"
              >
                {t(message.blockIds.length === 1 ? 'assistant.side.updateOne' : 'assistant.side.update', {
                  count: String(message.blockIds.length),
                })}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => assistant.dismissStaleTranslations(message.id)} data-testid="assistant-side-keep">
                {t('assistant.side.keep')}
              </Button>
            </div>
          ) : null}
        </div>
      )

    case 'field-sync':
      return (
        <div className="assistant-msg__sync" data-testid="assistant-field-sync">
          <p className="assistant-msg__text">
            {message.status === 'applied'
              ? t(message.places === 1 ? 'assistant.fieldSyncOne' : 'assistant.fieldSync', {
                  from: truncate(message.from, 40),
                  to: truncate(message.to, 40),
                  count: String(message.places),
                })
              : t('assistant.fieldSyncUndone', { from: truncate(message.from, 40) })}
          </p>
          {message.status === 'applied' ? (
            <div className="assistant-actions">
              <Button variant="ghost" size="sm" onClick={() => assistant.undoFieldSync(message.id)}>
                {t('assistant.proposal.undo')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onShowBlock(Object.keys(message.change.after)[0] ?? '')}>
                {t('assistant.proposal.show')}
              </Button>
            </div>
          ) : null}
        </div>
      )

    case 'generation-notes': {
      const { notes } = message
      return (
        <div className="assistant-notes" data-testid="assistant-generation-notes">
          <p className="assistant-notes__title">{t('assistant.notes.title')}</p>
          {notes.summary ? <p className="assistant-msg__text">{notes.summary}</p> : null}
          {notes.questions.length > 0 ? (
            <div className="assistant-notes__group">
              <p className="assistant-notes__label">{t('assistant.notes.questions')}</p>
              <ul className="assistant-questions">
                {notes.questions.map((question, index) => (
                  <QuestionItem
                    key={`${message.id}-q-${index}`}
                    question={question}
                    fieldLabel={question.fieldId ? questionLabels[question.fieldId] : undefined}
                    disabled={assistant.sending}
                    onAnswer={(value) => assistant.answerQuestion(question, value)}
                  />
                ))}
              </ul>
            </div>
          ) : null}
          {notes.assumptions.length > 0 ? (
            <div className="assistant-notes__group">
              <p className="assistant-notes__label">{t('assistant.notes.assumptions')}</p>
              <ul className="assistant-notes__list">
                {notes.assumptions.map((item, index) => (
                  <li key={`${message.id}-a-${index}`}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {notes.warnings.length > 0 ? (
            <div className="assistant-notes__group assistant-notes__group--warning">
              <p className="assistant-notes__label">{t('assistant.notes.warnings')}</p>
              <ul className="assistant-notes__list">
                {notes.warnings.map((item, index) => (
                  <li key={`${message.id}-w-${index}`}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )
    }

    case 'check':
      return <CheckResultView result={message.result} onShowBlock={onShowBlock} />

    case 'reply':
      return (
        <div className="assistant-reply" data-testid="assistant-reply">
          {message.offline ? <OfflineView info={message.offline} onShowBlock={onShowBlock} /> : null}
          {message.text || message.streaming ? (
            <p className="assistant-msg__text" data-testid={message.streaming ? 'assistant-streaming' : undefined}>
              {message.text}
              {message.streaming ? <span className="assistant-msg__caret" aria-hidden="true" /> : null}
            </p>
          ) : null}
          {message.questions.length > 0 && !message.offline ? (
            <ul className="assistant-questions">
              {message.questions.map((question, index) => (
                <QuestionItem
                  key={`${message.id}-q-${index}`}
                  question={question}
                  fieldLabel={question.fieldId ? questionLabels[question.fieldId] : undefined}
                  disabled={assistant.sending}
                  onAnswer={(value) => assistant.answerQuestion(question, value)}
                />
              ))}
            </ul>
          ) : null}
          {message.fieldUpdates.map((update, index) => (
            <div key={`${message.id}-f-${index}`} className="assistant-actions">
              <Button variant="secondary" size="sm" onClick={() => assistant.applyFieldUpdate(message.id, index)}>
                {t('assistant.fieldUpdate.apply', {
                  field: questionLabels[update.fieldId] ?? update.fieldId,
                  value: truncate(update.value, 40),
                })}
              </Button>
            </div>
          ))}
          {!message.streaming && message.proposals.filter((proposal) => proposal.status === 'pending').length >= 2 ? (
            <ProposalBulkActions
              pending={message.proposals.filter((proposal) => proposal.status === 'pending').length}
              onAcceptAll={() => {
                const pending = message.proposals.filter((proposal) => proposal.status === 'pending').length
                const applied = assistant.acceptAllProposals(message.id)
                const left = pending - applied
                if (left > 0) {
                  assistant.postNotice(
                    t(left === 1 ? 'assistant.proposal.leftPendingOne' : 'assistant.proposal.leftPending', { count: String(left) }),
                  )
                }
              }}
              onRejectAll={() => assistant.rejectAllProposals(message.id)}
            />
          ) : null}
          {message.proposals.map((proposal, index) => (
            <ProposalCard
              key={`${message.id}-p-${index}`}
              proposal={proposal}
              currentText={
                proposal.kind === 'insert'
                  ? proposal.afterBlockId
                    ? assistant.currentBlockText(proposal.afterBlockId)
                    : ''
                  : proposal.kind === 'side'
                    ? assistant.currentSideText(proposal.blockId)
                    : proposal.kind === 'delete' || proposal.kind === 'move'
                      ? assistant.currentBlockText(proposal.blockId)
                      : assistant.currentTargetText(proposal.blockId, proposal.partId)
              }
              anchorText={
                proposal.kind === 'move' && proposal.afterBlockId ? assistant.currentBlockText(proposal.afterBlockId) : null
              }
              sourceText={proposal.kind === 'side' ? assistant.currentBlockText(proposal.blockId) : null}
              partKind={proposal.partId ? assistant.blockType(proposal.blockId) : null}
              waiting={Boolean(message.streaming)}
              saveStatus={saveStatus}
              lastSavedAt={lastSavedAt}
              onAccept={() => assistant.acceptProposal(message.id, index)}
              onReject={() => assistant.rejectProposal(message.id, index)}
              onUndo={() => assistant.undoProposal(message.id, index)}
              onShow={() => {
                const target = proposalShowTarget(proposal)
                if (target) onShowBlock(target)
              }}
            />
          ))}
        </div>
      )
  }
}

function CheckResultView({
  result,
  onShowBlock,
}: {
  result: DocumentCheckResult
  onShowBlock: (blockId: string) => void
}) {
  const { t } = useI18n()
  const issueText = useIssueText()
  const errors = result.issues.filter((issue) => issue.severity === 'error')
  const warnings = result.issues.filter((issue) => issue.severity === 'warning')
  const group = (label: string, issues: DocumentCheckIssue[], tone: 'error' | 'warning') =>
    issues.length > 0 ? (
      <div className={`assistant-notes__group assistant-check__group--${tone}`}>
        <p className="assistant-notes__label">{label}</p>
        <ul className="assistant-notes__list">
          {issues.map((issue) => (
            <li key={issue.id} className="assistant-check__issue">
              <span>{issueText(issue)}</span>
              {issue.blockId ? (
                <button type="button" className="assistant-panel__link" onClick={() => onShowBlock(issue.blockId ?? '')}>
                  {t('check.show')}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    ) : null

  return (
    <div className="assistant-notes assistant-check" data-testid="assistant-check-result">
      <p className="assistant-notes__title">{t('check.title')}</p>
      {result.local ? <p className="assistant-msg__notice assistant-msg__notice--info">{t('check.local')}</p> : null}
      {result.issues.length === 0 ? (
        <p className="assistant-msg__text">✓ {t('check.allGood')}</p>
      ) : (
        <p className="assistant-msg__text">
          {t('check.summary', { errors: String(result.summary.errors), warnings: String(result.summary.warnings) })}
        </p>
      )}
      {group(t('check.errors'), errors, 'error')}
      {group(t('check.warnings'), warnings, 'warning')}
    </div>
  )
}

function OfflineView({ info, onShowBlock }: { info: AssistantOfflineInfo; onShowBlock: (blockId: string) => void }) {
  const { t } = useI18n()
  const reasonKey =
    info.reason === 'demo'
      ? 'assistant.offline.demo'
      : info.reason === 'quota'
        ? 'assistant.offline.quota'
        : info.reason === 'rate-limit'
          ? 'assistant.offline.rateLimit'
          : 'assistant.offline.unavailable'
  const nothingFound = info.emptyRequired.length === 0 && info.placeholders.length === 0
  return (
    <div className="assistant-offline" data-testid="assistant-offline">
      <p className="assistant-msg__notice assistant-msg__notice--info">{t(reasonKey)}</p>
      {nothingFound ? <p className="assistant-msg__text">{t('assistant.offline.allGood')}</p> : null}
      {info.emptyRequired.length > 0 ? (
        <ul className="assistant-notes__list">
          {info.emptyRequired.map((field) => (
            <li key={field.fieldId}>{t('assistant.offline.emptyRequired', { label: field.label })}</li>
          ))}
        </ul>
      ) : null}
      {info.placeholders.length > 0 ? (
        <>
          <p className="assistant-msg__text">
            {t(info.placeholders.length === 1 ? 'assistant.offline.placeholdersOne' : 'assistant.offline.placeholders', {
              count: String(info.placeholders.length),
            })}
          </p>
          <ul className="assistant-notes__list">
            {info.placeholders.map((hit, index) => (
              <li key={`${hit.blockId}-${index}`}>
                <button
                  type="button"
                  className="assistant-panel__link assistant-panel__link--wrap"
                  onClick={() => onShowBlock(hit.blockId)}
                >
                  {shortBlanks(hit.context)}
                  <strong>{shortBlanks(hit.text)}</strong>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}

function QuestionItem({
  question,
  fieldLabel,
  disabled,
  onAnswer,
}: {
  question: AssistantQuestion
  fieldLabel?: string
  disabled: boolean
  onAnswer: (value: string) => void
}) {
  const { t } = useI18n()
  const [value, setValue] = useState('')
  const [answered, setAnswered] = useState(false)
  return (
    <li className="assistant-question">
      <p className="assistant-question__text">
        {question.question}
        {fieldLabel ? <span className="assistant-question__field"> · {fieldLabel}</span> : null}
      </p>
      {answered ? (
        <p className="assistant-question__answered">✓ {value}</p>
      ) : (
        <form
          className="assistant-question__form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!value.trim()) return
            onAnswer(value)
            setAnswered(true)
          }}
        >
          <input
            className="assistant-question__input"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('assistant.question.answerPlaceholder')}
            aria-label={question.question}
          />
          <Button type="submit" size="sm" variant="secondary" disabled={disabled || !value.trim()}>
            {t('assistant.question.answer')}
          </Button>
        </form>
      )}
    </li>
  )
}

/** Where "Show in document" goes: the new paragraph once inserted, else the block it goes after. */
function proposalShowTarget(proposal: AssistantProposal): string {
  if (proposal.kind !== 'insert') return proposal.blockId
  return proposal.change?.added?.[0] ?? proposal.afterBlockId ?? ''
}

function ProposalBulkActions({
  pending,
  onAcceptAll,
  onRejectAll,
}: {
  pending: number
  onAcceptAll: () => void
  onRejectAll: () => void
}) {
  const { t } = useI18n()
  return (
    <div className="assistant-actions assistant-actions--bulk" data-testid="assistant-bulk">
      <Button variant="primary" size="sm" onClick={onAcceptAll} data-testid="assistant-accept-all">
        {t('assistant.proposal.acceptAll', { count: String(pending) })}
      </Button>
      <Button variant="ghost" size="sm" onClick={onRejectAll} data-testid="assistant-reject-all">
        {t('assistant.proposal.rejectAll')}
      </Button>
    </div>
  )
}

function ProposalCard({
  proposal,
  currentText,
  anchorText = null,
  sourceText = null,
  partKind,
  waiting = false,
  saveStatus,
  lastSavedAt,
  onAccept,
  onReject,
  onUndo,
  onShow,
}: {
  proposal: AssistantProposal
  currentText: string | null
  /** A move: the text of the block it goes after. */
  anchorText?: string | null
  /** A side translation: the paragraph it translates. */
  sourceText?: string | null
  /** Set when the change rewrites one list item or table cell. */
  partKind: string | null
  /** The answer is still arriving: the change can be read but not applied yet. */
  waiting?: boolean
  saveStatus: SaveStatus
  lastSavedAt: number | null
  onAccept: () => void
  onReject: () => void
  onUndo: () => void
  onShow: () => void
}) {
  const { t } = useI18n()
  const isSide = proposal.kind === 'side'
  const isInsert = proposal.kind === 'insert'
  const isDelete = proposal.kind === 'delete'
  const isMove = proposal.kind === 'move'
  // Written onto nothing: the text is shown as new (a first translation, or a new clause).
  const isNew = isInsert || (isSide && !proposal.baseText)
  // An insert has nothing to go stale: the anchor only says where it goes.
  const stale = !isInsert && proposal.status === 'pending' && currentText !== null && currentText !== proposal.baseText
  // A removal shows the text that goes; a move, the text that moves (shortened).
  const segments = isDelete
    ? [{ type: 'removed' as const, text: proposal.baseText }]
    : isMove
      ? [{ type: 'same' as const, text: truncate(proposal.baseText, 160) }]
      : isNew
        ? [{ type: 'added' as const, text: proposal.newText }]
        : diffWords(proposal.baseText, proposal.newText)
  const titleKey = isInsert
    ? proposal.blockType === 'heading'
      ? 'assistant.proposal.headingTitle'
      : 'assistant.proposal.insertTitle'
    : isDelete
      ? 'assistant.proposal.deleteTitle'
      : isMove
        ? 'assistant.proposal.moveTitle'
        : isSide
          ? 'assistant.side.proposalTitle'
          : 'assistant.proposal.title'

  let appliedState: string | null = null
  if (proposal.status === 'accepted') {
    // Applied in an earlier session (a conversation reopened later): saved since.
    const saved =
      proposal.appliedAt === undefined ||
      (lastSavedAt !== null &&
      proposal.appliedAt !== undefined &&
      lastSavedAt >= proposal.appliedAt &&
      (saveStatus === 'saved' || saveStatus === 'idle'))
    appliedState = saved
      ? t('assistant.proposal.saved')
      : saveStatus === 'error' || saveStatus === 'conflict' || saveStatus === 'offline'
        ? t('assistant.proposal.notSaved')
        : t('assistant.proposal.saving')
  }

  return (
    <div className={`assistant-proposal assistant-proposal--${proposal.status}`} data-testid="assistant-proposal">
      <p className="assistant-notes__label">{t(titleKey)}</p>
      {proposal.reason ? <p className="assistant-msg__text">{proposal.reason}</p> : null}
      {isSide && sourceText ? (
        <p className="assistant-proposal__where" data-testid="assistant-proposal-source">
          {t('assistant.side.for', { text: truncate(sourceText, 60) })}
        </p>
      ) : null}
      {partKind === 'list' || partKind === 'table' ? (
        <p className="assistant-proposal__where" data-testid="assistant-proposal-part">
          {t(partKind === 'list' ? 'assistant.proposal.inListItem' : 'assistant.proposal.inTableCell')}
        </p>
      ) : null}
      {isInsert && currentText !== null ? (
        <p className="assistant-proposal__where" data-testid="assistant-proposal-where">
          {proposal.afterBlockId && currentText
            ? t('assistant.proposal.insertAfter', { text: truncate(currentText, 60) })
            : t('assistant.proposal.insertAtEnd')}
        </p>
      ) : null}
      {isMove ? (
        <p className="assistant-proposal__where" data-testid="assistant-proposal-where">
          {proposal.afterBlockId
            ? t('assistant.proposal.moveAfter', { text: truncate(anchorText ?? '', 60) })
            : t('assistant.proposal.moveToTop')}
        </p>
      ) : null}
      <p
        className={`assistant-diff${isNew ? ' assistant-diff--insert' : ''}${isDelete ? ' assistant-diff--delete' : ''}`}
        aria-label={t(titleKey)}
      >
        {segments.map((segment, index) =>
          segment.type === 'same' ? (
            <span key={index}>{segment.text}</span>
          ) : segment.type === 'added' ? (
            <ins key={index} className="assistant-diff__added">
              {segment.text}
            </ins>
          ) : (
            <del key={index} className="assistant-diff__removed">
              {segment.text}
            </del>
          ),
        )}
      </p>
      {stale ? <p className="assistant-msg__notice assistant-msg__notice--error">{t('assistant.proposal.stale')}</p> : null}
      {currentText === null && proposal.status === 'pending' ? (
        <p className="assistant-msg__notice assistant-msg__notice--error">{t('assistant.blockGone')}</p>
      ) : null}

      <div className="assistant-actions">
        {proposal.status === 'pending' ? (
          <>
            <Button
              variant="primary"
              size="sm"
              disabled={currentText === null || waiting}
              title={waiting ? t('assistant.proposal.waiting') : undefined}
              onClick={onAccept}
              data-testid="assistant-proposal-accept"
            >
              {stale ? t('assistant.proposal.applyAnyway') : t('assistant.proposal.accept')}
            </Button>
            <Button variant="ghost" size="sm" disabled={waiting} onClick={onReject}>
              {t('assistant.proposal.reject')}
            </Button>
          </>
        ) : null}
        {/* Undo works in the session that applied the change (a conversation reopened later has no undo data). */}
        {proposal.status === 'accepted' && proposal.change ? (
          <Button variant="ghost" size="sm" onClick={onUndo} data-testid="assistant-proposal-undo">
            {t('assistant.proposal.undo')}
          </Button>
        ) : null}
        {currentText !== null ? (
          <Button variant="ghost" size="sm" onClick={onShow}>
            {t('assistant.proposal.show')}
          </Button>
        ) : null}
      </div>
      {appliedState ? (
        <p className="assistant-proposal__state" data-testid="assistant-proposal-state">
          {appliedState}
        </p>
      ) : null}
      {proposal.status === 'rejected' ? <p className="assistant-proposal__state">{t('assistant.proposal.rejected')}</p> : null}
      {proposal.status === 'undone' ? (
        <p className="assistant-proposal__state">
          {t(isDelete ? 'assistant.proposal.undoneDelete' : isMove ? 'assistant.proposal.undoneMove' : 'assistant.proposal.undone')}
        </p>
      ) : null}
    </div>
  )
}
