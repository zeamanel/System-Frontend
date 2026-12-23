import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { PreferencesContext } from '../../preferences/context'
import type { PreferencesContextValue } from '../../preferences/context'
import { RegionMenu } from './RegionMenu'

const preferencesValue: PreferencesContextValue = {
  preferences: {
    countryCode: 'ET',
    preferredLanguage: 'en',
    regionCode: null,
    city: null,
    defaultDocumentLanguage: 'en',
    organizationId: null,
    formatting: { dateFormat: 'gregorian', numberFormat: 'latn' },
  },
  country: 'ET',
  preferredLanguage: 'en',
  defaultDocumentLanguage: 'en',
  regionCode: null,
  city: null,
  formatting: { dateFormat: 'gregorian', numberFormat: 'latn' },
  occupation: null,
  onboarded: undefined,
  synced: true,
  saveStatus: 'idle',
  lastError: null,
  setCountry: vi.fn(async () => undefined),
  setPreferredLanguage: vi.fn(async () => undefined),
  setDefaultDocumentLanguage: vi.fn(async () => undefined),
  setRegion: vi.fn(async () => undefined),
  setCity: vi.fn(async () => undefined),
  setFormatting: vi.fn(async () => undefined),
  setOccupation: vi.fn(async () => undefined),
  updatePreferences: vi.fn(async () => undefined),
  retrySave: vi.fn(async () => undefined),
}

function renderRegionMenu() {
  return render(
    <I18nProvider>
      <PreferencesContext.Provider value={preferencesValue}>
        <RegionMenu />
      </PreferencesContext.Provider>
    </I18nProvider>,
  )
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Region and language' }))
}

describe('RegionMenu language options', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
  })

  it('lists each language by its own name, with no "still in English" note', async () => {
    const user = userEvent.setup()
    renderRegionMenu()
    await openMenu(user)

    expect(screen.getAllByRole('radio').map((option) => option.textContent)).toEqual([
      'English',
      'አማርኛ',
      'Afaan Oromoo',
    ])
  })

  it('switches the menu itself to Afaan Oromoo and saves the choice', async () => {
    const user = userEvent.setup()
    renderRegionMenu()
    await openMenu(user)

    await user.click(screen.getByRole('radio', { name: 'Afaan Oromoo' }))

    expect(screen.getByRole('radio', { name: 'Afaan Oromoo' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'false')
    expect(preferencesValue.setPreferredLanguage).toHaveBeenCalledWith('om')
    expect(await screen.findByText('Biyya')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Naannoo fi afaan' })).toHaveTextContent('OM')
  })

  it('moves the panel back in when it would start off the left of a phone screen', async () => {
    const width = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(360)
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ left: -16, right: 226 } as DOMRect)
    try {
      const user = userEvent.setup()
      renderRegionMenu()
      await openMenu(user)
      expect(screen.getByRole('dialog')).toHaveStyle({ transform: 'translateX(24px)' })
    } finally {
      rect.mockRestore()
      width.mockRestore()
    }
  })
})
