/** Addresses of the public template pages. Kept apart from the catalogue, which is large. */
export const TEMPLATE_PAGES_PATH = '/document-templates'

export const templatePath = (slug: string): string => `${TEMPLATE_PAGES_PATH}/${slug}`
