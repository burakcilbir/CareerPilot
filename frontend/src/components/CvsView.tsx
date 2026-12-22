import { useState, type FormEvent } from 'react'
import { cvFileUrl } from '../api/client'
import { useCv, useCvs, useDeleteCv, useUpdateCv, useUploadCv } from '../api/queries'
import type { Cv } from '../api/types'

function UploadForm({ onUploaded }: { onUploaded: (cv: Cv) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [inputKey, setInputKey] = useState(0) // bumping it remounts (clears) the file input
  const upload = useUploadCv()

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!file) return
    upload.mutate(
      { file, title: title.trim() || undefined },
      {
        onSuccess: (cv) => {
          // Clear the chosen file too, so a second click cannot upload a duplicate.
          setInputKey((k) => k + 1)
          setFile(null)
          setTitle('')
          onUploaded(cv)
        },
      },
    )
  }

  return (
    <form className="toolbar" onSubmit={handleSubmit}>
      <label>
        PDF file
        <input
          key={inputKey}
          type="file"
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <label>
        Title (optional)
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      </label>
      {/* Disabled until a file is chosen (instead of `required`, which jsdom mis-validates). */}
      <button type="submit" disabled={!file || upload.isPending}>
        Upload
      </button>
      {upload.error && <p role="alert">{upload.error.message}</p>}
    </form>
  )
}

function CvEditor({ cv, onDeleted }: { cv: Cv; onDeleted: () => void }) {
  const [title, setTitle] = useState(cv.title)
  const [text, setText] = useState(cv.raw_text)
  const update = useUpdateCv()
  const remove = useDeleteCv()

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    update.mutate({ id: cv.id, patch: { title, raw_text: text } })
  }

  function handleDelete() {
    if (window.confirm(`Delete "${cv.title}"? The PDF and its text are removed.`)) {
      remove.mutate(cv.id, { onSuccess: onDeleted })
    }
  }

  return (
    <form className="app-form" onSubmit={handleSubmit}>
      <label>
        Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
      </label>
      {!cv.text_extracted && <p role="status">No text found — paste your CV text here.</p>}
      <label>
        CV text
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={20} />
      </label>
      {(update.error ?? remove.error) && (
        <p role="alert">{(update.error ?? remove.error)?.message}</p>
      )}
      <div className="actions">
        <button type="submit" disabled={update.isPending}>
          Save
        </button>
        {!cv.is_master && (
          <button type="button" onClick={() => update.mutate({ id: cv.id, patch: { is_master: true } })}>
            Make master
          </button>
        )}
        <a href={cvFileUrl(cv.id)}>Download PDF</a>
        <button type="button" className="danger" onClick={handleDelete}>
          Delete CV
        </button>
      </div>
    </form>
  )
}

function CvDetail({ id, onDeleted }: { id: number; onDeleted: () => void }) {
  const { data, error } = useCv(id)
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p>Loading…</p>
  // key: a refetch after save keeps the form; switching CVs resets it.
  return <CvEditor key={data.id} cv={data} onDeleted={onDeleted} />
}

export function CvsView() {
  const [selected, setSelected] = useState<number | null>(null)
  const { data, error } = useCvs()

  return (
    <div className={selected !== null ? 'tracker with-panel' : 'tracker'}>
      <section className="table-section">
        <UploadForm onUploaded={(cv) => setSelected(cv.id)} />
        {error && <p role="alert">{error.message}</p>}
        {data?.length === 0 && <p>No CVs yet</p>}
        <ul className="cv-list" aria-label="CVs">
          {data?.map((cv) => (
            <li key={cv.id}>
              <button
                type="button"
                aria-pressed={cv.id === selected}
                onClick={() => setSelected(cv.id)}
              >
                {cv.title}
              </button>
              {cv.is_master && <span className="status status-offer">Master</span>}
              {!cv.text_extracted && <span className="status status-rejected">No text</span>}
            </li>
          ))}
        </ul>
      </section>
      {selected !== null && (
        <aside className="panel">
          <CvDetail id={selected} onDeleted={() => setSelected(null)} />
        </aside>
      )}
    </div>
  )
}
