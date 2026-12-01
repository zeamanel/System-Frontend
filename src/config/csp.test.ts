import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The Content-Security-Policy in public/_headers lists the origins the app
 * talks to by hand. These checks fail when the production settings move
 * (another API address, another Firebase project) without the policy.
 */
// Tests run from the project root.
const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8')

function productionSetting(name: string): string {
  const line = read('.env.production')
    .split('\n')
    .find((l) => l.startsWith(`${name}=`))
  return line?.slice(name.length + 1).trim() ?? ''
}

function policy(): Map<string, string[]> {
  const header = read('public/_headers')
    .split('\n')
    .find((l) => l.trim().startsWith('Content-Security-Policy:'))
  expect(header, 'a Content-Security-Policy for every page').toBeDefined()
  const directives = header!.trim().slice('Content-Security-Policy:'.length).split(';')
  return new Map(
    directives
      .map((d) => d.trim().split(/\s+/))
      .filter((parts) => parts[0])
      .map(([name, ...values]) => [name, values]),
  )
}

describe('Content-Security-Policy', () => {
  it('lets the app reach its API and Firebase sign-in, from the production settings', () => {
    const csp = policy()
    expect(csp.get('connect-src')).toContain(new URL(productionSetting('VITE_API_BASE_URL')).origin)
    expect(csp.get('connect-src')).toEqual(expect.arrayContaining(['https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com']))
    expect(csp.get('frame-src')).toContain(`https://${productionSetting('VITE_FIREBASE_AUTH_DOMAIN')}`)
  })

  it('allows the Google script the Drive picker loads', () => {
    const source = read('src/lib/google/picker.ts')
    const script = /PICKER_SCRIPT = '([^']+)'/.exec(source)?.[1] ?? ''
    expect(policy().get('script-src')).toContain(new URL(script).origin)
  })

  it('keeps scripts strict: no inline or eval, no plugins, no framing, no other base', () => {
    const csp = policy()
    expect(csp.get('script-src')).not.toContain("'unsafe-inline'")
    expect(csp.get('script-src')).not.toContain("'unsafe-eval'")
    expect(csp.get('script-src')?.some((v) => v.includes('*'))).toBe(false)
    expect(csp.get('default-src')).toEqual(["'self'"])
    expect(csp.get('object-src')).toEqual(["'none'"])
    expect(csp.get('base-uri')).toEqual(["'self'"])
    expect(csp.get('frame-ancestors')).toEqual(["'none'"])
  })

  it('works with the page: index.html has no inline scripts', () => {
    const scripts = read('index.html').match(/<script\b[^>]*>/g) ?? []
    expect(scripts.length).toBeGreaterThan(0)
    for (const tag of scripts) expect(tag).toMatch(/\bsrc=/)
  })
})
