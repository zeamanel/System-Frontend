import { LOCALES, type Locale } from '../../i18n/locales'
import { apiClient, ApiError, UnauthenticatedError, VersionConflictError } from '../api'
import { generateKey, generationDocumentKey } from '../api/idempotency'
import { logout } from '../api/endpoints/auth'
import {
  createDocument as createDocumentEndpoint,
  deleteDocument as deleteDocumentEndpoint,
  duplicateDocument as duplicateDocumentEndpoint,
  saveDocumentAsTemplate as saveDocumentAsTemplateEndpoint,
  getDocument as fetchDocumentEndpoint,
  listDocumentVersions as fetchDocumentVersionsEndpoint,
  getDocumentVersion as getDocumentVersionEndpoint,
  listDocuments as fetchDocumentsEndpoint,
  setDocumentSharing,
  renameDocument as renameDocumentEndpoint,
  restoreDocument as restoreDocumentEndpoint,
  restoreDocumentVersion as restoreDocumentVersionEndpoint,
  updateDocument as updateDocumentEndpoint,
  type DocumentApiRecord,
} from '../api/endpoints/documents'
import {
  createGenerationRequest as createGenerationEndpoint,
  getGenerationRequest as fetchGenerationEndpoint,
  getGenerationUsage as fetchGenerationUsageEndpoint,
} from '../api/endpoints/generation'
import { clearSyncedUserCache, ensureSyncedUser } from '../api/sync-user'
import { isNetworkFailure } from '../offline/network'
import { reportNetworkFailure, reportNetworkSuccess } from '../offline/connection'
import { clearOfflineData, forgetDocument, keepDocument, offlineRead, offlineWrite } from '../offline/store'
import {
  sendPasswordReset,
  signInWithGoogle,
  signInWithPassword,
  signOutOfFirebase,
  signUpWithPassword,
  subscribeToAuthState,
  waitForAuthState,
} from '../api/auth-store'
import { DocumentConflictError, ExportUnavailableError } from './errors'
import { matchesCategory, toSummary, toDetail } from './fixtures/template-filtering'
import { createSearchMatcher, matchesSearch } from '../search/text'

/** Built-in templates, used only when the backend lacks one; loaded on first use (keeps them out of the startup bundle). */
type FallbackTemplates = TemplateFixture[] | (() => Promise<TemplateFixture[]>)
const loadBuiltInTemplates = (): Promise<TemplateFixture[]> =>
  import('../fixtures/templates').then((module) => module.FIXTURE_TEMPLATES)
import type {
  DataSourceTag,
  AppNotification,
  CreateDocumentPayload,
  DocumentDetailRecord,
  DocumentRecord,
  DocumentVersionContent,
  DocumentVersionSnapshot,
  DocumentsRepository,
  ExportsRepository,
  FavoritesRepository,
  GenerationRepository,
  NotificationsRepository,
  MyInvitations,
  OrganizationInvitation,
  OrganizationMember,
  OrganizationProfile,
  OrganizationRepository,
  OrganizationRole,
  PaginatedResult,
  PreferencesRepository,
  Repositories,
  SessionRepository,
  SessionUser,
  TemplateCategory,
  TemplateDetail,
  DocumentListOptions,
  UsageInfo,
  TemplateFixture,
  TemplateListOptions,
  TemplatePreviewInfo,
  TemplateStatus,
  TemplateSummary,
  TemplatesRepository,
  UpdateDocumentPayload,
  UsageRepository,
  MediaKind,
  MediaRecord,
  MediaRepository,
} from './types'
import { DOCUMENTS_PAGE_SIZE } from './types'
import { matchesDocumentKind } from '../templates/document-type'
import type {
  ExportRequest,
  ExportRequestInput,
  GenerationRequest,
  GenerationRequestInput,
  GenerationUsage,
  UpdateUserPreferencesInput,
  UserPreferences,
} from '../../types/api'
import type { CountryCode } from '../geo'
import type { DocumentLanguage } from '../languages'
import { stashPendingNotes } from '../assistant/pending-notes'
import {
  addOrganizationMember,
  answerMyInvitation,
  createOrganization as createOrganizationEndpoint,
  getOrganization as getOrganizationEndpoint,
  listMyInvitations,
  listOrganizationInvitations,
  listOrganizationMembers,
  removeOrganizationMember,
  revokeOrganizationInvitation,
  replaceSignatories as replaceSignatoriesEndpoint,
  setOrganizationMemberRole,
  updateOrganization as updateOrganizationEndpoint,
} from '../api/endpoints/organization'
import { normalizeOrganization } from '../organization/profile'
import { readFinal } from '../finals/client'
import { deleteMedia, getMediaBlob, uploadMedia } from '../api/endpoints/media'
import { isDocumentStyleId } from '../editor/default-look'

/**
 * API-backed repositories over the live Cloud Run backend
 * (VITE_DATA_SOURCE=http). Raw HTTP shapes live in `lib/api/endpoints/*`;
 * this layer maps them onto the SAME domain interfaces the fixture
 * repositories satisfy, so hooks and pages never know which mode is active.
 *
 * Backend gaps are handled honestly per surface:
 * - preferences & favorites — local-first graceful degradation (see class
 *   docs); remote sync re-engages automatically once endpoints ship.
 * - organization — stub that throws (backend Phase 6 territory).
 * - notifications & exports — real errors surface in existing UI states.
 */

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = globalThis.localStorage?.getItem(key)
    if (raw === null || raw === undefined) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value))
  } catch {
    // Storage unavailable — local fallback simply won't persist
  }
}

