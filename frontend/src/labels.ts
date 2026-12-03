import type { ApplicationStatus, EventType } from './api/types'

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  draft: 'Draft',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

export const EVENT_LABELS: Record<EventType, string> = {
  interview: 'Interview',
  email: 'Email',
  follow_up: 'Follow-up',
}
