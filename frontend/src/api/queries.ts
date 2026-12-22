import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from './client'
import type {
  ApplicationInput,
  ApplicationStatus,
  CvPatch,
  EventInput,
  ProfileInput,
} from './types'

// Query keys: ['applications', status|'all'], ['events', appId], ['profiles'],
// ['cvs'] (list) and ['cvs', id] (detail).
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

export const useCvs = () => useQuery({ queryKey: ['cvs'], queryFn: api.listCvs })

export const useCv = (id: number) =>
  useQuery({ queryKey: ['cvs', id], queryFn: () => api.getCv(id) })

export function useUploadCv() {
  const onSuccess = useInvalidate(['cvs'])
  return useMutation({
    mutationFn: ({ file, title }: { file: File; title?: string }) => api.uploadCv(file, title),
    onSuccess,
  })
}

export function useUpdateCv() {
  // Invalidating ['cvs'] also refreshes every ['cvs', id]: a master switch changes two CVs.
  const onSuccess = useInvalidate(['cvs'])
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: CvPatch }) => api.updateCv(id, patch),
    onSuccess,
  })
}

export function useDeleteCv() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: api.deleteCv,
    // Only the list: refetching the deleted CV's detail would 404 while its panel is still open.
    onSuccess: () => client.invalidateQueries({ queryKey: ['cvs'], exact: true }),
  })
}