async function nullOnNotFound<T>(run: () => Promise<T>): Promise<T | null> {
  try {
    return await run()
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 401)) {
      return null
    }
    throw error
  }
}

interface TemplateApiRecord {
  id: string
  slug?: string
  documentTypeId?: string
  defaultStyle?: string
  category: string
  title: string
  description: string
  iconKey?: string
  questionCount?: number
  country?: string
  language?: string
  supportedLanguages?: string[]
  region?: string
  institution?: string
  version?: string
  status?: TemplateStatus
  canUse?: boolean
  preview?: TemplatePreviewInfo
  popularity?: number
  createdAt?: string
  updatedAt?: string
}

interface TemplateDetailApiRecord extends TemplateApiRecord {
  questions?: {
    id: string
    label: string
    labelAr?: string
    required?: boolean
    type?: string
    fills?: string
    accepts?: string[]
    options?: { value: string; label: string }[]
    dataSource?: DataSourceTag
  }[]
}

// ---------- Documents ----------

/** The editor serializes content to a JSON string; the backend expects an object. */
function parseContent(content: string | undefined): unknown {
  if (content === undefined) return undefined
  try {
    return JSON.parse(content)
  } catch {
    return content
  }
}

function mapDocument(record: DocumentApiRecord): DocumentRecord {
  return {
    id: record.id,
    title: record.title,
    templateId: record.templateId ?? null,
    templateTitle: record.templateTitle ?? '',
    status: record.status,
    kind: record.kind === 'design' ? 'design' : 'text',
    language: record.language,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    shared: record.shared === true,
    access: record.access === 'view' ? 'view' : 'owner',
    ...(record.access === 'view' ? { ownerName: record.ownerName ?? '' } : {}),
    ...(record.isTemplate ? { isTemplate: true } : {}),
  }
}

function mapDocumentDetail(record: DocumentApiRecord): DocumentDetailRecord {
  return {
    ...mapDocument(record),
    content: record.content ?? null,
    answers: record.answers,
    final: readFinal(record.final),
  }
}

function mapTemplate(record: TemplateApiRecord): TemplateSummary {
  return {
    id: record.id,
    slug: record.slug ?? record.id,
    documentTypeId: record.documentTypeId ?? record.id,
    title: record.title,
    description: record.description,
    category: record.category as TemplateCategory,
    iconKey: record.iconKey ?? 'document',
    questionCount: record.questionCount ?? 0,
    country: (record.country as CountryCode) ?? 'ET',
    language: (record.language as DocumentLanguage) ?? 'en',
    supportedLanguages: (record.supportedLanguages as DocumentLanguage[]) ?? ['en', 'am'],
    displayLanguage: (record.language as DocumentLanguage) ?? 'en',
    metadataLanguage: (record.language as DocumentLanguage) ?? 'en',
    generatedDocumentLanguage: (record.language as DocumentLanguage) ?? 'en',
    htmlTemplateVersion: record.version ? `html5-a4-v${record.version}` : 'html5-a4-v1.0',
    ...(isDocumentStyleId(record.defaultStyle) ? { defaultStyle: record.defaultStyle } : {}),
    region: record.region,
    institution: record.institution,
    version: record.version ?? '1.0',
    status: record.status ?? 'available',
    canUse: record.canUse ?? true,
    preview: record.preview ?? { summary: record.description },
    popularity: record.popularity ?? 50,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

/**
 * The backend's only server-side template parameter is `locale`; category,
 * search, language, region etc. are applied client-side with the same
 * observable semantics as fixture mode.
 *
 * Search matches every language, not only the interface one: `otherLanguages`
 * holds each template's titles and descriptions in the other two languages, so
 * Amharic words find templates while the interface is in English (and the
 * other way round). Matching folds same-sounding Amharic letters and common
 * word forms (lib/search/text). `relevance` puts title matches first, then
 * the backend's popularity order.
 */
export function applyTemplateOptions(
  templates: TemplateSummary[],
  options: TemplateListOptions | undefined,
  favoriteIds: string[],
  otherLanguages?: ReadonlyMap<string, { titles: string[]; descriptions: string[] }>,
): TemplateSummary[] {
  const matcher = createSearchMatcher(options?.search)
  const titleMatch = new Map<string, boolean>()
  const filtered = templates.filter((template) => {
    if (!matchesCategory(template.category, options?.category)) return false
    if (matcher) {
      const other = otherLanguages?.get(template.id)
      const found = matcher(
        template.title,
        template.description,
        template.documentTypeId.replace(/_/g, ' '),
        ...(other?.titles ?? []),
        ...(other?.descriptions ?? []),
      )
      if (!found) return false
      titleMatch.set(template.id, [template.title, ...(other?.titles ?? [])].some((title) => matcher(title)))
    }
    if (options?.language && options.language !== 'all') {
      const hasLanguage =
        template.language === options.language ||
        template.supportedLanguages.includes(options.language as DocumentLanguage)
      if (!hasLanguage) return false
    }
    if (options?.country && options.country !== 'all' && template.country !== options.country) {
      return false
    }
    if (options?.region && options.region !== 'all' && template.region !== options.region) {
      return false
    }
    if (
      options?.institution &&
      options.institution !== 'all' &&
      template.institution !== options.institution
    ) {
      return false
    }
    if (
      options?.documentType &&
      options.documentType !== 'all' &&
      !matchesDocumentKind(template.documentTypeId, options.documentType)
    ) {
      return false
    }
    if (options?.favoritesOnly && !favoriteIds.includes(template.id)) return false
    return true
  })

  const sortBy = options?.sortBy ?? (options?.search ? 'relevance' : 'popularity')
  const sorted = [...filtered]
  if (sortBy === 'name') {
    sorted.sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()))
  } else if (sortBy === 'recent') {
    sorted.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
  } else if (sortBy === 'relevance' && matcher) {
    const rank = (template: TemplateSummary) => (titleMatch.get(template.id) ? 1 : 0)
    sorted.sort((a, b) => rank(b) - rank(a) || b.popularity - a.popularity)
  } else {
    sorted.sort((a, b) => b.popularity - a.popularity)
  }
  return sorted
}

