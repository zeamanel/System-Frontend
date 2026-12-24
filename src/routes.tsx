import { Suspense, lazy, type ComponentType } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ErrorBoundary } from './components/errors/ErrorBoundary'
import { LoadingState } from './components/ui'
import { useI18n } from './i18n'
import { withRetry } from './lib/page-load'
import { HOME, PUBLIC_PAGES, type PublicPage } from './public-pages'
import { RequireSession, useSession } from './session'
import { UrlLocale } from './seo/UrlLocale'

const lazyPage = (load: () => Promise<{ default: ComponentType }>) => lazy(() => withRetry(load))

const AppFrame = lazyPage(() => import('./components/layout/AppFrame'))
const DashboardPage = lazyPage(() => import('./pages/DashboardPage'))
const TemplatesPage = lazyPage(() => import('./pages/TemplatesPage'))
const TemplateDetailPage = lazyPage(() => import('./pages/TemplateDetailPage'))
const DocumentsPage = lazyPage(() => import('./pages/DocumentsPage'))
const DataPage = lazyPage(() => import('./pages/DataPage'))
const CustomerDetailPage = lazyPage(() => import('./pages/CustomerDetailPage'))
const TelegramFilesPage = lazyPage(() => import('./pages/TelegramFilesPage'))
const EditorPage = lazyPage(() => import('./pages/EditorPage'))
const FavoritesPage = lazyPage(() => import('./pages/FavoritesPage'))
const OrganizationPage = lazyPage(() => import('./pages/OrganizationPage'))
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'))
const BillingPage = lazyPage(() => import('./pages/BillingPage'))
const AdminPage = lazyPage(() => import('./pages/AdminPage'))
const SearchPage = lazyPage(() => import('./pages/SearchPage'))
const ReviewPage = lazyPage(() => import('./pages/ReviewPage'))
const SharePage = lazyPage(() => import('./pages/SharePage'))
const LoginPage = lazyPage(() => import('./pages/LoginPage'))
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage'))
const PublicNotFoundPage = lazyPage(() => import('./pages/info/PublicNotFoundPage'))

const PUBLIC_PREFIXES = ['', '/am', '/om'] as const

/** A public page in the language of its address. Its texts start downloading with its code, not after it. */
function PublicRoute({ page }: { page: PublicPage }) {
  const { locale } = useI18n()
  const { slug } = useParams<'slug'>()
  page.content?.(locale, slug).catch(() => undefined)
  return (
    <UrlLocale>
      <page.Page />
    </UrlLocale>
  )
}

/** /am and /om: the home page for visitors; signed in, the workspace (at /). */
function LocalizedHome() {
  const { state } = useSession()
  if (state.status === 'authenticated') return <Navigate to="/" replace />
  return <PublicRoute page={HOME} />
}

/** An address that is no page: said plainly to visitors too, instead of asking them to sign in. */
function UnknownAddress() {
  const { state } = useSession()
  if (state.status === 'anonymous') return <PublicNotFoundPage />
  return (
    <RequireSession>
      <AppFrame />
    </RequireSession>
  )
}

/** Central route table. Pages are lazy-loaded code-split chunks. */
export function AppRoutes() {
  const { t } = useI18n()
  const { pathname } = useLocation()

  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<LoadingState full label={t('common.loading')} />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          {/* Public: the sign-in page, Google and the Telegram bot link here, so no sign-in is needed. */}
          <Route path="/review/:token" element={<ReviewPage />} />
          <Route path="/share/:token" element={<SharePage />} />
          {/* Public pages for search engines: English at /faq, Amharic at /am/faq, Afaan Oromoo at /om/faq. */}
          {PUBLIC_PREFIXES.flatMap((prefix) =>
            PUBLIC_PAGES.map((page) => <Route key={`${prefix}${page.path}`} path={`${prefix}${page.path}`} element={<PublicRoute page={page} />} />),
          )}
          <Route path="/help" element={<Navigate to="/faq" replace />} />
          {/* The home page in Amharic and Afaan Oromoo; signed in, the workspace is at /. */}
          {(['/am', '/om'] as const).map((path) => (
            <Route key={path} path={path} element={<LocalizedHome />} />
          ))}
          <Route
            element={
              <RequireSession publicHome={<PublicRoute page={HOME} />}>
                <AppFrame />
              </RequireSession>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="templates" element={<TemplatesPage />} />
            <Route path="templates/:templateId" element={<TemplateDetailPage />} />
            {/* The old step-by-step page: its bookmarks open the template. */}
            <Route path="templates/:templateId/create" element={<Navigate to=".." relative="path" replace />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route path="data" element={<DataPage />} />
            {/* Customers are the Data page's first tab; a customer's own page stays. */}
            <Route path="customers" element={<Navigate to="/data" replace />} />
            <Route path="customers/:customerId" element={<CustomerDetailPage />} />
            <Route path="telegram-files" element={<TelegramFilesPage />} />
            <Route path="documents/:documentId" element={<EditorPage />} />
            <Route path="favorites" element={<FavoritesPage />} />
            <Route path="organization" element={<OrganizationPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="admin" element={<AdminPage />} />
            <Route path="search" element={<SearchPage />} />
          </Route>
          <Route element={<UnknownAddress />}>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
