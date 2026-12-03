import { useState } from 'react'
import { useApplications } from '../api/queries'
import { APPLICATION_STATUSES, type ApplicationStatus } from '../api/types'
import { STATUS_LABELS } from '../labels'

type Props = {
  selectedId: number | null
  onSelect: (id: number) => void
  onNew: () => void
}

export function ApplicationTable({ selectedId, onSelect, onNew }: Props) {
  const [status, setStatus] = useState<ApplicationStatus | ''>('')
  const [search, setSearch] = useState('')
  const { data, isPending, error } = useApplications(status || undefined)

  // shortcut: search is client-side over the loaded list; move to the API if lists get large.
  const needle = search.trim().toLowerCase()
  const rows = (data ?? []).filter(
    (a) => a.company.toLowerCase().includes(needle) || a.position.toLowerCase().includes(needle),
  )

  return (
    <section className="table-section">
      <div className="toolbar">
        <label>
          Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ApplicationStatus | '')}
          >
            <option value="">All</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={onNew}>
          + New
        </button>
      </div>

      {isPending && <p>Loading…</p>}
      {error && <p role="alert">{error.message}</p>}
      {data && data.length === 0 && <p>No applications yet</p>}
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Position</th>
              <th>Status</th>
              <th>Applied</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr
                key={a.id}
                aria-selected={a.id === selectedId}
                tabIndex={0}
                onClick={() => onSelect(a.id)}
                onKeyDown={(e) => e.key === 'Enter' && onSelect(a.id)}
              >
                <td>{a.company}</td>
                <td>{a.position}</td>
                <td>
                  <span className={`status status-${a.status}`}>{STATUS_LABELS[a.status]}</span>
                </td>
                <td>{a.applied_at ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