/** How long the other languages' template texts are kept for searching. */
const OTHER_LANGUAGE_TTL_MS = 5 * 60 * 1000

/**
 * Built-in template ids the app once listed that are copies of backend
 * templates: old links and favourites open the backend template instead.
 */
const TEMPLATE_ALIASES: Record<string, string> = {
  'rental-agreement': 'lease-agreement',
  'residential-lease-oromoo': 'lease-agreement',
  invoice: 'commercial-invoice',
  receipt: 'payment-receipt',
  'personal-affidavit': 'sworn-affidavit-declaration',
  'application-letter': 'official-application-letter',
  'certificate-of-service': 'work-experience-certificate',
}

/**
 * Loads from the server and keeps a copy on this device; when the server
 * cannot be reached, answers with the kept copy (offline work). Refusals
 * (404, 403, …) are never hidden.
 */
async function withOfflineCopy<T>(
  key: string,
  load: () => Promise<T>,
  keep: (value: T) => Promise<void> = (value) => offlineWrite(key, value),
): Promise<T> {
  let value: T
  try {
    value = await load()
  } catch (error) {
    if (!isNetworkFailure(error)) throw error
    reportNetworkFailure()
    const kept = await offlineRead<T>(key)
    if (kept !== null) return kept
    throw error
  }
  reportNetworkSuccess()
  void keep(value).catch(() => undefined)
  return value
}

/** The kept copy of a document after a change made online (a response may leave the text out). */
async function refreshKeptDocument(id: string, result: DocumentDetailRecord, savedContent?: string | null): Promise<void> {
  const kept = await offlineRead<DocumentDetailRecord>(`document:${id}`)
  const content = result.content ?? savedContent ?? kept?.content ?? null
  if (content === null && !kept) return
  await keepDocument(id, { ...kept, ...result, content, answers: result.answers ?? kept?.answers })
}

class HttpTemplatesRepository implements TemplatesRepository {
  constructor(
    private readonly getFavoriteIds: () => Promise<string[]>,
    fallback: FallbackTemplates = loadBuiltInTemplates,
  ) {
    this.fallback = fallback
  }

  private fallback: FallbackTemplates
  private fallbackLoad: Promise<TemplateFixture[]> | null = null

  private fallbackFixtures(): Promise<TemplateFixture[]> {
    if (Array.isArray(this.fallback)) return Promise.resolve(this.fallback)
    // Load once; a failed load (offline) is retried next time instead of cached.
    this.fallbackLoad ??= this.fallback().catch((error: unknown) => {
      this.fallbackLoad = null
      throw error
    })
    return this.fallbackLoad
  }

  private async fallbackFixturesOrNone(): Promise<TemplateFixture[]> {
    try {
      return await this.fallbackFixtures()
    } catch {
      return []
    }
  }

  private async fetchAll(locale: Locale): Promise<TemplateSummary[]> {
    let apiTemplates: TemplateSummary[] = []
    try {
      apiTemplates = await withOfflineCopy(
        `templates:${locale}`,
        async () => {
          const records = await apiClient.get<TemplateApiRecord[]>('/templates', {
            query: { locale },
            auth: 'optional',
          })
          return (Array.isArray(records) ? records : []).map(mapTemplate)
        },
        // An empty answer is not worth keeping over a real list.
        (list) => (list.length > 0 ? offlineWrite(`templates:${locale}`, list) : Promise.resolve()),
      )
    } catch {
      apiTemplates = []
    }

    // When the backend answers, its catalogue is the catalogue: a built-in template it
    // does not know could be opened but never used (creating its document fails).
    // The built-in list stands in only while the backend cannot be reached.
    if (apiTemplates.length > 0) return apiTemplates

    const seenSlugs = new Set<string>()
    const seenIds = new Set<string>()
    const result: TemplateSummary[] = []

    for (const t of apiTemplates) {
      if (t.slug) seenSlugs.add(t.slug)
      if (t.id) seenIds.add(t.id)
      result.push(t)
    }

    for (const fixture of await this.fallbackFixturesOrNone()) {
      const slug = fixture.slug ?? fixture.id
      if (seenSlugs.has(slug) || seenIds.has(fixture.id)) {
        continue
      }
      seenSlugs.add(slug)
      seenIds.add(fixture.id)
      result.push(toSummary(fixture, locale))
    }

    return result
  }

  private otherLanguageCache = new Map<Locale, { at: number; list: Promise<TemplateSummary[]> }>()

  /** The template list in another language, fetched once and reused for a few minutes while searching. */
  private cachedList(locale: Locale): Promise<TemplateSummary[]> {
    const hit = this.otherLanguageCache.get(locale)
    if (hit && Date.now() - hit.at < OTHER_LANGUAGE_TTL_MS) return hit.list
    const list = this.fetchAll(locale).catch(() => [] as TemplateSummary[])
    this.otherLanguageCache.set(locale, { at: Date.now(), list })
    return list
  }

