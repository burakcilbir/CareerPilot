import { useState } from 'react'
import './App.css'
import { useApplications } from './api/queries'
import { ApplicationForm } from './components/ApplicationForm'
import { ApplicationPanel } from './components/ApplicationPanel'
import { ApplicationTable } from './components/ApplicationTable'

type Selection = number | 'new' | null

export default function App() {
  const [selected, setSelected] = useState<Selection>(null)
  const { data: all } = useApplications()
  // Look the selection up in the unfiltered list; if it's gone (deleted), show no panel.
  const current = typeof selected === 'number' ? all?.find((a) => a.id === selected) : undefined
  const panelOpen = selected === 'new' || current !== undefined

  return (
    <main className={panelOpen ? 'layout with-panel' : 'layout'}>
      <h1>CareerPilot AI</h1>
      <ApplicationTable
        selectedId={typeof selected === 'number' ? selected : null}
        onSelect={setSelected}
        onNew={() => setSelected('new')}
      />
      {panelOpen && (
        <aside className="panel">
          {selected === 'new' ? (
            <>
              <h2>New application</h2>
              <ApplicationForm
                onSaved={(app) => setSelected(app.id)}
                onCancel={() => setSelected(null)}
              />
            </>
          ) : (
            current && (
              <ApplicationPanel
                key={current.id}
                application={current}
                onClose={() => setSelected(null)}
                onDeleted={() => setSelected(null)}
              />
            )
          )}
        </aside>
      )}
    </main>
  )
}
