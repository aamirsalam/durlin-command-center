import { useState } from 'react'
import type { Feed, AnyRecord } from './types'
import { useStore } from './state/useStore'
import { useCloudSync } from './state/useCloudSync'
import { computeKpis } from './lib/kpis'
import { Header } from './components/Header'
import { KpiBar } from './components/KpiBar'
import { FeedTabs } from './components/FeedTabs'
import { useNow } from './components/CountdownBadge'
import { Toast } from './components/ui/Toast'
import { TendersTab } from './components/tenders/TendersTab'
import { LeadsTab } from './components/leads/LeadsTab'
import { EventsTab } from './components/events/EventsTab'
import { RecordForm, type FormMode } from './components/RecordForm'
import { ImportDialog } from './components/ImportDialog'
import { downloadText, exportJson, exportFilename } from './lib/download'
import type { Preset, TabFilter } from './components/nav'

export default function App() {
  const { store, dispatch, warning, saveError, resetToSample, clearAll, removeSample } = useStore()
  const sync = useCloudSync(store, dispatch)
  const now = useNow()
  const [tab, setTab] = useState<Feed>('tenders')
  const [preset, setPreset] = useState<Preset | undefined>()
  const [search, setSearch] = useState('')
  const [warningOpen, setWarningOpen] = useState(!!warning)
  const [form, setForm] = useState<FormMode | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const go = ({ tab, preset }: TabFilter) => {
    setTab(tab)
    setPreset(preset)
    setSearch('')
  }
  const quickAdd = () => setForm({ kind: 'add', feed: tab })
  const openImport = () => setImportOpen(true)
  const edit = (feed: Feed) => (record: AnyRecord) => setForm({ kind: 'edit', feed, record })
  const shared = { search, now, dispatch, onQuickAdd: quickAdd, onImport: openImport, onClearPreset: () => setPreset(undefined) }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
      <Header onImport={openImport} onExport={() => downloadText(exportFilename(new Date()), exportJson(store), 'application/json')} onQuickAdd={quickAdd} onReset={resetToSample} onClear={clearAll} onRemoveSample={removeSample} sync={sync} />
      <KpiBar kpis={computeKpis(store, now)} onSelect={go} />
      <section aria-label="Feeds">
        <FeedTabs
          active={tab}
          counts={{ tenders: store.tenders.length, leads: store.leads.length, events: store.events.length }}
          onChange={(f) => go({ tab: f })}
          search={search}
          onSearch={setSearch}
        />
        {tab === 'tenders' && <TendersTab tenders={store.tenders} preset={preset} onEdit={edit('tenders')} {...shared} />}
        {tab === 'leads' && <LeadsTab leads={store.leads} preset={preset} onEdit={edit('leads')} {...shared} />}
        {tab === 'events' && <EventsTab events={store.events} onEdit={edit('events')} {...shared} />}
      </section>
      {importOpen && <ImportDialog open onClose={() => setImportOpen(false)} store={store} dispatch={dispatch} />}
      {form && <RecordForm open mode={form} onClose={() => setForm(null)} dispatch={dispatch} />}
      <div className="fixed bottom-4 right-4 z-40 space-y-2">
        {warningOpen && warning && <Toast message={warning} onDismiss={() => setWarningOpen(false)} />}
        {saveError && <Toast tone="danger" message="Couldn't save to browser storage (it may be full or blocked). Your changes are only in this tab. Export now to keep them." />}
      </div>
    </div>
  )
}
