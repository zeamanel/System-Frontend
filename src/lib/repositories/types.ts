import type { FontKey } from '../editor/types'
import type { Locale } from '../../i18n/locales'
import type {
  DocumentStatus,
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
import type { DocumentFinal } from '../finals/client'

// ---------- Domain models (data-layer facing) ----------

export type TemplateCategory =
  | 'government_administrative'
  | 'employment_hr'
  | 'education'
  | 'business_finance'
  | 'legal_property'
  | 'personal_social'
  | 'applications_certificates'
  | 'translation_rewriting'
  | 'books_publishing'
  // Legacy aliases for backward compatibility:
  | 'business'
  | 'personal'
  | 'finance'
  | 'official'

export type TemplateStatus = 'available' | 'beta' | 'deprecated' | 'restricted'

export type TemplateSortBy = 'relevance' | 'popularity' | 'recent' | 'name'

export interface TemplatePreviewInfo {
  sampleSnippet?: string
  summary?: string
  pageCount?: number
  sections?: string[]
}

export interface TemplateQuestion {
  id: string
  label: string
  /** The Arabic label, shown for documents written in Arabic (templates that have one). */
  labelAr?: string
  required: boolean
  /**
   * 'text', 'textarea', 'select' (pick one of `options`), 'file' (attach a file whose text goes into
   * the field named by `fills`), or 'documents' (pick some of your own documents; the answer is their ids).
   */
  type?: string
  /** A select field's choices; the answer is the chosen option's `value`. */
  options?: Array<{ value: string; label: string }>
  /** A file field: the id of the field its text goes into. */
  fills?: string
  /** A "documents" field (pick some of your own documents; their text goes to the AI): the document types offered first. */
  accepts?: string[]
  /**
   * Where the answer comes from in the organization's data (set in the template factory):
   * a record type's field or the organization's own, and the party it belongs to.
   */
  dataSource?: DataSourceTag
}

/** A template question's link to the organization's data (backend docs/ORGANIZATION_DATA.md). */
export interface DataSourceTag {
  /** A built-in record type, the organization's own (`x_…`, from its own tags), or `organization`. */
  collection: 'customer' | 'employee' | 'property' | 'organization' | (string & {})
  key: string
  /** Questions with the same party fill from one record ("buyer", "seller"). */
  party?: string
}

export interface TemplateSummary {
  id: string
  slug?: string
  documentTypeId: string
  title: string
  description: string
  category: TemplateCategory
  iconKey: string
  questionCount: number
  country: CountryCode
  language: DocumentLanguage
  supportedLanguages: DocumentLanguage[]
  displayLanguage: DocumentLanguage
  metadataLanguage: DocumentLanguage
  generatedDocumentLanguage: DocumentLanguage
  htmlTemplateVersion: string
  /** The look new documents start in (set in the Template Factory, else the one the document type suits). */
  defaultStyle?: import('../editor/types').DocumentStyleId
  region?: string
  institution?: string
  version: string
  status: TemplateStatus
  canUse: boolean
  preview: TemplatePreviewInfo
  popularity: number
  createdAt?: string
  updatedAt?: string
}

export interface TemplateDetail extends TemplateSummary {
  questions: TemplateQuestion[]
}

export interface DocumentRecord {
  id: string
  title: string
  /** Null for blank documents created without a template. */
  templateId: string | null
  templateTitle: string | null
  status: DocumentStatus
  /** `design` documents never open in the text editor. Absent on older records: text. */
  kind?: DocumentKind
  language: string
  /**
   * Optimistic-concurrency version from the backend (If-Match guard).
   * Optional so fixture/editor test literals without it keep compiling;
   * API-backed repositories always populate it.
   */
  version?: number
  createdAt: string
  updatedAt: string
  /** Shared with the owner's organization (members can open and copy it). */
  shared?: boolean
  /** `view`: a colleague's shared document (read and copy only). Absent: own. */
  access?: 'owner' | 'view'
  /** Owner's name, on documents shared by a colleague. */
  ownerName?: string
  /** One of the user's own templates: kept to start new documents from (each start makes a copy). */
  isTemplate?: boolean
}

export interface DocumentDetailRecord extends DocumentRecord {
  content?: string | null
  answers?: Record<string, string>
  /** Final (locked, with a verification code on every copy) until reopened; absent or null: editable. */
  final?: DocumentFinal | null
}

/** Snapshot in a document's version history (descending order). */
export interface DocumentVersionSnapshot {
  version: number
  title: string
  createdAt: string
}

/** One saved version with its content (to compare it with the current text). */
export interface DocumentVersionContent extends DocumentVersionSnapshot {
  content: string | null
}

export interface CreateDocumentPayload {
  /** `design` for fixed-layout designs; text otherwise. */
  kind?: DocumentKind
  title?: string
  templateId?: string
  documentTypeId?: string
  language: string
  answers?: Record<string, string>
  content?: string
  /**
   * Idempotency key for POST /documents. Generated when the user commits the
   * create action and reused across retries; ignored by fixture repositories.
   */
  idempotencyKey?: string
}

/**
 * Editor save payload. `content` is the serialized structured document model
 * (schema `docuA4.document`), NOT template HTML.
 */
export interface UpdateDocumentPayload {
  title?: string
  content?: string
  language?: string
  answers?: Record<string, string>
  /**
   * Optimistic-concurrency guard: the `updatedAt` the editor last saw.
   * Implementations must reject with DocumentConflictError when the stored
   * document is newer (HTTP 409).
   */
  baseUpdatedAt?: string
  /**
   * Backend version guard: sent as `If-Match` by the HTTP implementation
   * (the backend rejects unversioned PATCHes with 428). Fixture repositories
   * keep using `baseUpdatedAt`.
   */
  baseVersion?: number
}

export interface AppNotification {
  id: string
  title: string
  body: string
  createdAt: string
  read: boolean
  /** The document it is about: opened from the notification. */
  documentId?: string | null
}

export type { DocumentKind } from '../editor/document-kind'
import type { DocumentKind } from '../editor/document-kind'

export type OrganizationType = 'print_shop' | 'office' | 'personal'

export type OrganizationRole = 'owner' | 'admin' | 'member'

export interface OrganizationSignatory {
  fullName: string
  title: string
}

export interface OrganizationLetterhead {
  /** Up to four lines printed at the top of documents. */
  headerLines: string[]
  footerLine: string
}

export interface OrganizationBankDetails {
  bankName: string
  accountNumber: string
  swift: string
}

/** Business memory: what fills documents and letterheads automatically. */
export interface OrganizationProfile {
  name: string
  type: OrganizationType
  address: string
  phone: string
  email: string
  legalName: string
  tin: string
  letterhead: OrganizationLetterhead
  bankDetails: OrganizationBankDetails
  signatories: OrganizationSignatory[]
  /** The signed-in user's role; set by the backend (read-only). */
  role?: OrganizationRole
  /** Uploaded logo (media id); changed with OrganizationRepository.setLogo. */
  logoMediaId?: string | null
  /** How members' new documents start (owners and admins change it). */
  documentLook?: OrganizationDocumentLook
  /** What the bot may do for members who link their own Telegram (owners and admins change it). */
  telegram?: OrganizationTelegram
}

export interface OrganizationTelegram {
  /** Members may link Telegram (off: every linked chat goes back to standalone). */
  enabled: boolean
  /** /ask: send customers requests from Telegram. */
  ask: boolean
  /** /files: send files to SenedDesk from Telegram. */
  files: boolean
}

export interface OrganizationDocumentLook {
  /** false: new documents start plain instead of in the template's look (frames, borders). */
  autoStyle: boolean
  /** Letters start on the letterhead (opt-in; otherwise it is added with one click). */
  alwaysLetterhead?: boolean
  /** Print shops: an optional line at the foot of customers' documents. */
  customerFooter: string
  /** The font new documents start in ('' : the template's). */
  houseFont?: FontKey | ''
  /** Members cannot change the style, font or text size of their documents (owners and admins can). */
  lockLook?: boolean
}

export interface OrganizationMember {
  userId: string
  name: string
  email: string
  role: OrganizationRole
  joinedAt: string
}

/** A pending invitation the organization sent (seen by owners and admins). */
export interface OrganizationInvitation {
  id: string
  email: string
  role: Exclude<OrganizationRole, 'owner'>
  invitedByName: string | null
  createdAt: string
  expiresAt: string
}

/** An invitation to the signed-in person's own (verified) email address. */
export interface MyInvitation {
  id: string
  organization: { id: string; name: string }
  role: Exclude<OrganizationRole, 'owner'>
  invitedByName: string | null
  expiresAt: string
}

export interface MyInvitations {
  /** Invitations show only once the sign-in email is verified. */
  emailVerified: boolean
  invitations: MyInvitation[]
}

/**
 * Usage information when the backend provides it. Repositories return null
 * when unavailable — the UI must never fabricate usage numbers.
 */
export interface UsageInfo {
  documentsThisMonth: number
  /** AI credits allowed per day (the plan's). */
  dailyQuotaLimit?: number
  /** AI credits spent today; the daily limit counts these. */
  creditsUsedToday?: number
}

export interface SessionUser {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
}

// ---------- Fixture support ----------

export interface LocalizedText {
  en: string
  am: string
  om?: string
}

export interface TemplateFixture {
  id: string
  slug?: string
  documentTypeId: string
  category: TemplateCategory
  iconKey: string
  /** Higher = shown earlier among recommended templates. */
  popularity: number
  titles: LocalizedText
  descriptions: LocalizedText
  country: CountryCode
  language: DocumentLanguage
  supportedLanguages: DocumentLanguage[]
  displayLanguage?: DocumentLanguage
  metadataLanguage?: DocumentLanguage
  generatedDocumentLanguage?: DocumentLanguage
  htmlTemplateVersion?: string
  region?: string
  institution?: string
  version: string
  status: TemplateStatus
  canUse: boolean
  preview: TemplatePreviewInfo
  questions: {
    id: string
    label: LocalizedText
    required: boolean
    type?: string
    fills?: string
  }[]
  requiredFields?: {
    id: string
    label: LocalizedText
    required?: boolean
    type?: string
    fills?: string
  }[]
  optionalFields?: {
    id: string
    label: LocalizedText
    required?: boolean
    type?: string
    fills?: string
  }[]
  createdAt?: string
  updatedAt?: string
}

// ---------- Repository contracts ----------

export interface TemplateListOptions {
  search?: string
  category?: TemplateCategory | 'all'
  documentType?: string
  language?: string
  country?: string
  region?: string
  institution?: string
  favoritesOnly?: boolean
  sortBy?: TemplateSortBy
  page?: number
  pageSize?: number
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface TemplatesRepository {
  list(locale: Locale, options?: TemplateListOptions): Promise<TemplateSummary[]>
  listPaginated(
    locale: Locale,
    options?: TemplateListOptions,
  ): Promise<PaginatedResult<TemplateSummary>>
  recommended(locale: Locale): Promise<TemplateSummary[]>
  get(id: string, locale: Locale): Promise<TemplateDetail | null>
}

/** Documents read at a time; `offset` reads the ones after those already shown. */
export const DOCUMENTS_PAGE_SIZE = 200

export interface DocumentListOptions {
  search?: string
  offset?: number
}

export interface DocumentsRepository {
  /** The newest documents first, at most DOCUMENTS_PAGE_SIZE. */
  list(options?: DocumentListOptions): Promise<DocumentRecord[]>
  recent(limit: number): Promise<DocumentRecord[]>
  get(id: string): Promise<DocumentDetailRecord | null>
  create(payload: CreateDocumentPayload): Promise<DocumentRecord>
  /**
   * Persist editor changes (title, structured content, language, answers).
   * Rejects with DocumentConflictError when `baseUpdatedAt` is older than the
   * stored document's updatedAt.
   */
  update(id: string, payload: UpdateDocumentPayload): Promise<DocumentDetailRecord>
  /** Rename via the dedicated title endpoint (version-guarded). */
  rename(id: string, title: string, ifMatch?: number): Promise<DocumentDetailRecord>
  /** Clone the document ("<title> (copy)"). */
  duplicate(id: string, title?: string): Promise<DocumentDetailRecord>
  /** Undo a soft delete. */
  restore(id: string): Promise<DocumentDetailRecord>
  /** Version snapshots, newest first. */
  versions(id: string): Promise<DocumentVersionSnapshot[]>
  /** One saved version with its content; null when it does not exist. */
  versionContent(id: string, version: number): Promise<DocumentVersionContent | null>
  /** Restore title/content/answers from a snapshot (bumps the version). */
  restoreVersion(id: string, version: number): Promise<DocumentDetailRecord>
  delete(id: string): Promise<void>
  /** Documents shared with the user's organization (their own included). */
  listShared(options?: DocumentListOptions): Promise<DocumentRecord[]>
  /** Owner only: share with the organization, or make private again. */
  setSharing(id: string, shared: boolean): Promise<DocumentDetailRecord>
  /** The user's own templates, and those colleagues shared with their organization. */
  listTemplates(): Promise<DocumentRecord[]>
  /** Keeps a copy of a document as one of the user's templates (the document is unchanged). */
  saveAsTemplate(id: string, title?: string): Promise<DocumentDetailRecord>
}

export interface GenerationRepository {
  createRequest(input: GenerationRequestInput): Promise<GenerationRequest>
  getRequest(id: string): Promise<GenerationRequest>
  /** AI generation usage + quotas; null when the backend does not report it. */
  usage(): Promise<GenerationUsage | null>
}

/**
 * Export pipeline boundary. Server-rendered PDF/DOCX requires the backend
 * service (not yet implemented there); fixture mode reports it honestly via
 * ExportUnavailableError instead of fabricating a download.
 */
export interface ExportsRepository {
  createRequest(input: ExportRequestInput): Promise<ExportRequest>
}

export interface FavoritesRepository {
  listIds(): Promise<string[]>
  toggle(templateId: string): Promise<void>
}

export interface NotificationsRepository {
  list(): Promise<AppNotification[]>
  markAllRead(): Promise<void>
}

export interface OrganizationRepository {
  get(): Promise<OrganizationProfile | null>
  update(profile: OrganizationProfile): Promise<OrganizationProfile>
  /** Members of the organization; null where members are not available (demo mode). */
  listMembers(): Promise<OrganizationMember[] | null>
  /** Invites the address; the person joins only by accepting. Returns the (unchanged) member list. */
  addMember(email: string, role: Exclude<OrganizationRole, 'owner'>): Promise<OrganizationMember[]>
  /** Pending invitations (owners and admins); null where not available (demo mode). */
  listInvitations(): Promise<OrganizationInvitation[] | null>
  revokeInvitation(id: string): Promise<void>
  /** Invitations to the caller's own address; null where not available (demo mode). */
  myInvitations(): Promise<MyInvitations | null>
  answerInvitation(id: string, answer: 'accept' | 'decline'): Promise<void>
  setMemberRole(userId: string, role: OrganizationRole): Promise<OrganizationMember[]>
  removeMember(userId: string): Promise<void>
  /** Sets (media id of an uploaded logo) or removes (null) the organization logo. */
  setLogo(mediaId: string | null): Promise<OrganizationProfile>
}

export type MediaKind = 'logo' | 'photo'

/** An uploaded image (PNG, JPEG or WebP). */
export interface MediaRecord {
  id: string
  kind: MediaKind
  mime: string
  size: number
  width: number
  height: number
  /** Shared with the organization (false: personal). */
  shared: boolean
  createdAt: string
}

export interface MediaRepository {
  upload(file: Blob, kind: MediaKind, fileName: string): Promise<MediaRecord>
  /** The image bytes (images need auth, so they are shown as blob URLs). */
  get(id: string): Promise<Blob>
  remove(id: string): Promise<void>
}

export interface UsageRepository {
  get(): Promise<UsageInfo | null>
}

export interface SessionRepository {
  getCurrent(): Promise<SessionUser | null>
  signIn(email: string, password: string): Promise<SessionUser>
  /** Creates an email-and-password account and signs it in. */
  signUp?(email: string, password: string): Promise<SessionUser>
  /** Emails a link to choose a new password. */
  sendPasswordReset?(email: string): Promise<void>
  signInWithGoogle?(): Promise<SessionUser>
  signOut(): Promise<void>
  /**
   * Optional reactive channel (Firebase auth state in API mode). When
   * present, the session provider keeps its state in sync with sign-ins,
   * sign-outs and session-expiry events from anywhere in the app.
   */
  subscribe?(listener: (user: SessionUser | null) => void): () => void
}

export interface PreferencesRepository {
  get(): Promise<UserPreferences>
  update(patch: UpdateUserPreferencesInput): Promise<UserPreferences>
  sync(local: UserPreferences): Promise<UserPreferences>
}

export interface SearchResults {
  templates: TemplateSummary[]
  documents: DocumentRecord[]
}

/** The replaceable data-access boundary consumed by hooks and pages. */
export interface Repositories {
  templates: TemplatesRepository
  documents: DocumentsRepository
  generation: GenerationRepository
  exports: ExportsRepository
  favorites: FavoritesRepository
  notifications: NotificationsRepository
  organization: OrganizationRepository
  media: MediaRepository
  usage: UsageRepository
  session: SessionRepository
  preferences: PreferencesRepository
  /** Cross-entity search over templates and documents. */
  search(query: string, locale: Locale): Promise<SearchResults>
}