  /** Each template's titles and descriptions in the languages other than `locale`. */
  private async otherLanguageTexts(locale: Locale): Promise<Map<string, { titles: string[]; descriptions: string[] }>> {
    const lists = await Promise.all(LOCALES.filter((other) => other !== locale).map((other) => this.cachedList(other)))
    const texts = new Map<string, { titles: string[]; descriptions: string[] }>()
    for (const list of lists) {
      for (const template of list) {
        const entry = texts.get(template.id) ?? { titles: [], descriptions: [] }
        entry.titles.push(template.title)
        entry.descriptions.push(template.description)
        texts.set(template.id, entry)
      }
    }
    return texts
  }

  private async filterAll(
    locale: Locale,
    options?: TemplateListOptions,
  ): Promise<TemplateSummary[]> {
    const searching = Boolean(options?.search?.trim())
    const [all, favoriteIds, otherLanguages] = await Promise.all([
      this.fetchAll(locale),
      options?.favoritesOnly ? this.getFavoriteIds() : Promise.resolve([]),
      searching ? this.otherLanguageTexts(locale) : Promise.resolve(undefined),
    ])
    return applyTemplateOptions(all, options, favoriteIds, otherLanguages)
  }

  async list(locale: Locale, options?: TemplateListOptions): Promise<TemplateSummary[]> {
    const filtered = await this.filterAll(locale, options)
    if (options?.page && options?.pageSize) {
      const start = (options.page - 1) * options.pageSize
      return filtered.slice(start, start + options.pageSize)
    }
    return filtered
  }

  async listPaginated(
    locale: Locale,
    options?: TemplateListOptions,
  ): Promise<PaginatedResult<TemplateSummary>> {
    const filtered = await this.filterAll(locale, options)
    const page = options?.page ?? 1
    const pageSize = options?.pageSize ?? 8
    return {
      items: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.ceil(filtered.length / pageSize) || 1,
    }
  }

  async recommended(locale: Locale): Promise<TemplateSummary[]> {
    // The backend returns templates sorted by popularity descending.
    return (await this.fetchAll(locale)).slice(0, 4)
  }

  async get(id: string, locale: Locale): Promise<TemplateDetail | null> {
    // Built-in templates that were copies of backend ones open the backend template.
    const lookup = TEMPLATE_ALIASES[id] ?? id
    const keptKey = `template:${locale}:${lookup}`
    let reached = false
    try {
      const record = await nullOnNotFound(() =>
        apiClient.get<TemplateDetailApiRecord>(
          `/templates/${encodeURIComponent(lookup)}`,
          { query: { locale }, auth: 'optional' },
        ),
      )
      reached = true
      reportNetworkSuccess()
      if (record) {
        const detail = {
          ...mapTemplate(record),
          questions: (record.questions ?? []).map((question) => ({
            id: question.id,
            label: question.label,
            ...(question.labelAr ? { labelAr: question.labelAr } : {}),
            required: question.required ?? false,
            type: question.type,
            ...(question.fills ? { fills: question.fills } : {}),
            ...(question.accepts?.length ? { accepts: question.accepts } : {}),
            ...(question.options?.length ? { options: question.options } : {}),
            ...(question.dataSource ? { dataSource: question.dataSource } : {}),
          })),
        } satisfies TemplateDetail
        void offlineWrite(keptKey, detail).catch(() => undefined)
        return detail
      }
    } catch (error) {
      // The backend cannot be reached: the copy kept on this device, else the built-in templates.
      if (isNetworkFailure(error)) {
        reportNetworkFailure()
        const kept = await offlineRead<TemplateDetail>(keptKey)
        if (kept) return kept
      }
    }
    // The backend answered that it does not have this template: it cannot be used.
    if (reached) return null

    const fixture = (await this.fallbackFixturesOrNone()).find(
      (f) => f.id === id || f.slug === id || f.documentTypeId === id,
    )
    if (fixture) {
      return toDetail(fixture, locale)
    }

    return null
  }
}

/** Translates the client's VersionConflictError into the editor-facing error. */
function mapVersionConflict(error: unknown): unknown {
  if (error instanceof VersionConflictError) {
    throw new DocumentConflictError(error.message, undefined, error.currentVersion)
  }
  return error
}

class HttpDocumentsRepository implements DocumentsRepository {
  /** The whole list as last seen online, for working offline. */
  private async keptList(error: unknown): Promise<DocumentRecord[]> {
    if (!isNetworkFailure(error)) throw error
    reportNetworkFailure()
    const kept = await offlineRead<DocumentRecord[]>('documents:list')
    if (!kept) throw error
    return kept
  }

  async list(options?: DocumentListOptions): Promise<DocumentRecord[]> {
    const search = options?.search?.trim()
    // A later page is only read online: what is kept for offline work is the newest page.
    if (options?.offset) {
      return (await fetchDocumentsEndpoint({ ...(search ? { search } : {}), limit: DOCUMENTS_PAGE_SIZE, offset: options.offset })).map(mapDocument)
    }
    if (!search) {
      // Backend returns a bare array (totals via X-Total-Count when needed).
      return withOfflineCopy('documents:list', async () => (await fetchDocumentsEndpoint({ limit: DOCUMENTS_PAGE_SIZE })).map(mapDocument))
    }
    try {
      const records = await fetchDocumentsEndpoint({ search, limit: DOCUMENTS_PAGE_SIZE })
      reportNetworkSuccess()
      return records.map(mapDocument)
    } catch (error) {
      // Offline: search the kept list by title.
      return (await this.keptList(error)).filter((document) => matchesSearch(search, document.title))
    }
  }

