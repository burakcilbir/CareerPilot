import { useId, useState, type FormEvent } from 'react'
import { useProfiles, useUpdateProfile } from '../api/queries'
import type { Profile, ProfileInput } from '../api/types'

type ListField = Exclude<keyof ProfileInput, 'seniority' | 'remote_ok'>

const LIST_FIELDS: [ListField, string][] = [
  ['target_titles', 'Target titles'],
  ['keywords', 'Keywords'],
  ['must_have_skills', 'Must-have skills'],
  ['nice_to_have_skills', 'Nice-to-have skills'],
  ['languages', 'Languages'],
  ['locations', 'Locations'],
]

// The server also normalizes; trimming here keeps the request readable.
const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

function ProfileForm({ profile }: { profile: Profile }) {
  const headingId = useId()
  const [lists, setLists] = useState(() =>
    Object.fromEntries(LIST_FIELDS.map(([f]) => [f, profile[f].join(', ')])) as Record<
      ListField,
      string
    >,
  )
  const [seniority, setSeniority] = useState(profile.seniority ?? '')
  const [remoteOk, setRemoteOk] = useState(profile.remote_ok)
  const update = useUpdateProfile()

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const patch: Partial<ProfileInput> = { seniority, remote_ok: remoteOk }
    for (const [field] of LIST_FIELDS) patch[field] = splitList(lists[field])
    update.mutate({ id: profile.id, patch })
  }

  return (
    <section className="profile" aria-labelledby={headingId}>
      <h2 id={headingId}>{profile.name}</h2>
      <form className="app-form" onSubmit={handleSubmit}>
        {LIST_FIELDS.map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              value={lists[field]}
              onChange={(e) => setLists({ ...lists, [field]: e.target.value })}
              placeholder="comma, separated"
            />
          </label>
        ))}
        <label>
          Seniority
          <input value={seniority} onChange={(e) => setSeniority(e.target.value)} maxLength={50} />
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={remoteOk} onChange={(e) => setRemoteOk(e.target.checked)} />
          Remote OK
        </label>
        {update.error && <p role="alert">{update.error.message}</p>}
        <div className="actions">
          <button type="submit" disabled={update.isPending}>
            Save
          </button>
          {update.isSuccess && <span>Saved</span>}
        </div>
      </form>
    </section>
  )
}

export function ProfilesView() {
  const { data, error } = useProfiles()
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p>Loading…</p>
  return (
    <div className="profiles">
      {data.map((profile) => (
        <ProfileForm key={profile.id} profile={profile} />
      ))}
    </div>
  )
}
