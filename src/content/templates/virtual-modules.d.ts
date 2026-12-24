/** The parts of the template catalogue written by template-modules.ts. */
declare module 'virtual:templates/links' {
  export const POPULAR: readonly string[]
  export const NAMES: Readonly<Record<string, Record<'en' | 'am' | 'om', string> | undefined>>
}

declare module 'virtual:templates/list' {
  export interface ListedTemplate {
    slug: string
    title: Record<'en' | 'am' | 'om', string>
    description: string
  }
  const loaders: Record<string, () => Promise<{ default: Array<{ category: string; templates: ListedTemplate[] }> }>>
  export default loaders
}

declare module 'virtual:templates/detail' {
  export interface TemplatePageData {
    id: string
    slug: string
    category: string
    supportedLanguages: string[]
    title: string
    description: string
    questions: Array<{ label: string; required: boolean }>
    sections: string[]
  }
  export const CATEGORY_OF: Readonly<Record<string, string>>
  const loaders: Record<string, () => Promise<{ default: TemplatePageData[] }>>
  export default loaders
}
