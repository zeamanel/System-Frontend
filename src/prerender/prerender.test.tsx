import { describe, expect, it } from 'vitest'
import { prerenderTargets, robotsTxt, sitemapXml } from './pages'
import { renderPage } from './entry'

describe('pages written at build time', () => {
  it('cover every public page in every language', () => {
    const targets = prerenderTargets()
    expect(targets).toHaveLength(18)
    expect(targets.filter((t) => t.path === '/').map((t) => [t.url, t.file])).toEqual([
      ['/', 'index.html'],
      ['/am', 'am.html'],
      ['/om', 'om.html'],
    ])
    expect(targets.find((t) => t.url === '/am/faq')).toEqual({ url: '/am/faq', path: '/faq', locale: 'am', file: 'am/faq.html' })
    expect(targets.find((t) => t.url === '/verify')?.file).toBe('verify.html')
  })

  it.each(prerenderTargets())('$url has its text and its head', async ({ url, path, locale }) => {
    const { html, head } = await renderPage(url, path, locale)
    expect(html).toMatch(/<h1[^>]*>[^<]+<\/h1>/)
    expect(head).toMatchObject({ path, locale })
    expect(head.title.length).toBeGreaterThan(3)
    expect(head.description.length).toBeGreaterThan(40)
    expect(head.noindex).toBeFalsy()
  })

  it('the FAQ carries every question and answer for search results', async () => {
    const { html, head } = await renderPage('/om/faq', '/faq', 'om')
    const data = head.jsonLd?.[0] as { '@type': string; mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> }
    expect(data['@type']).toBe('FAQPage')
    // Every question on the page, except one whose answer is not written yet (the refund rule).
    expect(data.mainEntity.length).toBeGreaterThanOrEqual((html.match(/<details/g) ?? []).length - 1)
    for (const question of data.mainEntity) {
      expect(question.name).not.toContain('[[')
      expect(question.acceptedAnswer.text.length).toBeGreaterThan(10)
    }
  })

  it('links within a language stay in it', async () => {
    const { html } = await renderPage('/am/about', '/about', 'am')
    expect(html).toContain('href="/am/faq"')
    expect(html).not.toMatch(/href="\/faq"/)
  })

  it('list every page in the sitemap, and keep previews out of search', () => {
    const sitemap = sitemapXml()
    expect((sitemap.match(/<url>/g) ?? []).length).toBe(18)
    expect(sitemap).toContain('<loc>https://seneddesk.com/</loc>')
    expect(sitemap).toContain('<loc>https://seneddesk.com/am</loc>')
    expect(sitemap).toContain('<loc>https://seneddesk.com/om/privacy</loc>')
    expect(sitemap).toContain('hreflang="x-default" href="https://seneddesk.com/verify"')
    expect(robotsTxt({ preview: false })).toContain('Sitemap: https://seneddesk.com/sitemap.xml')
    expect(robotsTxt({ preview: true })).toBe('User-agent: *\nDisallow: /\n')
  })
})
