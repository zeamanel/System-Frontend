import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/**
 * The public template catalogue (src/content/templates/catalog.json, about
 * 80 KB compressed) in parts, so a page downloads only what it shows:
 *
 *  - virtual:templates/links            the names of the templates other pages link to
 *  - virtual:templates/list             loaders of the list page's data, one per language
 *  - virtual:templates/detail           loaders of the template pages' data, one per category and language
 *
 * Code for the browser uses these through src/content/templates/public.ts;
 * the whole file is only for building the pages and for tests.
 */

type Texts = Record<string, string>
interface CatalogTemplate {
  id: string
  slug: string
  category: string
  supportedLanguages: string[]
  title: Texts
  description: Texts
  questions: Array<{ label: Texts; required: boolean }>
  sections: string[]
}
interface Catalog {
  categories: Array<{ slug: string; sortOrder: number }>
  templates: CatalogTemplate[]
}

const PREFIX = 'virtual:templates/'
const RESOLVED = `\0${PREFIX}`
const LANGUAGES = ['en', 'am', 'om']
const FILE = new URL('./src/content/templates/catalog.json', import.meta.url)
/** The first templates (most used) are on the home page. */
const POPULAR = 12

/** True for the parts only template pages need: not stored for offline use. */
export const isTemplateDetail = (moduleId: string): boolean => moduleId.startsWith(`${RESOLVED}detail/`)

export function templateModules(linked: readonly string[]): Plugin {
  const js = (value: unknown) => `export default ${JSON.stringify(value)}`
  const loaders = (entries: Array<[key: string, id: string]>) =>
    `{${entries.map(([key, id]) => `${JSON.stringify(key)}: () => import(${JSON.stringify(PREFIX + id)})`).join(',')}}`

  return {
    name: 'seneddesk-template-modules',
    resolveId: (id) => (id.startsWith(PREFIX) ? `\0${id}` : undefined),
    load(id) {
      if (!id.startsWith(RESOLVED)) return undefined
      const { categories, templates } = JSON.parse(readFileSync(FILE, 'utf8')) as Catalog
      const order = [...categories].sort((a, b) => a.sortOrder - b.sortOrder).map((category) => category.slug)
      const inCategory = (category: string) => templates.filter((template) => template.category === category)
      const [part, ...rest] = id.slice(RESOLVED.length).split('/')

      if (part === 'links') {
        const missing = linked.filter((slug) => !templates.some((template) => template.slug === slug))
        if (missing.length > 0) this.error(`linked templates that are not in the catalogue: ${missing.join(', ')}`)
        const names = Object.fromEntries(templates.filter((t, i) => i < POPULAR || linked.includes(t.slug)).map((t) => [t.slug, t.title]))
        return `export const POPULAR = ${JSON.stringify(templates.slice(0, POPULAR).map((t) => t.slug))}\nexport const NAMES = ${JSON.stringify(names)}`
      }
      if (part === 'list' && rest.length === 0) return `export default ${loaders(LANGUAGES.map((language) => [language, `list/${language}`]))}`
      if (part === 'list') {
        const [language] = rest
        // Names in every language: a search finds a template by any of them.
        return js(
          order
            .map((category) => ({ category, templates: inCategory(category).map((t) => ({ slug: t.slug, title: t.title, description: t.description[language] })) }))
            .filter((group) => group.templates.length > 0),
        )
      }
      if (part === 'detail' && rest.length === 0) {
        const parts = order.flatMap((category) => LANGUAGES.map((language): [string, string] => [`${category}/${language}`, `detail/${category}/${language}`]))
        const categoryOf = Object.fromEntries(templates.map((t) => [t.slug, t.category]))
        return `export const CATEGORY_OF = ${JSON.stringify(categoryOf)}\nexport default ${loaders(parts)}`
      }
      const [category, language] = rest
      return js(
        inCategory(category).map((t) => ({
          id: t.id,
          slug: t.slug,
          category: t.category,
          supportedLanguages: t.supportedLanguages,
          title: t.title[language],
          description: t.description[language],
          questions: t.questions.map((question) => ({ label: question.label[language], required: question.required })),
          // The section names are in English in the catalogue.
          sections: language === 'en' ? t.sections : [],
        })),
      )
    },
  }
}
