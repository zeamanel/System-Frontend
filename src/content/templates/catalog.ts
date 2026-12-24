import type { Locale } from '../../i18n/locales'
import catalog from './catalog.json'

/**
 * The public template catalogue: what a visitor sees on the template pages
 * (/document-templates/…), written at build time for search engines. Exported
 * from the backend's built-in templates (system-backend: npm run export:catalog);
 * templates made only in the admin Template Factory appear in the app, not here,
 * until the catalogue is exported again.
 *
 * All of it, in three languages: for building the pages and for tests. Pages in
 * the browser use ./names and ./pages, which download only what is shown
 * (template-modules.ts).
 */

export interface PublicTemplate {
  id: string
  slug: string
  category: string
  popularity: number
  supportedLanguages: string[]
  title: Record<Locale, string>
  description: Record<Locale, string>
  questions: Array<{ label: Record<Locale, string>; required: boolean }>
  /** English names of the document's sections. */
  sections: string[]
  pageCount: number | null
}

export const PUBLIC_TEMPLATES: readonly PublicTemplate[] = catalog.templates as PublicTemplate[]
export const TEMPLATE_CATEGORIES: readonly string[] = [...catalog.categories].sort((a, b) => a.sortOrder - b.sortOrder).map((c) => c.slug)

export { TEMPLATE_PAGES_PATH, templatePath } from './paths'

export function findPublicTemplate(slug: string | undefined): PublicTemplate | null {
  return PUBLIC_TEMPLATES.find((template) => template.slug === slug) ?? null
}

/** Categories in their order, each with its templates (most used first); empty ones left out. */
export function templatesByCategory(): Array<{ category: string; templates: PublicTemplate[] }> {
  return TEMPLATE_CATEGORIES.map((category) => ({ category, templates: PUBLIC_TEMPLATES.filter((t) => t.category === category) })).filter(
    (group) => group.templates.length > 0,
  )
}

/** Other templates of the same kind, for links at the end of a template page. */
export function relatedTemplates(template: PublicTemplate, count = 6): PublicTemplate[] {
  return PUBLIC_TEMPLATES.filter((t) => t.category === template.category && t.slug !== template.slug).slice(0, count)
}
