import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout'
import { OnboardingGate } from './components/onboarding/OnboardingGate'
import { LoadingState } from './components/ui'
import { useI18n } from './i18n'
import { RequireSession, useSession } from './session'
import { UrlLocale } from './seo/UrlLocale'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const TemplatesPage = lazy(() => import('./pages/TemplatesPage'))
const TemplateDetailPage = lazy(() => import('./pages/TemplateDetailPage'))
const CreateDocumentFlowPage = lazy(() => import('./pages/CreateDocumentFlowPage'))
const DocumentsPage = lazy(() => import('./pages/DocumentsPage'))
const DataPage = lazy(() => import('./pages/DataPage'))
const CustomerDetailPage = lazy(() => import('./pages/CustomerDetailPage'))
const TelegramFilesPage = lazy(() => import('./pages/TelegramFilesPage'))
const EditorPage = lazy(() => import('./pages/EditorPage'))
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'))
const OrganizationPage = lazy(() => import('./pages/OrganizationPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const BillingPage = lazy(() => import('./pages/BillingPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const SearchPage = lazy(() => import('./pages/SearchPage'))
const ReviewPage = lazy(() => import('./pages/ReviewPage'))
const SharePage = lazy(() => import('./pages/SharePage'))
const VerifyPage = lazy(() => import('./pages/VerifyPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const AboutPage = lazy(() => import('./pages/info/AboutPage'))
const FaqPage = lazy(() => import('./pages/info/FaqPage'))
const TermsPage = lazy(() => import('./pages/info/LegalPage').then((module) => ({ default: module.TermsPage })))
const PrivacyPage = lazy(() => import('./pages/info/LegalPage').then((module) => ({ default: module.PrivacyPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))
const PublicNotFoundPage = lazy(() => import('./pages/info/PublicNotFoundPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const TemplateCatalogPage = lazy(() => import('./pages/public-templates/TemplateCatalogPage'))
const PublicTemplatePage = lazy(() => import('./pages/public-templates/PublicTemplatePage'))
const AnswerIndexPage = lazy(() => import('./pages/answers/AnswerIndexPage'))
const AnswerPage = lazy(() => import('./pages/answers/AnswerPage'))
const CalculatorIndexPage = lazy(() => import('./pages/calculators/CalculatorIndexPage'))
const PayrollCalculatorPage = lazy(() => import('./pages/calculators/PayrollCalculatorPage'))
const WithholdingCalculatorPage = lazy(() => import('./pages/calculators/WithholdingCalculatorPage'))

const PUBLIC_PREFIXES = ['', '/am', '/om'] as const

/** /am and /om: the home page for visitors; signed in, the workspace (at /). */
function LocalizedHome() {
  const { state } = useSession()
  if (state.status === 'authenticated') return <Navigate to="/" replace />
  return (
    <UrlLocale>
      <HomePage />
    </UrlLocale>
  )
}

/** An address that is no page: said plainly to visitors too, instead of asking them to sign in. */
function UnknownAddress() {
  const { state } = useSession()
  if (state.status === 'anonymous') return <PublicNotFoundPage />
  return (
    <RequireSession>
      <AppShell />
    </RequireSession>
  )
}

const PUBLIC_ROUTES = [
  { path: '/verify', Page: VerifyPage },
  { path: '/verify/:code', Page: VerifyPage },
  { path: '/about', Page: AboutPage },
  { path: '/faq', Page: FaqPage },
  { path: '/terms', Page: TermsPage },
  { path: '/privacy', Page: PrivacyPage },
  { path: '/document-templates', Page: TemplateCatalogPage },
  { path: '/document-templates/:slug', Page: PublicTemplatePage },
  { path: '/calculators', Page: CalculatorIndexPage },
  { path: '/calculators/salary-income-tax', Page: PayrollCalculatorPage },
  { path: '/calculators/withholding-tax', Page: WithholdingCalculatorPage },
  { path: '/answers', Page: AnswerIndexPage },
  { path: '/answers/:slug', Page: AnswerPage },
]

/** Central route table. Pages are lazy-loaded code-split chunks. */
export function AppRoutes() {
  const { t } = useI18n()

  return (
    <Suspense fallback={<LoadingState full label={t('common.loading')} />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        {/* Public: the sign-in page, Google and the Telegram bot link here, so no sign-in is needed. */}
        <Route path="/review/:token" element={<ReviewPage />} />
        <Route path="/share/:token" element={<SharePage />} />
        {/* Public pages for search engines: English at /faq, Amharic at /am/faq, Afaan Oromoo at /om/faq. */}
        {PUBLIC_PREFIXES.flatMap((prefix) =>
          PUBLIC_ROUTES.map(({ path, Page }) => (
            <Route
              key={`${prefix}${path}`}
              path={`${prefix}${path}`}
              element={
                <UrlLocale>
                  <Page />
                </UrlLocale>
              }
            />
          )),
        )}
        <Route path="/help" element={<Navigate to="/faq" replace />} />
        {/* The home page in Amharic and Afaan Oromoo; signed in, the workspace is at /. */}
        {(['/am', '/om'] as const).map((path) => (
          <Route key={path} path={path} element={<LocalizedHome />} />
        ))}
        <Route
          element={
            <RequireSession
              publicHome={
                <UrlLocale>
                  <HomePage />
                </UrlLocale>
              }
            >
              <OnboardingGate>
                <AppShell />
              </OnboardingGate>
            </RequireSession>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="templates" element={<TemplatesPage />} />
          <Route path="templates/:templateId" element={<TemplateDetailPage />} />
          <Route path="templates/:templateId/create" element={<CreateDocumentFlowPage />} />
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
  )
}
