import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { detectInitialLocale, loadLocale } from './i18n'
import { preloadFirebaseAuth } from './lib/firebase/client'
import { listenForInstall } from './lib/install/install'
import { reloadAfterLoadError, reloadPage } from './lib/page-load'
import { loadPublicPage } from './public-pages'
import { recordVisit } from './seo/record-visit'
import { splitLocale } from './seo/site'
import { probablySignedIn } from './session/signed-in-hint'
import './styles/tokens.css'
import './styles/fonts.css'
// Default Amharic faces (OFL): files download only when Ethiopic text needs them.
import '@fontsource/noto-sans-ethiopic/400.css'
import '@fontsource/noto-sans-ethiopic/600.css'
import '@fontsource/noto-serif-ethiopic/400.css'
import '@fontsource/noto-serif-ethiopic/700.css'
import './styles/base.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root was not found in index.html.')
}

const locale = detectInitialLocale()
const { path } = splitLocale(window.location.pathname)
/** A visitor reading a page written at build time: it is already on the screen. */
const reading = rootElement.hasChildNodes() && !probablySignedIn()

// Sign-in (Firebase) and the app's frame download alongside the page instead of one after the other.
// A visitor who is reading does not wait for them; sign-in starts once the page is ready.
if (!reading) {
  preloadFirebaseAuth()
  if (probablySignedIn() || path === '/login') void import('./components/layout/AppFrame').catch(() => undefined)
}

// The browser offers its install prompt once, and early: kept for the "Install" button.
listenForInstall()

// Counts this arrival once, with no identifier of any kind (seo/record-visit.ts).
recordVisit()

// The interface language is fetched before the first render (English is built in). A page already on
// the screen stays there until its code and texts are here too, instead of giving way to "Loading…".
void Promise.all([loadLocale(locale).catch(() => undefined), reading ? loadPublicPage(path, locale) : undefined]).then(
  () => {
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  },
  (error: unknown) => {
    // The page's code did not arrive: the page written at build time stays readable, and its links work.
    if (!reloadAfterLoadError(error)) window.addEventListener('online', () => void reloadPage(error), { once: true })
  },
)
