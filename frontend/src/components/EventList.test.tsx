import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { AppEvent } from '../api/types'
import { type ApiCall, mockApi, renderWithClient } from '../test/utils'
import { EventList } from './EventList'

const event: AppEvent = {
  id: 7,
  application_id: 3,
  type: 'email',
  scheduled_at: null,
  notes: 'Recruiter replied',
  created_at: '2026-12-02T09:00:00Z',
}

// GET returns the given events; POST/DELETE succeed.
function backend(events: AppEvent[]) {
  return mockApi((call: ApiCall) => {
    if (call.method === 'GET') return { status: 200, body: events }
    if (call.method === 'POST') return { status: 201, body: { ...event, id: 8 } }
    return { status: 204 }
  })
}

test('lists events with label and notes', async () => {
  backend([event])
  renderWithClient(<EventList applicationId={3} />)
  expect(await screen.findByText('Recruiter replied')).toBeInTheDocument()
  expect(within(screen.getByRole('list')).getByText('Email')).toBeInTheDocument()
  expect(screen.getByText('No date')).toBeInTheDocument()
})

test('empty list shows a hint', async () => {
  backend([])
  renderWithClient(<EventList applicationId={3} />)
  expect(await screen.findByText('No events yet')).toBeInTheDocument()
})

test('add sends an offset-aware time', async () => {
  const calls = backend([])
  renderWithClient(<EventList applicationId={3} />)
  await screen.findByText('No events yet')
  await userEvent.selectOptions(screen.getByLabelText('Type'), 'interview')
  await userEvent.type(screen.getByLabelText('When'), '2026-12-10T14:00')
  await userEvent.click(screen.getByRole('button', { name: 'Add event' }))

  await vi.waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
  const post = calls.find((c) => c.method === 'POST')!
  expect(post.url).toBe('/api/applications/3/events')
  expect(post.body).toEqual({
    type: 'interview',
    scheduled_at: new Date('2026-12-10T14:00').toISOString(),
    notes: null,
  })
  expect((post.body as { scheduled_at: string }).scheduled_at).toMatch(/Z$/)
})

test('add without a time sends null', async () => {
  const calls = backend([])
  renderWithClient(<EventList applicationId={3} />)
  await screen.findByText('No events yet')
  await userEvent.type(screen.getByLabelText('Notes'), 'Send thank-you mail')
  await userEvent.click(screen.getByRole('button', { name: 'Add event' }))
  await vi.waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true))
  expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
    type: 'interview',
    scheduled_at: null,
    notes: 'Send thank-you mail',
  })
})

test('delete asks first and only deletes on confirm', async () => {
  const calls = backend([event])
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  renderWithClient(<EventList applicationId={3} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false)

  confirm.mockReturnValue(true)
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  await vi.waitFor(() =>
    expect(calls).toContainEqual({
      method: 'DELETE',
      url: '/api/applications/3/events/7',
      body: undefined,
    }),
  )
})
