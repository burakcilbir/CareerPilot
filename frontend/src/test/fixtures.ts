import type { Application } from '../api/types'

export function makeApp(overrides: Partial<Application> = {}): Application {
  return {
    id: 1,
    company: 'Acme',
    position: 'Backend Jr',
    status: 'interview',
    applied_at: null,
    notes: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  }
}
