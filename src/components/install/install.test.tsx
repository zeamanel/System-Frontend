import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { listenForInstall, resetInstall, wayFor } from '../../lib/install/install'
import { InstallButton } from './InstallButton'
import { InstallCard } from './InstallCard'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const agent = (value: string) => vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(value)
const show = () =>
  render(
    <I18nProvider>
      <InstallButton>Install SenedDesk</InstallButton>
      <InstallCard />
    </I18nProvider>,
  )
const buttons = () => screen.queryAllByTestId('install-button')

function offerPrompt(outcome: 'accepted' | 'dismissed') {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(async () => undefined),
    userChoice: Promise.resolve({ outcome }),
  })
  act(() => void window.dispatchEvent(event))
  return event
}

listenForInstall()

beforeEach(() => {
  window.localStorage.clear()
  resetInstall()
})
afterEach(() => vi.restoreAllMocks())

describe('how each browser installs it', () => {
  it.each([
    ['iPhone Safari', IPHONE, 5, 'ios'],
    ['iPad (calls itself a Mac)', MAC_SAFARI, 5, 'ios'],
    ['Mac Safari', MAC_SAFARI, 0, 'mac'],
    ['Android Chrome', ANDROID, 5, 'android'],
    ['Windows Chrome', WINDOWS, 0, 'desktop'],
    ['Firefox on a computer', 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 0, 'other'],
    ['Facebook on Android', `${ANDROID} [FB_IAB/FB4A;FBAV/490.0.0.0;]`, 5, 'in-app'],
    ['a page inside an Android app', ANDROID.replace('; K)', '; K; wv)'), 5, 'in-app'],
    ['a page inside an iPhone app', IPHONE.replace(' Safari/604.1', ''), 5, 'in-app'],
  ])('%s', (_name, userAgent, touch, way) => expect(wayFor(userAgent, touch)).toBe(way))
})

describe('the install button', () => {
  it("opens the browser's own prompt, and goes away once installed", async () => {
    agent(ANDROID)
    show()
    const event = offerPrompt('accepted')
    expect(event.defaultPrevented).toBe(true)
    fireEvent.click(buttons()[0])
    expect(event.prompt).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(buttons()).toHaveLength(0))
    expect(screen.queryByTestId('install-card')).toBeNull()
  })

  it('stays after a "no", with the steps by hand', async () => {
    agent(ANDROID)
    show()
    const event = offerPrompt('dismissed')
    await act(async () => fireEvent.click(buttons()[0]))
    expect(event.prompt).toHaveBeenCalledTimes(1)
    fireEvent.click(buttons()[0])
    expect(await screen.findByText(/Add to Home screen/)).toBeInTheDocument()
    expect(event.prompt).toHaveBeenCalledTimes(1)
  })

  it('shows iPhone steps on an iPhone', async () => {
    agent(IPHONE)
    show()
    fireEvent.click(buttons()[0])
    expect(await screen.findByText(/Tap the Share button/)).toBeInTheDocument()
  })

  it('comes back when the browser offers it again (it was removed)', () => {
    agent(WINDOWS)
    window.localStorage.setItem('docuA4.installed', '1')
    show()
    expect(buttons()).toHaveLength(0)
    offerPrompt('accepted')
    expect(buttons().length).toBeGreaterThan(0)
  })

  it('is not shown inside the installed app', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('standalone'), addEventListener() {}, removeEventListener() {} }))
    show()
    expect(buttons()).toHaveLength(0)
    vi.unstubAllGlobals()
  })
})

it('the card on the home page stays away once dismissed; the button elsewhere stays', () => {
  agent(ANDROID)
  const first = show()
  fireEvent.click(screen.getByRole('button', { name: 'Not now' }))
  expect(screen.queryByTestId('install-card')).toBeNull()
  first.unmount()
  show()
  expect(screen.queryByTestId('install-card')).toBeNull()
  expect(buttons()).toHaveLength(1)
})
