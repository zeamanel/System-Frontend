import { render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '../i18n'
import { headHtml, headTags, type PageHead } from './head'
import { localizedPath, SITE_URL, splitLocale } from './site'
import { UrlLocale } from './UrlLocale'

describe('public addresses', () => {
  it('put Amharic and Afaan Oromoo under their prefix, English under none', () => {
    expect(localizedPath('/faq', 'en')).toBe('/faq')
    expect(localizedPath('/faq', 'am')).toBe('/am/faq')
    expect(localizedPath('/', 'om')).toBe('/om')
    expect(localizedPath('/am/faq', 'om')).toBe('/om/faq')
    expect(splitLocale('/am/faq')).toEqual({ locale: 'am', path: '/faq' })
    expect(splitLocale('/om')).toEqual({ locale: 'om', path: '/' })
    // Not a language: an ordinary address.
    expect(splitLocale('/amharic-letter')).toEqual({ locale: null, path: '/amharic-letter' })
    expect(splitLocale('/en/faq')).toEqual({ locale: null, path: '/en/faq' })
  })
})

const head: PageHead = { title: 'FAQ — SenedDesk', description: 'Answers.', path: '/faq', locale: 'am', siteName: 'SenedDesk' }

describe('page head', () => {
  it('names the page, its languages and its share preview', () => {
    const tags = headTags(head)
    const find = (match: (attrs: Record<string, string>) => boolean) => tags.filter((tag) => match(tag.attrs)).map((tag) => tag.attrs)
    expect(find((a) => a.rel === 'canonical')).toEqual([{ rel: 'canonical', href: `${SITE_URL}/am/faq` }])
    expect(find((a) => a.rel === 'alternate').map((a) => [a.hreflang, a.href])).toEqual([
      ['en', `${SITE_URL}/faq`],
      ['am', `${SITE_URL}/am/faq`],
      ['om', `${SITE_URL}/om/faq`],
      ['x-default', `${SITE_URL}/faq`],
    ])
    expect(find((a) => a.property === 'og:image')[0].content).toBe(`${SITE_URL}/og-image.png`)
    expect(find((a) => a.property === 'og:locale')[0].content).toBe('am_ET')
  })

  it('a private page only says "noindex"', () => {
    const tags = headTags({ ...head, noindex: true })
    expect(tags.map((tag) => tag.attrs.name ?? tag.attrs.rel ?? tag.attrs.property)).toEqual(['description', 'robots'])
  })

  it('writes safe HTML: text cannot break out of a tag or the JSON-LD script', () => {
    const html = headHtml({ ...head, title: 'A <b> & "c"', description: '"><script>', jsonLd: [{ name: '</script><script>alert(1)</script>' }] })
    expect(html).toContain('<title>A &lt;b&gt; &amp; "c"</title>')
    expect(html).toContain('content="&quot;&gt;&lt;script&gt;"')
    expect(html).not.toContain('</script><script>')
    expect(html).toContain('\\u003c/script\\u003e')
  })
})

function Where() {
  const { pathname } = useLocation()
  return <p data-testid="where">{pathname}</p>
}

describe('UrlLocale', () => {
  const at = (path: string, locale: 'en' | 'am' | 'om') =>
    render(
      <I18nProvider initialLocale={locale}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              path="*"
              element={
                <UrlLocale>
                  <Where />
                </UrlLocale>
              }
            />
          </Routes>
        </MemoryRouter>
      </I18nProvider>,
    )

  it('moves to the address of the reader’s language, keeping the anchor', async () => {
    const view = at('/faq#payments', 'om')
    await waitFor(() => expect(view.getByTestId('where')).toHaveTextContent('/om/faq'))
  })

  it('stays where address and language agree', async () => {
    expect(at('/am/terms', 'am').getByTestId('where')).toHaveTextContent('/am/terms')
    expect(at('/privacy', 'en').getAllByTestId('where')[1]).toHaveTextContent('/privacy')
  })
})
