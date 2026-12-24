import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../../i18n'
import { gregorianToEthiopian } from '../../lib/ethiopian/calendar'
import { addDays, addMonths, daysLeft, nextReminder, today, toParts } from '../../lib/reminders/dates'
import { getRepositories } from '../../lib/repositories'
import { NotificationsMenu } from '../layout/NotificationsMenu'
import { DocumentListItem } from '../documents/DocumentListItem'
import { ToastProvider } from '../ui'
import { EndDateBar } from './EndDateBar'
import { EndDateDialog } from './EndDateDialog'
import { EndingSoonPanel } from './EndingSoonPanel'

const KEY = 'docuA4.fixture.reminders'
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, { endsOn: string; daysBefore: number[] }>
const save = (inDays: number, id = 'doc-fixture-1', daysBefore = [30, 7, 0]) =>
  localStorage.setItem(KEY, JSON.stringify({ [id]: { endsOn: addDays(today(), inDays), daysBefore } }))

function Opened() {
  return <p>opened {useParams().id}</p>
}
function show(ui: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nProvider>
        <ToastProvider>
          <MemoryRouter>
            <Routes>
              <Route path="/" element={ui} />
              <Route path="/documents/:id" element={<Opened />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  )
}
const opened = vi.fn()
const DOC = { id: 'doc-fixture-1', title: 'Rental agreement' }

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(KEY, '{}')
})

describe('reminder days', () => {
  it('counts in Ethiopian days and keeps to the end of a shorter month', () => {
    expect(today(Date.parse('2027-01-01T21:30:00Z'))).toBe('2027-01-02')
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29')
    expect(addMonths('2026-12-24', 12)).toBe('2027-12-24')
    expect(daysLeft('2027-03-01', '2027-02-27')).toBe(2)
    expect(nextReminder('2027-03-01', [30, 7, 0], '2027-02-22')).toBe('2027-03-01')
    expect(nextReminder('2027-03-01', [7], '2027-02-22')).toBeNull()
  })
})

describe('EndDateDialog', () => {
  it('saves a date from the quick choices, with the reminder days', async () => {
    const onClose = vi.fn()
    show(<EndDateDialog documentId="doc-fixture-1" onClose={onClose} />)
    expect(screen.getByTestId('reminder-save')).toBeDisabled()
    fireEvent.click(screen.getByTestId('reminder-in-12'))
    expect(screen.getByTestId('date-picker-both')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('reminder-days-60'))
    fireEvent.click(screen.getByTestId('reminder-days-7'))
    fireEvent.click(screen.getByTestId('reminder-save'))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(stored()['doc-fixture-1'].endsOn).toBe(addMonths(today(), 12))
    expect([...stored()['doc-fixture-1'].daysBefore].sort((a, b) => a - b)).toEqual([0, 30, 60])
  })

  it('offers no past day, and no reminder that could not come any more', () => {
    show(<EndDateDialog documentId="doc-fixture-1" onClose={vi.fn()} />)
    const now = new Date()
    expect(screen.getAllByRole('gridcell')[now.getDate() - 1]).toBeDisabled()
    // Next month's first day: less than 60 days away.
    fireEvent.click(screen.getByLabelText('Next month'))
    fireEvent.click(screen.getAllByRole('gridcell')[0])
    expect(screen.getByTestId('reminder-days-60')).toBeDisabled()
    expect(screen.getByTestId('reminder-days-0')).toBeEnabled()
  })

  it('shows the same day in the Ethiopian calendar', () => {
    show(<EndDateDialog documentId="doc-fixture-1" onClose={vi.fn()} />)
    fireEvent.click(screen.getByTestId('date-picker-ethiopian'))
    fireEvent.click(screen.getByTestId('reminder-in-12'))
    const chosen = gregorianToEthiopian(toParts(addMonths(today(), 12)))
    expect(screen.getByTestId('date-picker-title')).toHaveTextContent(String(chosen.year))
    expect(screen.getByRole('gridcell', { selected: true })).toHaveTextContent(String(chosen.day))
  })

  it('removes a saved date', async () => {
    save(90)
    const onClose = vi.fn()
    show(<EndDateDialog documentId="doc-fixture-1" onClose={onClose} />)
    fireEvent.click(await screen.findByTestId('reminder-remove'))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(stored()).toEqual({})
  })
})

describe('EndDateBar', () => {
  it('is there only when the end is near or has passed', async () => {
    save(31)
    const { unmount } = show(<><EndDateBar document={DOC} onChangeDate={vi.fn()} onOpenDocument={opened} /><EndingSoonPanel /></>)
    expect(await screen.findByTestId('ending-soon')).toHaveTextContent('Ends in 31 days')
    expect(screen.queryByTestId('end-date-bar')).toBeNull()
    unmount()
    save(-1)
    show(<EndDateBar document={DOC} onChangeDate={vi.fn()} onOpenDocument={opened} />)
    expect(await screen.findByTestId('end-date-bar')).toHaveTextContent('Ended')
  })

  it('renews: a copy under its own name opens, after the latest text was saved', async () => {
    save(1)
    const beforeRenew = vi.fn(async () => true)
    show(<EndDateBar document={DOC} onChangeDate={vi.fn()} onOpenDocument={opened} beforeRenew={beforeRenew} />)
    expect(await screen.findByTestId('end-date-bar')).toHaveTextContent('Ends tomorrow')
    fireEvent.click(screen.getByTestId('end-date-renew'))
    await waitFor(() => expect(opened).toHaveBeenCalled())
    expect(beforeRenew).toHaveBeenCalled()
    const copy = await getRepositories().documents.get(opened.mock.calls[0][0] as string)
    expect(copy?.title).toBe('Rental agreement (renewal)')
    expect(copy?.id).not.toBe('doc-fixture-1')
  })

  it('does not copy when the latest text could not be saved', async () => {
    save(1)
    const duplicate = vi.spyOn(getRepositories().documents, 'duplicate')
    show(<EndDateBar document={DOC} onChangeDate={vi.fn()} onOpenDocument={opened} beforeRenew={async () => false} />)
    fireEvent.click(await screen.findByTestId('end-date-renew'))
    await Promise.resolve()
    expect(duplicate).not.toHaveBeenCalled()
    duplicate.mockRestore()
  })
})

describe('elsewhere', () => {
  it('home page: nothing without end dates, or when they are far', async () => {
    save(61)
    show(<EndingSoonPanel />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByTestId('ending-soon')).toBeNull()
  })

  it('a document in a list says when it ends', async () => {
    const document = (await getRepositories().documents.list()).find(({ id }) => id === 'doc-fixture-1')!
    show(<DocumentListItem document={document} endsOn={addDays(today(), 12)} />)
    expect(screen.getByText('Ends in 12 days')).toBeInTheDocument()
  })

  it('a notification about a document opens it', async () => {
    show(<NotificationsMenu />)
    fireEvent.click(await screen.findByRole('button', { name: /Notifications/ }))
    fireEvent.click(await screen.findByRole('link', { name: /ends in 7 days/ }))
    expect(await screen.findByText('opened doc-fixture-1')).toBeInTheDocument()
  })
})
