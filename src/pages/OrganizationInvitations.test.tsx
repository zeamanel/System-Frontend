import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { ToastProvider } from '../components/ui'
import { SessionContext } from '../session/context'
import type { SessionContextValue } from '../session/context'
import type { MyInvitations, OrganizationProfile, SessionUser } from '../lib/repositories'
import { getRepositories } from '../lib/repositories'
import { EMPTY_ORGANIZATION } from '../lib/organization/profile'
import OrganizationPage from './OrganizationPage'

// Invitations exist only with a real account: behave as the live app does.
vi.mock('../lib/repositories', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/repositories')>()),
  isFixtureDataSource: () => false,
}))

const me: SessionUser = { id: 'u1', name: 'Hana Girma', email: 'hana@example.com', role: 'user' }

function renderPage() {
  const session: SessionContextValue = {
    state: { status: 'authenticated', user: me },
    user: me,
    isAdmin: false,
    signIn: vi.fn(async () => me),
    signOut: vi.fn(async () => undefined),
  }
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <ToastProvider>
          <SessionContext.Provider value={session}>
            <OrganizationPage />
          </SessionContext.Provider>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}

const organization = () => getRepositories().organization
const abebe: OrganizationProfile = { ...EMPTY_ORGANIZATION, name: 'Abebe Print & Copy', role: 'owner' }
const invitedToAbebe: MyInvitations = {
  emailVerified: true,
  invitations: [
    {
      id: 'inv-1',
      organization: { id: 'org-1', name: 'Abebe Print & Copy' },
      role: 'member',
      invitedByName: 'Abebe Kebede',
      expiresAt: '2026-12-12T00:00:00.000Z',
    },
  ],
}

beforeEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('Joining an organization takes the person’s yes', () => {
  it('shows invitations to the person and joins only when they accept', async () => {
    let joined = false
    vi.spyOn(organization(), 'get').mockImplementation(async () => (joined ? { ...abebe, role: 'member' } : null))
    vi.spyOn(organization(), 'listMembers').mockResolvedValue([])
    const mine = vi.spyOn(organization(), 'myInvitations').mockImplementation(async () =>
      joined ? { emailVerified: true, invitations: [] } : invitedToAbebe,
    )
    const answer = vi.spyOn(organization(), 'answerInvitation').mockImplementation(async () => {
      joined = true
    })
    renderPage()

    const panel = await screen.findByTestId('org-invited')
    expect(within(panel).getByText('Abebe Kebede invited you to join Abebe Print & Copy. Role: Member.')).toBeInTheDocument()
    expect(answer).not.toHaveBeenCalled()

    fireEvent.click(within(panel).getByRole('button', { name: 'Accept and join' }))
    await waitFor(() => expect(answer).toHaveBeenCalledWith('inv-1', 'accept'))
    expect(await screen.findByText('You joined Abebe Print & Copy.')).toBeInTheDocument()
    // The page now shows the organization they chose, not a blank one to create.
    await waitFor(() => expect(screen.getByLabelText(/^Organization name/)).toHaveValue('Abebe Print & Copy'))
    expect(screen.queryByTestId('org-invited')).not.toBeInTheDocument()
    expect(mine.mock.calls.length).toBeGreaterThan(1)
  })

  it('declines without joining', async () => {
    vi.spyOn(organization(), 'get').mockResolvedValue(null)
    vi.spyOn(organization(), 'myInvitations').mockResolvedValue(invitedToAbebe)
    const answer = vi.spyOn(organization(), 'answerInvitation').mockResolvedValue()
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))
    await waitFor(() => expect(answer).toHaveBeenCalledWith('inv-1', 'decline'))
    expect(await screen.findByText('Invitation declined.')).toBeInTheDocument()
  })

  it('asks for a verified email before invitations can show', async () => {
    vi.spyOn(organization(), 'get').mockResolvedValue(null)
    vi.spyOn(organization(), 'myInvitations').mockResolvedValue({ emailVerified: false, invitations: [] })
    renderPage()
    expect(await screen.findByTestId('org-verify-for-invites')).toHaveTextContent('Verify your email address first')
    expect(screen.queryByTestId('org-invited')).not.toBeInTheDocument()
  })

  it('owners invite by email, see who has not joined yet, and withdraw invitations', async () => {
    vi.spyOn(organization(), 'get').mockResolvedValue(abebe)
    vi.spyOn(organization(), 'myInvitations').mockResolvedValue({ emailVerified: true, invitations: [] })
    vi.spyOn(organization(), 'listMembers').mockResolvedValue([
      { userId: 'u1', name: 'Hana Girma', email: 'hana@example.com', role: 'owner', joinedAt: '2026-01-01T00:00:00.000Z' },
    ])
    let pending = [
      {
        id: 'inv-9',
        email: 'kebede@example.com',
        role: 'member' as const,
        invitedByName: 'Hana Girma',
        createdAt: '2026-11-28T00:00:00.000Z',
        expiresAt: '2026-12-12T00:00:00.000Z',
      },
    ]
    vi.spyOn(organization(), 'listInvitations').mockImplementation(async () => pending)
    const invite = vi.spyOn(organization(), 'addMember').mockImplementation(async () => [])
    const revoke = vi.spyOn(organization(), 'revokeInvitation').mockImplementation(async () => {
      pending = []
    })
    renderPage()

    const list = await screen.findByTestId('org-invitations')
    expect(within(list).getByText('kebede@example.com')).toBeInTheDocument()
    expect(within(list).getByText(/^Invitation open until/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^Invite by email/), { target: { value: 'sara@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }))
    await waitFor(() => expect(invite).toHaveBeenCalledWith('sara@example.com', 'member'))
    expect(await screen.findByText('Invitation sent. They join when they accept it.')).toBeInTheDocument()

    fireEvent.click(within(list).getByRole('button', { name: 'Withdraw the invitation to kebede@example.com' }))
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('inv-9'))
    await waitFor(() => expect(screen.queryByTestId('org-invitations')).not.toBeInTheDocument())
  })
})
