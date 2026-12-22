import { useState } from 'react'
import './App.css'
import { useApplications } from './api/queries'
import { ApplicationForm } from './components/ApplicationForm'
import { ApplicationPanel } from './components/ApplicationPanel'
import { ApplicationTable } from './components/ApplicationTable'
import { CvsView } from './components/CvsView'
import { ProfilesView } from './components/ProfilesView'

type Selection = number | 'new' | null

const TABS = ['Applications', 'Profiles', 'CVs'] as const
type Tab = (typeof TABS)[number]

function TrackerView() {
  const [selected, setSelected] = useState<Selection>(null)
  const { data: all } = useApplications()
  // Look the selection up in the unfiltered list; if it's gone (deleted), show no panel.
  const current = typeof selected === 'number' ? all?.find((a) => a.id === selected) : undefined
  const panelOpen = selected === 'new' || current !== undefined

  return (
    <div className={panelOpen ? 'tracker with-panel' : 'tracker'}>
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
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('Applications')

  return (
    <main className="layout">
      <h1>CareerPilot AI</h1>
      <nav className="tabs" role="tablist">
        {TABS.map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      {tab === 'Applications' && <TrackerView />}
      {tab === 'Profiles' && <ProfilesView />}
      {tab === 'CVs' && <CvsView />}
    </main>
  )
}