  async recent(limit: number): Promise<DocumentRecord[]> {
    let documents: DocumentRecord[]
    try {
      const records = await fetchDocumentsEndpoint({
        limit: Math.min(Math.max(limit, 1), 200),
      })
      reportNetworkSuccess()
      documents = records.map(mapDocument)
    } catch (error) {
      documents = await this.keptList(error)
    }
    return documents.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit)
  }

  async get(id: string): Promise<DocumentDetailRecord | null> {
    let record: DocumentApiRecord | null
    try {
      record = await nullOnNotFound(() => fetchDocumentEndpoint(id))
    } catch (error) {
      if (!isNetworkFailure(error)) throw error
      reportNetworkFailure()
      const kept = await offlineRead<DocumentDetailRecord>(`document:${id}`)
      if (kept) return kept
      throw error
    }
    reportNetworkSuccess()
    const document = record ? mapDocumentDetail(record) : null
    // Kept for offline work; a document the server no longer has is forgotten.
    void (document ? keepDocument(id, document) : forgetDocument(id)).catch(() => undefined)
    return document
  }

  async create(payload: CreateDocumentPayload): Promise<DocumentRecord> {
    const record = await createDocumentEndpoint(
      {
        ...(payload.kind ? { kind: payload.kind } : {}),
        templateId: payload.templateId,
        documentTypeId: payload.documentTypeId,
        title: payload.title,
        language: payload.language,
        answers: payload.answers,
        content: parseContent(payload.content),
      },
      // One key per user action; retries reuse the caller-provided key.
      payload.idempotencyKey ?? generateKey(),
    )
    return mapDocument(record)
  }

  async update(
    id: string,
    payload: UpdateDocumentPayload,
  ): Promise<DocumentDetailRecord> {
    try {
      const record = await updateDocumentEndpoint(
        id,
        {
          title: payload.title,
          content: payload.content !== undefined ? parseContent(payload.content) : undefined,
          language: payload.language,
          answers: payload.answers,
        },
        payload.baseVersion,
      )
      const result = mapDocumentDetail(record)
      void refreshKeptDocument(id, result, payload.content).catch(() => undefined)
      return result
    } catch (error) {
      throw mapVersionConflict(error)
    }
  }

  async rename(
    id: string,
    title: string,
    ifMatch?: number,
  ): Promise<DocumentDetailRecord> {
    try {
      const record = await renameDocumentEndpoint(id, title, ifMatch)
      const result = mapDocumentDetail(record)
      void refreshKeptDocument(id, result).catch(() => undefined)
      return result
    } catch (error) {
      throw mapVersionConflict(error)
    }
  }

  async duplicate(id: string, title?: string): Promise<DocumentDetailRecord> {
    const record = await duplicateDocumentEndpoint(id, title)
    return mapDocumentDetail(record)
  }

  async restore(id: string): Promise<DocumentDetailRecord> {
    const record = await restoreDocumentEndpoint(id)
    return mapDocumentDetail(record)
  }

  async versions(id: string): Promise<DocumentVersionSnapshot[]> {
    return fetchDocumentVersionsEndpoint(id)
  }

  async versionContent(id: string, version: number): Promise<DocumentVersionContent | null> {
    return nullOnNotFound(() => getDocumentVersionEndpoint(id, version))
  }

  async restoreVersion(id: string, version: number): Promise<DocumentDetailRecord> {
    try {
      const record = await restoreDocumentVersionEndpoint(id, version)
      const result = mapDocumentDetail(record)
      void refreshKeptDocument(id, result).catch(() => undefined)
      return result
    } catch (error) {
      throw mapVersionConflict(error)
    }
  }

  async delete(id: string): Promise<void> {
    await deleteDocumentEndpoint(id)
    void forgetDocument(id).catch(() => undefined)
  }

  async listShared(options?: DocumentListOptions): Promise<DocumentRecord[]> {
    // An older backend ignores `scope` and returns the caller's own documents
    // without a `shared` flag: only records marked shared count.
    const records = await nullOnNotFound(() => 
      fetchDocumentsEndpoint({
        search: options?.search,
        limit: DOCUMENTS_PAGE_SIZE,
        ...(options?.offset ? { offset: options.offset } : {}),
        scope: 'shared',
      }),
    )
    return (records ?? []).filter((record) => record.shared === true).map(mapDocument)
  }

  async setSharing(id: string, shared: boolean): Promise<DocumentDetailRecord> {
    return mapDocumentDetail(await setDocumentSharing(id, shared))
  }

  async listTemplates(): Promise<DocumentRecord[]> {
    // An older backend ignores `scope` and returns ordinary documents: only records marked as templates count.
    const records = await nullOnNotFound(() => fetchDocumentsEndpoint({ limit: 200, scope: 'templates' }))
    return (records ?? []).filter((record) => record.isTemplate === true).map(mapDocument)
  }

  async saveAsTemplate(id: string, title?: string): Promise<DocumentDetailRecord> {
    return mapDocumentDetail(await saveDocumentAsTemplateEndpoint(id, title))
  }
}

/**
 * HTTP export boundary (`POST /exports`). The backend endpoint is a declared
 * dependency of the separate backend repository; until it ships, calls fail
 * with ApiError and the UI surfaces the failure honestly (browser print
 * fallback).
 */
class HttpExportsRepository implements ExportsRepository {
  async createRequest(input: ExportRequestInput): Promise<ExportRequest> {
    try {
      return await apiClient.post<ExportRequest>('/exports', input, { auth: 'required' })
    } catch (error) {
      // 422: format not offered. A 404 for the route itself: no export service on this backend.
      if (error instanceof ApiError && error.status === 422) throw new ExportUnavailableError(error.message)
      // 503: this server cannot send to Telegram (no bot configured).
      if (error instanceof ApiError && error.status === 503 && input.delivery === 'telegram') throw new ExportUnavailableError(error.message)
      if (error instanceof ApiError && error.status === 404 && error.message.startsWith('Route ')) {
        throw new ExportUnavailableError()
      }
      throw error
    }
  }
}

