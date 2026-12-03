import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { makeApp } from '../test/fixtures'
import { mockApi, renderWithClient } from '../test/utils'
import { ApplicationTable } from './ApplicationTable'

const apps = [
  makeApp({ id: 1, company: 'Acme', position: 'Backend Jr', status: 'interview' }),
  makeApp({ id: 2, company: 'Trendyol', position: 'QA Intern', status: 'applied', applied_at: '2026-12-01' }),
]

function renderTable(props: Partial<Parameters<typeof ApplicationTable>[0]> = {}) {
  return renderWithClient(
    <ApplicationTable selectedId={null} onSelect={() => {}} onNew={() => {}} {...props} />,
  )
}

test('renders one row per application', async () => {
  mockApi(() => ({ status: 200, body: apps }))
  renderTable()
  const acmeRow = (await screen.findByText('Acme')).closest('tr')!
  expect(within(acmeRow).getByText('Backend Jr')).toBeInTheDocument()
  expect(within(acmeRow).getByText('Interview')).toBeInTheDocument()
  expect(within(acmeRow).getByText('—')).toBeInTheDocument()
  expect(screen.getByText('2026-12-01')).toBeInTheDocument()
})

test('status filter asks the server for that status', async () => {
  const calls = mockApi(() => ({ status: 200, body: apps }))
  renderTable()
  await screen.findByText('Acme')
  await userEvent.selectOptions(screen.getByLabelText('Status'), 'interview')
  await vi.waitFor(() =>
    expect(calls.map((c) => c.url)).toContain('/api/applications?status=interview'),
  )
})

test('search filters by company or position, case-insensitive', async () => {
  mockApi(() => ({ status: 200, body: apps }))
  renderTable()
  await screen.findByText('Acme')
  await userEvent.type(screen.getByLabelText('Search'), 'qa intern')
  expect(screen.queryByText('Acme')).not.toBeInTheDocument()
  expect(screen.getByText('Trendyol')).toBeInTheDocument()
})

test('empty list shows a hint', async () => {
  mockApi(() => ({ status: 200, body: [] }))
  renderTable()
  expect(await screen.findByText('No applications yet')).toBeInTheDocument()
})

test('unreachable backend shows an error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  renderTable()
  expect(await screen.findByText('Cannot reach the server')).toBeInTheDocument()
})

test('row click selects, + New calls onNew', async () => {
  mockApi(() => ({ status: 200, body: apps }))
  const onSelect = vi.fn()
  const onNew = vi.fn()
  renderTable({ onSelect, onNew, selectedId: 2 })
  await userEvent.click(await screen.findByText('Acme'))
  expect(onSelect).toHaveBeenCalledWith(1)
  await userEvent.click(screen.getByRole('button', { name: '+ New' }))
  expect(onNew).toHaveBeenCalled()
  expect(screen.getByText('Trendyol').closest('tr')).toHaveAttribute('aria-selected', 'true')
})
