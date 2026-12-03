import { useState, type FormEvent } from 'react'
import { useCreateEvent, useDeleteEvent, useEvents } from '../api/queries'
import { EVENT_TYPES, type EventType } from '../api/types'
import { EVENT_LABELS } from '../labels'

export function EventList({ applicationId }: { applicationId: number }) {
  const { data, isPending, error } = useEvents(applicationId)
  const create = useCreateEvent(applicationId)
  const remove = useDeleteEvent(applicationId)
  const [type, setType] = useState<EventType>('interview')
  const [when, setWhen] = useState('')
  const [notes, setNotes] = useState('')

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    create.mutate(
      {
        type,
        // datetime-local gives local time without an offset; the API requires one,
        // so convert to an ISO string in UTC ("...Z").
        scheduled_at: when ? new Date(when).toISOString() : null,
        notes: notes.trim() || null,
      },
      {
        onSuccess: () => {
          setWhen('')
          setNotes('')
        },
      },
    )
  }

  function handleDelete(eventId: number) {
    if (window.confirm('Delete this event?')) remove.mutate(eventId)
  }

  return (
    <section className="events">
      <h3>Events</h3>
      {isPending && <p>Loading…</p>}
      {error && <p role="alert">{error.message}</p>}
      {data && data.length === 0 && <p>No events yet</p>}
      {data && data.length > 0 && (
        <ul>
          {data.map((ev) => (
            <li key={ev.id}>
              <strong>{EVENT_LABELS[ev.type]}</strong>{' '}
              <span>{ev.scheduled_at ? new Date(ev.scheduled_at).toLocaleString() : 'No date'}</span>
              {ev.notes && <p>{ev.notes}</p>}
              <button type="button" onClick={() => handleDelete(ev.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {remove.error && <p role="alert">{remove.error.message}</p>}

      <form className="event-form" onSubmit={handleAdd}>
        <label>
          Type
          <select value={type} onChange={(e) => setType(e.target.value as EventType)}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          When
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
        <label>
          Notes
          <input value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {create.error && <p role="alert">{create.error.message}</p>}
        <button type="submit" disabled={create.isPending}>
          Add event
        </button>
      </form>
    </section>
  )
}
