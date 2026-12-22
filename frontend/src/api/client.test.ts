import { describe, expect, test, vi } from 'vitest'
import { mockApi } from '../test/utils'
import {
  ApiError,
  createApplication,
  deleteApplication,
  listApplications,
  uploadCv,
} from './client'
import type { ApplicationInput } from './types'

const input: ApplicationInput = {
  company: 'Acme',
  position: 'Backend Jr',
  status: 'draft',
  applied_at: null,
  notes: null,
}

describe('api client', () => {
  test('listApplications sends the status filter as a query param', async () => {
    const calls = mockApi(() => ({ status: 200, body: [] }))
    await listApplications('interview')
    await listApplications()
    expect(calls.map((c) => [c.method, c.url])).toEqual([
      ['GET', '/api/applications?status=interview'],
      ['GET', '/api/applications'],
    ])
  })

  test('createApplication posts JSON', async () => {
    const calls = mockApi(() => ({ status: 201, body: { id: 1, ...input } }))
    const created = await createApplication(input)
    expect(created.id).toBe(1)
    expect(calls[0]).toMatchObject({ method: 'POST', url: '/api/applications', body: input })
    const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
  })

  test('uploadCv sends multipart form data without a JSON content type', async () => {
    const calls = mockApi(() => ({ status: 201, body: { id: 1 } }))
    const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' })
    await uploadCv(file, 'English CV')
    expect(calls[0]).toMatchObject({ method: 'POST', url: '/api/cvs' })
    const body = calls[0].body as FormData
    expect(body).toBeInstanceOf(FormData)
    expect((body.get('file') as File).name).toBe('cv.pdf')
    expect(body.get('title')).toBe('English CV')
    // The browser must set multipart/form-data with its boundary itself.
    const init = vi.mocked(fetch).mock.calls[0][1] as RequestInit
    expect(new Headers(init.headers).get('Content-Type')).toBeNull()
  })

  test('204 resolves to undefined', async () => {
    mockApi(() => ({ status: 204 }))
    await expect(deleteApplication(3)).resolves.toBeUndefined()
  })

  test('string detail becomes the error message', async () => {
    mockApi(() => ({ status: 404, body: { detail: 'Application not found' } }))
    const err = await listApplications().catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(404)
    expect(err.message).toBe('Application not found')
  })

  test('422 detail list becomes readable text', async () => {
    mockApi(() => ({
      status: 422,
      body: { detail: [{ loc: ['body', 'company'], msg: 'String should have at least 1 character' }] },
    }))
    await expect(createApplication(input)).rejects.toThrow(
      'company: String should have at least 1 character',
    )
  })

  test('dev proxy 502 (backend down) says the server is unreachable', async () => {
    mockApi(() => ({ status: 502 }))
    const err = await listApplications().catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
    expect(err.message).toBe('Cannot reach the server')
  })

  test('network failure says the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const err = await listApplications().catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(0)
    expect(err.message).toBe('Cannot reach the server')
  })
})
