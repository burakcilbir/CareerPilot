// Mirrors backend/app/schemas/application.py — keep the two in sync.
export const APPLICATION_STATUSES = [
  'draft',
  'applied',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export const EVENT_TYPES = ['interview', 'email', 'follow_up'] as const
export type EventType = (typeof EVENT_TYPES)[number]

export interface Application {
  id: number
  company: string
  position: string
  status: ApplicationStatus
  applied_at: string | null // "YYYY-MM-DD"
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ApplicationInput {
  company: string
  position: string
  status: ApplicationStatus
  applied_at: string | null
  notes: string | null
}

export interface AppEvent {
  id: number
  application_id: number
  type: EventType
  scheduled_at: string | null // ISO datetime with offset
  notes: string | null
  created_at: string
}

export interface EventInput {
  type: EventType
  scheduled_at: string | null
  notes: string | null
}

// Mirrors backend/app/schemas/career_profile.py.
export interface Profile {
  id: number
  name: string
  target_titles: string[]
  keywords: string[]
  must_have_skills: string[]
  nice_to_have_skills: string[]
  languages: string[]
  locations: string[]
  seniority: string | null
  remote_ok: boolean
  updated_at: string
}

export type ProfileInput = Omit<Profile, 'id' | 'name' | 'updated_at'>

// Mirrors backend/app/schemas/cv_document.py.
export interface CvSummary {
  id: number
  title: string
  filename: string
  is_master: boolean
  text_extracted: boolean // false = too little text came out of the PDF
  created_at: string
  updated_at: string
}

export interface Cv extends CvSummary {
  raw_text: string
}

export type CvPatch = Partial<Pick<Cv, 'title' | 'raw_text' | 'is_master'>>
