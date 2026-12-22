import type {
  AppEvent,
  Application,
  ApplicationInput,
  ApplicationStatus,
  Cv,
  CvPatch,
  CvSummary,
  EventInput,
  Profile,
  ProfileInput,
} from './types'

export class ApiError extends Error {
  status: number // 0 = the request never reached the server

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type ValidationItem = { loc: (string | number)[]; msg: string }

// FastAPI sends `detail` as a string (our 404s) or a list of field errors (422).
function errorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return (detail as ValidationItem[]).map((d) => `${d.loc.at(-1)}: ${d.msg}`).join('; ')
  }
  return `Request failed (${status})`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      // JSON bodies are strings; for FormData the browser sets multipart + boundary itself.
      headers: typeof init?.body === 'string' ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server')
  }
  // In dev the browser talks to Vite; if FastAPI is down the proxy answers 502.
  if (response.status === 502) throw new ApiError(0, 'Cannot reach the server')
  if (response.status === 204) return undefined as T
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, errorMessage(response.status, body))
  return body as T
}

const json = (method: string, data: unknown): RequestInit => ({
  method,
  body: JSON.stringify(data),
})

export const listApplications = (status?: ApplicationStatus) =>
  request<Application[]>(status ? `/applications?status=${status}` : '/applications')

export const createApplication = (input: ApplicationInput) =>
  request<Application>('/applications', json('POST', input))

export const updateApplication = (id: number, patch: Partial<ApplicationInput>) =>
  request<Application>(`/applications/${id}`, json('PATCH', patch))

export const deleteApplication = (id: number) =>
  request<void>(`/applications/${id}`, { method: 'DELETE' })

export const listEvents = (appId: number) => request<AppEvent[]>(`/applications/${appId}/events`)

export const createEvent = (appId: number, input: EventInput) =>
  request<AppEvent>(`/applications/${appId}/events`, json('POST', input))

export const deleteEvent = (appId: number, eventId: number) =>
  request<void>(`/applications/${appId}/events/${eventId}`, { method: 'DELETE' })

export const listProfiles = () => request<Profile[]>('/profiles')

export const updateProfile = (id: number, patch: Partial<ProfileInput>) =>
  request<Profile>(`/profiles/${id}`, json('PATCH', patch))

export const listCvs = () => request<CvSummary[]>('/cvs')

export const getCv = (id: number) => request<Cv>(`/cvs/${id}`)

export function uploadCv(file: File, title?: string) {
  const form = new FormData()
  form.append('file', file)
  if (title) form.append('title', title)
  return request<Cv>('/cvs', { method: 'POST', body: form })
}

export const updateCv = (id: number, patch: CvPatch) =>
  request<Cv>(`/cvs/${id}`, json('PATCH', patch))

export const deleteCv = (id: number) => request<void>(`/cvs/${id}`, { method: 'DELETE' })

export const cvFileUrl = (id: number) => `/api/cvs/${id}/file`
