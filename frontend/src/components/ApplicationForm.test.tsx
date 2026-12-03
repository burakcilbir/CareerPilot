import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { makeApp } from '../test/fixtures'
import { mockApi, renderWithClient } from '../test/utils'
import { ApplicationForm } from './ApplicationForm'

test('create posts the form with empty optionals as null', async () => {
  const created = makeApp({ id: 9, status: 'draft' })
  const calls = mockApi(() => ({ status: 201, body: created }))
  const onSaved = vi.fn()
  renderWithClient(<ApplicationForm onSaved={onSaved} onCancel={() => {}} />)

  await userEvent.type(screen.getByLabelText('Company'), 'Acme')
  await userEvent.type(screen.getByLabelText('Position'), 'Backend Jr')
  await userEvent.type(screen.getByLabelText('Notes'), '   ')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(created))
  expect(calls[0]).toEqual({
    method: 'POST',
    url: '/api/applications',
    body: { company: 'Acme', position: 'Backend Jr', status: 'draft', applied_at: null, notes: null },
  })
})

test('edit pre-fills and patches', async () => {
  const app = makeApp({ id: 4, status: 'applied', applied_at: '2026-12-01', notes: 'ref: Ali' })
  const calls = mockApi(() => ({ status: 200, body: { ...app, status: 'interview' } }))
  const onSaved = vi.fn()
  renderWithClient(<ApplicationForm initial={app} onSaved={onSaved} onCancel={() => {}} />)

  expect(screen.getByLabelText('Company')).toHaveValue('Acme')
  expect(screen.getByLabelText('Applied on')).toHaveValue('2026-12-01')
  await userEvent.selectOptions(screen.getByLabelText('Status'), 'interview')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await vi.waitFor(() => expect(onSaved).toHaveBeenCalled())
  expect(calls[0]).toMatchObject({
    method: 'PATCH',
    url: '/api/applications/4',
    body: { status: 'interview', applied_at: '2026-12-01', notes: 'ref: Ali' },
  })
})

test('server validation error is shown and nothing is saved', async () => {
  mockApi(() => ({
    status: 422,
    body: { detail: [{ loc: ['body', 'company'], msg: 'String should have at least 1 character' }] },
  }))
  const onSaved = vi.fn()
  renderWithClient(<ApplicationForm onSaved={onSaved} onCancel={() => {}} />)
  await userEvent.type(screen.getByLabelText('Company'), ' ')
  await userEvent.type(screen.getByLabelText('Position'), 'X')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'company: String should have at least 1 character',
  )
  expect(onSaved).not.toHaveBeenCalled()
})

test('save is disabled while the request is pending', async () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  renderWithClient(<ApplicationForm onSaved={() => {}} onCancel={() => {}} />)
  await userEvent.type(screen.getByLabelText('Company'), 'Acme')
  await userEvent.type(screen.getByLabelText('Position'), 'X')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
})

test('cancel calls onCancel', async () => {
  const onCancel = vi.fn()
  renderWithClient(<ApplicationForm onSaved={() => {}} onCancel={onCancel} />)
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onCancel).toHaveBeenCalled()
})
