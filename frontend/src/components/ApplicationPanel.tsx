import { useState } from 'react'
import { useDeleteApplication } from '../api/queries'
import type { Application } from '../api/types'
import { STATUS_LABELS } from '../labels'
import { ApplicationForm } from './ApplicationForm'
import { EventList } from './EventList'

type Props = {
  application: Application
  onClose: () => void
  onDeleted: () => void
}

export function ApplicationPanel({ application: app, onClose, onDeleted }: Props) {
  const [editing, setEditing] = useState(false)
  const remove = useDeleteApplication()

  function handleDelete() {
    if (window.confirm(`Delete ${app.company} · ${app.position} and all its events?`)) {
      remove.mutate(app.id, { onSuccess: () => onDeleted() })
    }
  }

  return (
    <>
      <div className="panel-header">
        <h2>
          {app.company} · {app.position}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>

      {editing ? (
        <ApplicationForm
          initial={app}
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <dl>
            <dt>Status</dt>
            <dd>
              <span className={`status status-${app.status}`}>{STATUS_LABELS[app.status]}</span>
            </dd>
            <dt>Applied</dt>
            <dd>{app.applied_at ?? '—'}</dd>
            {app.notes && (
              <>
                <dt>Notes</dt>
                <dd className="notes">{app.notes}</dd>
              </>
            )}
          </dl>
          <div className="actions">
            <button type="button" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button type="button" className="danger" onClick={handleDelete} disabled={remove.isPending}>
              Delete application
            </button>
          </div>
          {remove.error && <p role="alert">{remove.error.message}</p>}
        </>
      )}

      <EventList applicationId={app.id} />
    </>
  )
}