/**
 * Favorites with local-first graceful degradation (approved Phase 7 rule):
 * stars keep working via localStorage; remote sync is attempted while the
 * backend endpoint might exist and skipped SILENTLY (dev-only console.info)
 * once it is known missing. Never throws on toggle.
 *
 * Backend gap: GET/POST/DELETE /favorites/templates — see
 * docs/BACKEND-INTEGRATION.md.
 */
const FAVORITES_STORAGE_KEY = 'docuA4.favoriteTemplates'
let favoritesRemoteAvailable: boolean | null = null

class HttpFavoritesRepository implements FavoritesRepository {
  private readLocalIds(): string[] {
    const value = readJson<string[] | null>(FAVORITES_STORAGE_KEY, null)
    // Backend template ids are UUIDs — no fixture-id defaults here.
    return Array.isArray(value) ? value : []
  }

  private writeLocalIds(ids: string[]): void {
    writeJson(FAVORITES_STORAGE_KEY, ids)
  }

  private noteUnavailable(context: string): null {
    favoritesRemoteAvailable = false
    if (import.meta.env.DEV) {
      console.info(
        `[favorites] backend endpoint unavailable (${context}) — favorites stay local until it ships`,
      )
    }
    return null
  }

  private async remoteIds(): Promise<string[] | null> {
    if (favoritesRemoteAvailable === false) return null
    try {
      const ids = await apiClient.get<string[]>('/favorites/templates', { auth: 'required' })
      favoritesRemoteAvailable = true
      return Array.isArray(ids) ? ids : null
    } catch {
      return this.noteUnavailable('GET /favorites/templates')
    }
  }

  async listIds(): Promise<string[]> {
    const remote = await this.remoteIds()
    if (remote) {
      this.writeLocalIds(remote)
      return remote
    }
    return this.readLocalIds()
  }

  async toggle(templateId: string): Promise<void> {
    const ids = await this.listIds()
    const shouldAdd = !ids.includes(templateId)
    this.writeLocalIds(shouldAdd ? [...ids, templateId] : ids.filter((id) => id !== templateId))
    if (favoritesRemoteAvailable === false) return
    try {
      const path = `/favorites/templates/${encodeURIComponent(templateId)}`
      if (shouldAdd) {
        await apiClient.post(path, undefined, { auth: 'required' })
      } else {
        await apiClient.delete(path, { auth: 'required' })
      }
    } catch {
      // Remote sync unavailable — the local toggle already applied.
      this.noteUnavailable('toggle /favorites/templates/:id')
    }
  }
}

class HttpNotificationsRepository implements NotificationsRepository {
  async list(): Promise<AppNotification[]> {
    // Backend gap (docs/BACKEND-INTEGRATION.md) — the error surfaces in the
    // notifications menu's existing error state; never fabricated.
    return apiClient.get<
      AppNotification[]
    >('/notifications', { auth: 'required' })
  }

  async markAllRead(): Promise<void> {
    await apiClient.post('/notifications/read-all', undefined, { auth: 'required' })
  }
}

/**
 * Backend Phase 6 territory: organization endpoints do not exist yet. The
 * stub throws instead of faking a profile; the organization page shows its
 * existing error state.
 */
/**
 * Organization profile over /organization. A user without an organization
 * gets null; the first save creates it (the user becomes its owner).
 * Signatories are saved only when they changed.
 */
class HttpOrganizationRepository implements OrganizationRepository {
  async get(): Promise<OrganizationProfile | null> {
    const record = await nullOnNotFound(() => getOrganizationEndpoint())
    return record ? normalizeOrganization(record) : null
  }

  async update(profile: OrganizationProfile): Promise<OrganizationProfile> {
    // The logo changes only through setLogo, so a form opened before a logo change never reverts it.
    const { signatories, role: _role, logoMediaId: _logo, ...fields } = normalizeOrganization(profile)
    const existing = await nullOnNotFound(() => getOrganizationEndpoint())
    let record = existing ? await updateOrganizationEndpoint(fields) : await createOrganizationEndpoint(fields)
    const current = record.signatories.map(({ fullName, title }) => ({ fullName, title }))
    if (JSON.stringify(current) !== JSON.stringify(signatories)) {
      record = await replaceSignatoriesEndpoint(signatories)
    }
    return normalizeOrganization(record)
  }

  async listMembers(): Promise<OrganizationMember[] | null> {
    return nullOnNotFound(() => listOrganizationMembers())
  }

  addMember(email: string, role: 'admin' | 'member'): Promise<OrganizationMember[]> {
    return addOrganizationMember(email, role)
  }

  async listInvitations(): Promise<OrganizationInvitation[] | null> {
    return (await nullOnNotFound(() => listOrganizationInvitations()))?.invitations ?? null
  }

  revokeInvitation(id: string): Promise<void> {
    return revokeOrganizationInvitation(id)
  }

  myInvitations(): Promise<MyInvitations | null> {
    return listMyInvitations()
  }

  async answerInvitation(id: string, answer: 'accept' | 'decline'): Promise<void> {
    await answerMyInvitation(id, answer)
  }

  setMemberRole(userId: string, role: OrganizationRole): Promise<OrganizationMember[]> {
    return setOrganizationMemberRole(userId, role)
  }

  removeMember(userId: string): Promise<void> {
    return removeOrganizationMember(userId)
  }

