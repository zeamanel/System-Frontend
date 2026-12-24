// Writes the public pages as finished HTML after the build (npm run build):
// the text is in the page itself, for search engines and share previews, and
// the app takes over when it loads. Also writes app.html (the app shell, not
// to be listed), sitemap.xml and robots.txt.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const ssr = join(root, 'dist-ssr')

const { renderPage, prerenderTargets, contentSources, sitemapXml, robotsTxt, headHtml, isCloudflarePreview } = await import(pathToFileURL(join(ssr, 'entry.js')).href)

const template = readFileSync(join(dist, 'index.html'), 'utf8')
const manifestPath = join(dist, '.vite', 'manifest.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))

/** The stylesheets a page's code needs (its own and those of the code it imports). */
function stylesFor(source) {
  const seen = new Set()
  const css = new Set()
  const visit = (key) => {
    if (seen.has(key) || !manifest[key]) return
    seen.add(key)
    for (const file of manifest[key].css ?? []) css.add(`/${file}`)
    for (const imported of manifest[key].imports ?? []) visit(imported)
  }
  visit(source)
  // The entry's styles are already linked by the template.
  for (const file of manifest['index.html']?.css ?? []) css.delete(`/${file}`)
  return [...css]
}

/** The code files a page needs (its own, the code it imports, and its texts): the browser fetches them together. */
function scriptsFor(sources) {
  const seen = new Set()
  const js = new Set()
  const visit = (key) => {
    if (seen.has(key) || !manifest[key]) return
    seen.add(key)
    if (manifest[key].file.endsWith('.js')) js.add(`/${manifest[key].file}`)
    for (const imported of manifest[key].imports ?? []) visit(imported)
  }
  for (const source of sources) {
    if (!manifest[source]) throw new Error(`prerender: ${source} is not in the build`)
    visit(source)
  }
  // The entry is already started by the template.
  js.delete(`/${manifest['index.html'].file}`)
  return [...js]
}

const PAGE_SOURCES = {
  '/': 'src/pages/HomePage.tsx',
  '/document-templates': 'src/pages/public-templates/TemplateCatalogPage.tsx',
  '/about': 'src/pages/info/AboutPage.tsx',
  '/faq': 'src/pages/info/FaqPage.tsx',
  '/terms': 'src/pages/info/LegalPage.tsx',
  '/privacy': 'src/pages/info/LegalPage.tsx',
  '/verify': 'src/pages/VerifyPage.tsx',
  '/answers': 'src/pages/answers/AnswerIndexPage.tsx',
  '/calculators': 'src/pages/calculators/CalculatorIndexPage.tsx',
  '/calculators/salary-income-tax': 'src/pages/calculators/PayrollCalculatorPage.tsx',
  '/calculators/withholding-tax': 'src/pages/calculators/WithholdingCalculatorPage.tsx',
}

const pageSource = (path) =>
  PAGE_SOURCES[path] ??
  (path.startsWith('/document-templates/') ? 'src/pages/public-templates/PublicTemplatePage.tsx' : path.startsWith('/answers/') ? 'src/pages/answers/AnswerPage.tsx' : '')

const withoutHead = template
  .replace(/<title>[\s\S]*?<\/title>\s*/, '')
  .replace(/<meta\s+name="description"[\s\S]*?\/?>\s*/, '')

function page({ lang, head, styles = [], scripts = [], body = '' }) {
  const links = [
    ...styles.map((href) => `<link rel="stylesheet" crossorigin href="${href}">`),
    ...scripts.map((href) => `<link rel="modulepreload" crossorigin href="${href}">`),
  ].join('\n    ')
  return withoutHead
    .replace(/<html lang="[^"]*"/, `<html lang="${lang}"`)
    .replace('</head>', `    ${head}\n    ${links}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
}

// The app behind sign-in and private links (reviews, shares, verification results): never listed.
// (index.html becomes the home page below.)
const shell = page({ lang: 'en', head: '<title>SenedDesk</title>\n    <meta name="robots" content="noindex">' })
writeFileSync(join(dist, 'app.html'), shell)

let written = 0
for (const target of prerenderTargets()) {
  const { html, head } = await renderPage(target.url, target.path, target.locale)
  const file = join(dist, target.file)
  mkdirSync(dirname(file), { recursive: true })
  const source = pageSource(target.path)
  writeFileSync(
    file,
    page({ lang: target.locale, head: headHtml(head), styles: stylesFor(source), scripts: scriptsFor([source, ...contentSources(target.path, target.locale)]), body: html }),
  )
  written += 1
}

const preview = isCloudflarePreview(process.env)
writeFileSync(join(dist, 'robots.txt'), robotsTxt({ preview }))
if (!preview) writeFileSync(join(dist, 'sitemap.xml'), sitemapXml())

// Build-only files: not served.
rmSync(join(dist, '.vite'), { recursive: true, force: true })
rmSync(ssr, { recursive: true, force: true })
console.log(`prerender: ${written} pages, app.html, robots.txt${preview ? ' (preview: not listed)' : ', sitemap.xml'}`)
