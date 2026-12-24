import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Suspense, createElement } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PUBLIC_TEMPLATES } from './content/templates/catalog'
import { loadTemplate, useTemplate } from './content/templates/pages'
import { onDemand } from './lib/on-demand'
import { findPublicPage } from './public-pages'

const source = join(process.cwd(), 'src')

describe('first download', () => {
  it('pages never import the whole template catalogue, or every language of the samples and answers', () => {
    const files = readdirSync(source, { recursive: true, encoding: 'utf8' }).filter(
      (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.startsWith('prerender'),
    )
    const heavy = files.filter((file) => /from '[./\w-]*(templates\/catalog|content\/samples|content\/answers)'/.test(readFileSync(join(source, file), 'utf8')))
    expect(files.length).toBeGreaterThan(100)
    expect(heavy).toEqual([])
  })

  it('a template page gets its own template, whatever its category, and others of its kind', async () => {
    for (const template of PUBLIC_TEMPLATES) {
      await loadTemplate(template.slug, 'am')
      // eslint-disable-next-line react-hooks/rules-of-hooks -- reads loaded data; it keeps no React state
      const found = useTemplate(template.slug, 'am')
      expect(found?.template.title).toBe(template.title.am)
      expect(found?.template.questions).toHaveLength(template.questions.length)
      expect(found?.related.every((other) => other.category === template.category && other.slug !== template.slug)).toBe(true)
    }
    expect(useTemplate('constructor', 'am')).toBeNull()
  })

  it('knows the public pages by address', () => {
    expect(findPublicPage('/document-templates/loan-agreement')?.path).toBe('/document-templates/:slug')
    expect(findPublicPage('/')?.path).toBe('/')
    expect(findPublicPage('/documents')).toBeNull()
  })
})

describe('content on demand', () => {
  it('shows at once when it was loaded ahead, and waits when it was not', async () => {
    const texts = onDemand(async (key) => `text ${key}`)
    const Page = ({ name }: { name: string }) => createElement('p', null, texts.use(name))
    const show = (name: string) => createElement(Suspense, { fallback: createElement('p', null, 'waiting') }, createElement(Page, { name }))
    await texts.load('a')
    const view = render(show('a'))
    expect(screen.getByText('text a')).toBeInTheDocument()
    view.rerender(show('b'))
    expect(screen.getByText('waiting')).toBeInTheDocument()
    expect(await screen.findByText('text b')).toBeInTheDocument()
  })

  it('downloads once, and tries again after a failure', async () => {
    const fetchKey = vi.fn(async () => 'ok').mockRejectedValueOnce(new Error('offline'))
    const texts = onDemand(fetchKey)
    await expect(texts.load('a')).rejects.toThrow('offline')
    expect(() => texts.use('a')).toThrow('offline')
    await expect(texts.load('a')).resolves.toBe('ok')
    await texts.load('a')
    expect(fetchKey).toHaveBeenCalledTimes(2)
  })
})
