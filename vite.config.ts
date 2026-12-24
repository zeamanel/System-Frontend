/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { productionDataSettings } from './build-settings'
import { ANSWER_TEMPLATES } from './src/content/answers/catalog'
import { CALCULATORS } from './src/content/calculators/catalog'
import { HOME_SAMPLES } from './src/content/samples/types'
import { isTemplateDetail, templateModules } from './template-modules'

const APP_VERSION = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version

/** Templates that pages other than the template pages link to by name. */
const LINKED_TEMPLATES = [...HOME_SAMPLES, ...Object.values(ANSWER_TEMPLATES).flat(), ...CALCULATORS.flatMap((calculator) => calculator.related)]

/**
 * Writes /sw.js (from pwa/service-worker.js) with this build's code files to
 * store on install, so the app opens with no connection. Other fonts and images,
 * and the texts of the public template pages, are left out (stored when first used).
 */
function serviceWorker(): Plugin {
  return {
    name: 'seneddesk-service-worker',
    // After Vite has dropped the code files that only held styles: a listed file that is not there stops the install.
    enforce: 'post',
    // The app build only (not the build-time page renderer).
    apply: (_config, { command, isSsrBuild }) => command === 'build' && !isSsrBuild,
    generateBundle(_options, bundle) {
      const code = Object.values(bundle)
        .filter((file) => /\.(js|css)$/.test(file.fileName) && !(file.type === 'chunk' && file.moduleIds.length > 0 && file.moduleIds.every(isTemplateDetail)))
        .map((file) => file.fileName)
      // The default Amharic faces (about 270 KB together), so Amharic reads right offline from the start.
      const ethiopic = Object.keys(bundle).filter((file) => /noto-(sans|serif)-ethiopic-ethiopic-\d+-normal-[^/]+\.woff2$/.test(file))
      const precache = ['/index.html', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', ...[...code, ...ethiopic].map((file) => `/${file}`)]
      const source = readFileSync(new URL('./pwa/service-worker.js', import.meta.url), 'utf8')
        .replace('self.__SW_BUILD__', JSON.stringify(Date.now().toString(36)))
        .replace('self.__SW_PRECACHE__', JSON.stringify(precache))
      if (source.includes('self.__SW_')) this.error('service worker: placeholders were not filled in')
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode, isSsrBuild }) => {
  if (mode === 'production') {
    // The live site uses the live backend; Cloudflare preview deploys use demo data (build-settings.ts).
    Object.assign(process.env, productionDataSettings(process.env))
  }

  return {
    plugins: [react(), templateModules(LINKED_TEMPLATES), serviceWorker()],
    // Shown on the Settings page, so support can tell which version a user has.
    define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
    build: {
      // Which styles each page needs, for the pages written at build time (scripts/prerender.mjs).
      manifest: !isSsrBuild,
      rollupOptions: {
        treeshake: {
          // The demo data files only declare sample data (their top-level code
          // just builds arrays), so when nothing uses them — production builds
          // for the live backend — they are dropped from the download.
          moduleSideEffects: (id: string) => !/[\\/]src[\\/]lib[\\/]repositories[\\/]fixtures[\\/]/.test(id),
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  }
})
