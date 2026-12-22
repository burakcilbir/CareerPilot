import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import App from './App'
import type { Application } from './api/types'
import { makeApp, makeProfile } from './test/fixtures'
import { type ApiCall, mockApi, renderWithClient } from './test/utils'

// In-memory backend: list/create/delete applications; events always empty.
function fakeBackend(initial: Application[]) {
  let apps = [...initial]
  return mockApi((call: ApiCall) => {
    if (call.url.includes('/events')) return { status: 200, body: [] }
    if (call.method === 'GET') return { status: 200, body: apps }
    if (call.method === 'POST') {
      const created = makeApp({ ...(call.body as object), id: 99 })
      apps = [created, ...apps]
      return { status: 201, body: created }
    }
    if (call.method === 'DELETE') {
      const id = Number(call.url.split('/').pop())
      apps = apps.filter((a) => a.id !== id)
      return { status: 204 }
    }
    return { status: 405 }
  })
}

test('shows the app title', () => {
  fakeBackend([])
  renderWithClient(<App />)
  expect(screen.getByRole('heading', { name: 'CareerPilot AI' })).toBeInTheDocument()
})

test('clicking a row opens its panel', async () => {
  fakeBackend([makeApp({ id: 1, notes: 'Referral from Ayşe' })])
  renderWithClient(<App />)
  await userEvent.click(await screen.findByText('Acme'))
  expect(screen.getByRole('heading', { name: 'Acme · Backend Jr' })).toBeInTheDocument()
  expect(screen.getByText('Referral from Ayşe')).toBeInTheDocument()
})

test('+ New creates an application and opens it', async () => {
  fakeBackend([])
  renderWithClient(<App />)
  await userEvent.click(await screen.findByRole('button', { name: '+ New' }))
  await userEvent.type(screen.getByLabelText('Company'), 'Getir')
  await userEvent.type(screen.getByLabelText('Position'), 'Data Analyst')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(
    await screen.findByRole('heading', { name: 'Getir · Data Analyst' }),
  ).toBeInTheDocument()
})

test('deleting the open application closes the panel and removes the row', async () => {
  const calls = fakeBackend([makeApp({ id: 1 })])
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderWithClient(<App />)
  await userEvent.click(await screen.findByText('Acme'))
  const panel = screen.getByRole('complementary')
  await userEvent.click(within(panel).getByRole('button', { name: 'Delete application' }))

  await vi.waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument())
  expect(calls).toContainEqual({ method: 'DELETE', url: '/api/applications/1', body: undefined })
  expect(await screen.findByText('No applications yet')).toBeInTheDocument()
})

test('tabs switch between views', async () => {
  mockApi((call: ApiCall) => {
    if (call.url === '/api/profiles') return { status: 200, body: [makeProfile()] }
    return { status: 200, body: [] }
  })
  renderWithClient(<App />)
  expect(screen.getByRole('tab', { name: 'Applications' })).toHaveAttribute('aria-selected', 'true')
  await userEvent.click(screen.getByRole('tab', { name: 'Profiles' }))
  expect(await screen.findByRole('heading', { name: 'Software' })).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'Profiles' })).toHaveAttribute('aria-selected', 'true')
})
