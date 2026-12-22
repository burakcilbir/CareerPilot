import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { Cv } from '../api/types'
import { makeCv } from '../test/fixtures'
import { type ApiCall, mockApi, renderWithClient } from '../test/utils'
import { CvsView } from './CvsView'

// In-memory backend for /cvs.
function fakeBackend(initial: Cv[]) {
  let cvs = [...initial]
  return mockApi((call: ApiCall) => {
    const id = Number(call.url.match(/\/cvs\/(\d+)/)?.[1])
    if (call.method === 'GET' && call.url === '/api/cvs') {
      // Like the real list endpoint: no raw_text.
      return { status: 200, body: cvs.map((cv) => ({ ...cv, raw_text: undefined })) }
    }
    if (call.method === 'GET') {
      const cv = cvs.find((c) => c.id === id)
      return cv ? { status: 200, body: cv } : { status: 404, body: { detail: 'CV not found' } }
    }
    if (call.method === 'POST') {
      const created = makeCv({ id: 99, title: 'Uploaded', is_master: cvs.length === 0 })
      cvs = [created, ...cvs]
      return { status: 201, body: created }
    }
    if (call.method === 'PATCH') {
      const patch = call.body as Partial<Cv>
      if (patch.is_master) cvs = cvs.map((c) => ({ ...c, is_master: false }))
      cvs = cvs.map((c) => (c.id === id ? { ...c, ...patch } : c))
      return { status: 200, body: cvs.find((c) => c.id === id) }
    }
    if (call.method === 'DELETE') {
      cvs = cvs.filter((c) => c.id !== id)
      return { status: 204 }
    }
    return { status: 405 }
  })
}

const MAIN = makeCv({ id: 1, title: 'Main CV', is_master: true })
const ENGLISH = makeCv({ id: 2, title: 'English CV', is_master: false })

test('lists CVs and marks the master', async () => {
  fakeBackend([MAIN, ENGLISH])
  renderWithClient(<CvsView />)
  const list = await screen.findByRole('list', { name: 'CVs' })
  expect(await within(list).findByText('Main CV')).toBeInTheDocument()
  expect(within(list).getByText('English CV')).toBeInTheDocument()
  expect(within(list).getAllByText('Master')).toHaveLength(1)
})

test('selecting a CV shows its editable text and saves it', async () => {
  const calls = fakeBackend([MAIN])
  renderWithClient(<CvsView />)
  await userEvent.click(await screen.findByRole('button', { name: /Main CV/ }))
  const text = await screen.findByLabelText('CV text')
  expect(text).toHaveValue('Sample Candidate - fictional CV text')
  await userEvent.clear(text)
  await userEvent.type(text, 'Corrected text')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() =>
    expect(calls).toContainEqual({
      method: 'PATCH',
      url: '/api/cvs/1',
      body: { title: 'Main CV', raw_text: 'Corrected text' },
    }),
  )
})

test('warns when no text could be extracted', async () => {
  fakeBackend([makeCv({ id: 3, title: 'Scanned', raw_text: '', text_extracted: false })])
  renderWithClient(<CvsView />)
  await userEvent.click(await screen.findByRole('button', { name: /Scanned/ }))
  expect(await screen.findByText('No text found — paste your CV text here.')).toBeInTheDocument()
})

test('make master sends is_master true', async () => {
  const calls = fakeBackend([MAIN, ENGLISH])
  renderWithClient(<CvsView />)
  await userEvent.click(await screen.findByRole('button', { name: /English CV/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Make master' }))
  await vi.waitFor(() =>
    expect(calls).toContainEqual({ method: 'PATCH', url: '/api/cvs/2', body: { is_master: true } }),
  )
})

test('download links to the original file', async () => {
  fakeBackend([MAIN])
  renderWithClient(<CvsView />)
  await userEvent.click(await screen.findByRole('button', { name: /Main CV/ }))
  expect(await screen.findByRole('link', { name: 'Download PDF' })).toHaveAttribute(
    'href',
    '/api/cvs/1/file',
  )
})

test('delete asks for confirmation, then removes the CV', async () => {
  const calls = fakeBackend([MAIN])
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  renderWithClient(<CvsView />)
  await userEvent.click(await screen.findByRole('button', { name: /Main CV/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete CV' }))
  await vi.waitFor(() =>
    expect(calls).toContainEqual({ method: 'DELETE', url: '/api/cvs/1', body: undefined }),
  )
  expect(await screen.findByText('No CVs yet')).toBeInTheDocument()
  // The deleted CV must not be refetched (that 404s and flashes an error before the panel closes).
  const afterDelete = calls.slice(calls.findIndex((c) => c.method === 'DELETE'))
  expect(afterDelete).not.toContainEqual({ method: 'GET', url: '/api/cvs/1', body: undefined })
  expect(screen.queryByLabelText('CV text')).not.toBeInTheDocument()
})

test('upload sends the chosen PDF and opens it', async () => {
  const calls = fakeBackend([])
  renderWithClient(<CvsView />)
  const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' })
  await userEvent.upload(await screen.findByLabelText('PDF file'), file)
  await userEvent.click(screen.getByRole('button', { name: 'Upload' }))
  expect(await screen.findByLabelText('CV text')).toBeInTheDocument()
  expect(calls.find((c) => c.method === 'POST')?.body).toBeInstanceOf(FormData)
  // The form resets, so a second click cannot upload the same file twice.
  expect(screen.getByRole('button', { name: 'Upload' })).toBeDisabled()
  expect((screen.getByLabelText('PDF file') as HTMLInputElement).files).toHaveLength(0)
})