  async setLogo(mediaId: string | null): Promise<OrganizationProfile> {
    return normalizeOrganization(await updateOrganizationEndpoint({ logoMediaId: mediaId }))
  }
}

class HttpMediaRepository implements MediaRepository {
  upload(file: Blob, kind: MediaKind, fileName: string): Promise<MediaRecord> {
    return uploadMedia(file, kind, fileName)
  }

  get(id: string): Promise<Blob> {
    return getMediaBlob(id)
  }

  remove(id: string): Promise<void> {
    return deleteMedia(id)
  }
}

class HttpUsageRepository implements UsageRepository {
  async get() {
    // GET /usage (documentsThisMonth) is not implemented on the backend;
    // real AI-generation usage is exposed via generation.usage() instead.
    return nullOnNotFound(() =>
      apiClient.get<UsageInfo>('/usage', { auth: 'required' }),
    )
  }
}

/**
 * Firebase-backed session repository.
 *
 * getCurrent() waits for Firebase's asynchronous session restoration, then
 * runs the once-per-session sync-user handshake. subscribe() mirrors auth
 * state changes into the session context so sign-outs (including automatic
 * session-expiry from the API client) update the UI immediately.
 */
class HttpSessionRepository implements SessionRepository {
  async getCurrent(): Promise<SessionUser | null> {
    const firebaseUser = await waitForAuthState()
    if (!firebaseUser) return null
    try {
      return await ensureSyncedUser()
    } catch (error) {
      // Handshake failed (network/offline) — the session is not ready.
      console.error('[session] sync-user handshake failed:', error)
      return null
    }
  }

  async signInWithGoogle(): Promise<SessionUser> {
    await signInWithGoogle()
    const user = await ensureSyncedUser()
    if (!user) {
      throw new UnauthenticatedError('Google sign-in could not be completed. Please try again.')
    }
    return user
  }

  async signUp(email: string, password: string): Promise<SessionUser> {
    await signUpWithPassword(email, password)
    const user = await ensureSyncedUser()
    if (!user) {
      throw new UnauthenticatedError('The account was created but sign-in could not be completed. Please sign in.')
    }
    return user
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordReset(email)
  }

  async signIn(email: string, password: string): Promise<SessionUser> {
    await signInWithPassword(email, password)
    const user = await ensureSyncedUser()
    if (!user) {
      throw new UnauthenticatedError('Sign-in could not be completed. Please try again.')
    }
    return user
  }

  async signOut(): Promise<void> {
    try {
      await logout()
    } catch {
      // Stateless endpoint — best effort only.
    }
    clearSyncedUserCache()
    // A shared computer keeps nothing of this user's documents.
    await clearOfflineData().catch(() => undefined)
    try {
      await signOutOfFirebase()
    } catch {
      // Already signed out or Firebase unavailable.
    }
  }

  subscribe(listener: (user: SessionUser | null) => void): () => void {
    return subscribeToAuthState((firebaseUser) => {
      if (!firebaseUser) {
        clearSyncedUserCache()
        listener(null)
        return
      }
      void ensureSyncedUser()
        .then((user) => listener(user))
        .catch(() => listener(null))
    })
  }
}

/**
 * Guided-flow generation over POST /ai/generate + polling.
 *
 * The backend creates the document together with the job and returns its id
 * (also on every poll); on completion it has already written the content, so
 * the flow just opens that document. For in-place regeneration
 * (input.documentId) the same document is updated server-side.
 *
 * Fallback for backends that do not return a documentId yet: this repository
 * creates the document once from the returned content (deterministic
 * idempotency key derived from the job id, so poll races and replays can
 * never duplicate it).
 */
interface GenerationJobContext {
  templateId: string
  language: string
  answers: Record<string, string>
  inputDocumentId?: string
  /** Document the server created for this job. */
  serverDocumentId?: string
  createdDocumentId?: string
  /** Assistant notes already handed to the editor (avoid repeats on re-poll). */
  notesHandedOff?: boolean
}

const GENERATION_CONTEXT_PREFIX = 'docuA4.generation.context.'

function readJobContext(jobId: string): GenerationJobContext | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(GENERATION_CONTEXT_PREFIX + jobId)
    return raw ? (JSON.parse(raw) as GenerationJobContext) : null
  } catch {
    return null
  }
}

function writeJobContext(jobId: string, context: GenerationJobContext): void {
  try {
    globalThis.sessionStorage?.setItem(
      GENERATION_CONTEXT_PREFIX + jobId,
      JSON.stringify(context),
    )
  } catch {
    // Non-fatal — worst case the completion path returns content without a
    // documentId and the flow surfaces the failure honestly.
  }
}

class HttpGenerationRepository implements GenerationRepository {
  async createRequest(input: GenerationRequestInput): Promise<GenerationRequest> {
    const record = await createGenerationEndpoint(
      {
        // Frontend speaks `documentType`; the backend field is `templateId`.
        templateId: input.documentType,
        language: input.language,
        answers: input.answers,
        documentId: input.documentId,
      },
      input.idempotencyKey ?? generateKey(),
    )
    writeJobContext(record.id, {
      templateId: input.documentType,
      language: input.language,
      answers: input.answers,
      inputDocumentId: input.documentId,
      serverDocumentId: record.documentId,
    })
    return { id: record.id, status: record.status }
  }

