import { useState, type FormEvent } from 'react'
import { useCreateApplication, useUpdateApplication } from '../api/queries'
import {
  APPLICATION_STATUSES,
  type Application,
  type ApplicationInput,
  type ApplicationStatus,
} from '../api/types'
import { STATUS_LABELS } from '../labels'

type Props = {
  initial?: Application // present = edit, absent = create
  onSaved: (app: Application) => void
  onCancel: () => void
}

export function ApplicationForm({ initial, onSaved, onCancel }: Props) {
  const [company, setCompany] = useState(initial?.company ?? '')
  const [position, setPosition] = useState(initial?.position ?? '')
  const [status, setStatus] = useState<ApplicationStatus>(initial?.status ?? 'draft')
  const [appliedAt, setAppliedAt] = useState(initial?.applied_at ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const create = useCreateApplication()
  const update = useUpdateApplication()
  const mutation = initial ? update : create

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    // Blank optional fields must go as null: the API rejects "" for a date.
    const input: ApplicationInput = {
      company,
      position,
      status,
      applied_at: appliedAt || null,
      notes: notes.trim() || null,
    }
    if (initial) update.mutate({ id: initial.id, patch: input }, { onSuccess: (app) => onSaved(app) })
    else create.mutate(input, { onSuccess: (app) => onSaved(app) })
  }

  return (
    <form className="app-form" onSubmit={handleSubmit}>
      <label>
        Company
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          required
          maxLength={200}
        />
      </label>
      <label>
        Position
        <input
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          required
          maxLength={200}
        />
      </label>
      <label>
        Status
        <select value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus)}>
          {APPLICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Applied on
        <input type="date" value={appliedAt} onChange={(e) => setAppliedAt(e.target.value)} />
      </label>
      <label>
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} />
      </label>
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
      <div className="actions">
        <button type="submit" disabled={mutation.isPending}>
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
