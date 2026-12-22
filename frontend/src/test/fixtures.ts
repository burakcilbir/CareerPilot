import type { Application, Profile } from '../api/types'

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

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 1,
    name: 'Software',
    target_titles: [],
    keywords: [],
    must_have_skills: [],
    nice_to_have_skills: [],
    languages: [],
    locations: [],
    seniority: null,
    remote_ok: true,
    updated_at: '2026-12-22T10:00:00Z',
    ...overrides,
  }
}
