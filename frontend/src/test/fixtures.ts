import type { Application, Cv, Profile } from '../api/types'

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

export function makeCv(overrides: Partial<Cv> = {}): Cv {
  return {
    id: 1,
    title: 'Main CV',
    filename: 'cv.pdf',
    is_master: true,
    text_extracted: true,
    raw_text: 'Sample Candidate - fictional CV text',
    created_at: '2026-12-22T10:00:00Z',
    updated_at: '2026-12-22T10:00:00Z',
    ...overrides,
  }
}
