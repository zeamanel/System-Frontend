import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loginPath, safeNext } from './next'

describe('safeNext', () => {
  it('goes back to the page of the app that was asked for', () => {
    for (const address of ['/documents/doc-1', '/templates/loan-agreement/create', '/billing?payment=p1', '/data?tab=lists#top', '/settings', '/search?q=%E1%89%A5%E1%8B%B5%E1%88%AD']) {
      expect(safeNext(address)).toBe(address)
    }
  })

  it('never follows an address outside the app', () => {
    const unsafe = ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)', 'documents', '/documents/../../evil', '/templates/../admin', '/login?next=/login', '/share/token', '/api/x', '/', '', null]
    for (const address of unsafe) expect(safeNext(address)).toBe('/')
  })

  it('knows every page behind sign-in', () => {
    const routes = readFileSync(join(process.cwd(), 'src/routes.tsx'), 'utf8')
    // The routes of the app are relative ("documents/:documentId"); the public ones start with "/".
    const sections = [...routes.matchAll(/<Route path="([a-z][a-z-]*)/g)].map((match) => match[1])
    expect(sections.length).toBeGreaterThan(10)
    for (const section of sections) expect(safeNext(`/${section}`)).toBe(`/${section}`)
  })
})

describe('loginPath', () => {
  it('carries the page only when there is one to come back to', () => {
    expect(loginPath('/documents/doc-1')).toBe('/login?next=%2Fdocuments%2Fdoc-1')
    expect(loginPath('/')).toBe('/login')
    expect(loginPath('//evil.example')).toBe('/login')
  })
})
