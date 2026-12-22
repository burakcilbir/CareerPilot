import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from './client'
import type { ApplicationInput, ApplicationStatus, EventInput, ProfileInput } from './types'

// Query keys: ['applications', status|'all'], ['events', appId], ['profiles'].
// Mutations invalidate the matching prefix so every open list refetches.

export const useApplications = (status?: ApplicationStatus) =>
  useQuery({
    queryKey: ['applications', status ?? 'all'],
    queryFn: () => api.listApplications(status),
  })

function useInvalidate(key: unknown[]) {
  const client = useQueryClient()
  return () => client.invalidateQueries({ queryKey: key })
}

export function useCreateApplication() {
  const onSuccess = useInvalidate(['applications'])
  return useMutation({ mutationFn: api.createApplication, onSuccess })
}

export function useUpdateApplication() {
  const onSuccess = useInvalidate(['applications'])
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<ApplicationInput> }) =>
      api.updateApplication(id, patch),
    onSuccess,
  })
}

export function useDeleteApplication() {
  const onSuccess = useInvalidate(['applications'])
  return useMutation({ mutationFn: api.deleteApplication, onSuccess })
}

export const useEvents = (appId: number) =>
  useQuery({ queryKey: ['events', appId], queryFn: () => api.listEvents(appId) })

export function useCreateEvent(appId: number) {
  const onSuccess = useInvalidate(['events', appId])
  return useMutation({ mutationFn: (input: EventInput) => api.createEvent(appId, input), onSuccess })
}

export function useDeleteEvent(appId: number) {
  const onSuccess = useInvalidate(['events', appId])
  return useMutation({ mutationFn: (eventId: number) => api.deleteEvent(appId, eventId), onSuccess })
}

export const useProfiles = () => useQuery({ queryKey: ['profiles'], queryFn: api.listProfiles })

export function useUpdateProfile() {
  const onSuccess = useInvalidate(['profiles'])
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<ProfileInput> }) =>
      api.updateProfile(id, patch),
    onSuccess,
  })
}
