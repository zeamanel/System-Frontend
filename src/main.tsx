import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { detectInitialLocale, loadLocale } from './i18n'
import { preloadFirebaseAuth } from './lib/firebase/client'
import { recordVisit } from './seo/record-visit'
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

// Built app only: a service worker keeps the app's files, so it opens with no connection.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

// Sign-in (Firebase) downloads alongside the page instead of inside the first file.
preloadFirebaseAuth()

// Counts this arrival once, with no identifier of any kind (seo/record-visit.ts).
recordVisit()

// The interface language is fetched before the first render (English is built in).
void loadLocale(detectInitialLocale())
  .catch(() => undefined)
  .then(() => {
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