  async getRequest(id: string): Promise<GenerationRequest> {
    const job = await fetchGenerationEndpoint(id)
    const result: GenerationRequest = {
      id: job.id,
      status: job.status,
      error: job.error ? (job.error.message ?? job.error.code) : undefined,
      content: job.content,
      partialContent: job.partialContent,
      assistantNotes: job.assistantNotes,
    }
    if (job.status !== 'completed') return result

    const context = readJobContext(id)
    const targetDocumentId = context?.inputDocumentId ?? job.documentId ?? context?.serverDocumentId
    if (targetDocumentId) {
      result.documentId = targetDocumentId
      if (job.assistantNotes && !context?.notesHandedOff) {
        stashPendingNotes(targetDocumentId, id, job.assistantNotes)
        if (context) {
          context.notesHandedOff = true
          writeJobContext(id, context)
        }
      }
      return result
    }
    if (!context) return result
    if (!context.createdDocumentId) {
      const document = await createDocumentEndpoint(
        {
          templateId: context.templateId,
          title: context.answers.title ?? context.answers.subject,
          language: context.language,
          answers: context.answers,
          content: parseContent(job.content),
        },
        generationDocumentKey(id),
      )
      context.createdDocumentId = document.id
      if (job.assistantNotes) {
        stashPendingNotes(document.id, id, job.assistantNotes)
        context.notesHandedOff = true
      }
      writeJobContext(id, context)
    }
    result.documentId = context.createdDocumentId
    return result
  }

  async usage(): Promise<GenerationUsage | null> {
    try {
      return await fetchGenerationUsageEndpoint()
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null
      throw error
    }
  }
}

/**
 * Preferences with local-first graceful degradation (approved Phase 7 rule):
 * local persistence keeps working exactly as today (the provider's
 * `docuA4.preferences` store remains authoritative locally); remote sync is
 * attempted while the endpoints might exist and skipped SILENTLY (dev-only
 * console.info) once known missing. Never throws, never surfaces a
 * user-facing save error.
 *
 * Backend gap: GET/PATCH /preferences, POST /preferences/sync — see
 * docs/BACKEND-INTEGRATION.md.
 */
const PREFERENCES_STORAGE_KEY = 'docuA4.preferences'
let preferencesRemoteAvailable: boolean | null = null

const FALLBACK_PREFERENCES: UserPreferences = {
  countryCode: 'ET',
  preferredLanguage: 'en',
  regionCode: null,
  city: null,
  defaultDocumentLanguage: 'en',
  organizationId: null,
  formatting: { dateFormat: 'gregorian', numberFormat: 'latn' },
}

class HttpPreferencesRepository implements PreferencesRepository {
  private readLocal(): UserPreferences {
    const stored = readJson<Partial<UserPreferences> | null>(PREFERENCES_STORAGE_KEY, null)
    return {
      ...FALLBACK_PREFERENCES,
      ...stored,
      formatting: { ...FALLBACK_PREFERENCES.formatting, ...stored?.formatting },
    }
  }

  private noteUnavailable(context: string): void {
    preferencesRemoteAvailable = false
    if (import.meta.env.DEV) {
      console.info(
        `[preferences] backend endpoint unavailable (${context}) — preferences stay local until it ships`,
      )
    }
  }

  private noteDegraded(context: string): void {
    if (import.meta.env.DEV) {
      console.info(`[preferences] remote ${context} failed — kept local preferences`)
    }
  }

  async get(): Promise<UserPreferences> {
    if (preferencesRemoteAvailable !== false) {
      try {
        const remote = await apiClient.get<UserPreferences>('/preferences', {
          auth: 'required',
        })
        preferencesRemoteAvailable = true
        return remote
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          this.noteUnavailable('GET /preferences')
        } else {
          this.noteDegraded('fetch')
        }
      }
    }
    return this.readLocal()
  }

  async update(patch: UpdateUserPreferencesInput): Promise<UserPreferences> {
    const current = this.readLocal()
    const merged = {
      ...current,
      ...patch,
      formatting: { ...current.formatting, ...(patch.formatting ?? {}) },
    } as UserPreferences
    if (preferencesRemoteAvailable !== false) {
      try {
        const remote = await apiClient.patch<UserPreferences>('/preferences', patch, {
          auth: 'required',
        })
        preferencesRemoteAvailable = true
        return remote
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          this.noteUnavailable('PATCH /preferences')
        } else {
          this.noteDegraded('save')
        }
      }
    }
    return merged
  }

  async sync(local: UserPreferences): Promise<UserPreferences> {
    if (preferencesRemoteAvailable !== false) {
      try {
        const remote = await apiClient.post<UserPreferences>('/preferences/sync', local, {
          auth: 'required',
        })
        preferencesRemoteAvailable = true
        return remote
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          this.noteUnavailable('POST /preferences/sync')
        } else {
          this.noteDegraded('sync')
        }
      }
    }
    return local
  }
}

/** API-backed repository bundle targeting the live backend. */
export function createHttpRepositories(options?: {
  fallbackFixtures?: FallbackTemplates
}): Repositories {
  const favorites = new HttpFavoritesRepository()
  const templates = new HttpTemplatesRepository(
    () => favorites.listIds(),
    options?.fallbackFixtures ?? loadBuiltInTemplates,
  )
  const documents = new HttpDocumentsRepository()
  const generation = new HttpGenerationRepository()

  return {
    templates,
    documents,
    generation,
    exports: new HttpExportsRepository(),
    favorites,
    notifications: new HttpNotificationsRepository(),
    organization: new HttpOrganizationRepository(),
    media: new HttpMediaRepository(),
    usage: new HttpUsageRepository(),
    session: new HttpSessionRepository(),
    preferences: new HttpPreferencesRepository(),
    async search(query, locale) {
      const [matchedTemplates, matchedDocuments] = await Promise.all([
        templates.list(locale, { search: query }),
        documents.list({ search: query }),
      ])
      return { templates: matchedTemplates, documents: matchedDocuments }
    },
  }
}

