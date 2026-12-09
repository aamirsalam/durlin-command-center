import { useState } from 'react'
import type { Feed } from './types'
import { useStore } from './state/useStore'
import { computeKpis } from './lib/kpis'
import { Header } from './components/Header'
import { KpiBar } from './components/KpiBar'
import { FeedTabs } from './components/FeedTabs'
import { useNow } from './components/CountdownBadge'
import { Toast } from './components/ui/Toast'
import { TendersTab } from './components/tenders/TendersTab'
import { LeadsTab } from './components/leads/LeadsTab'
import { EventsTab } from './components/events/EventsTab'
import type { Preset, TabFilter } from './components/nav'

export default function App() {
  const { store, dispatch, warning, saveError, resetToSample, clearAll } = useStore()
  const now = useNow()
  const [tab, setTab] = useState<Feed>('tenders')
  const [preset, setPreset] = useState<Preset | undefined>()
  const [search, setSearch] = useState('')
  const [warningOpen, setWarningOpen] = useState(!!warning)

  const go = ({ tab, preset }: TabFilter) => {
    setTab(tab)
    setPreset(preset)
    setSearch('')
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
      <Header onImport={() => {}} onExport={() => {}} onQuickAdd={() => {}} onReset={resetToSample} onClear={clearAll} />
      <KpiBar kpis={computeKpis(store, now)} onSelect={go} />
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 px-4 pb-4">
        <FeedTabs
          active={tab}
          counts={{ tenders: store.tenders.length, leads: store.leads.length, events: store.events.length }}
          onChange={(f) => go({ tab: f })}
          search={search}
          onSearch={setSearch}
        />
        {tab === 'tenders' && (
          <TendersTab tenders={store.tenders} search={search} preset={preset} now={now} onEdit={() => {}} onClearPreset={() => setPreset(undefined)} dispatch={dispatch} onQuickAdd={() => {}} onImport={() => {}} />
        )}
        {tab === 'leads' && (
          <LeadsTab leads={store.leads} search={search} preset={preset} now={now} onEdit={() => {}} onClearPreset={() => setPreset(undefined)} dispatch={dispatch} onQuickAdd={() => {}} onImport={() => {}} />
        )}
        {tab === 'events' && (
          <EventsTab events={store.events} search={search} now={now} onEdit={() => {}} dispatch={dispatch} onQuickAdd={() => {}} onImport={() => {}} />
        )}
      </section>
      <div className="fixed bottom-4 right-4 z-40 space-y-2">
        {warningOpen && warning && <Toast message={warning} onDismiss={() => setWarningOpen(false)} />}
        {saveError && <Toast tone="red" message="Couldn't save to browser storage (it may be full or blocked). Your changes are only in this tab. Export now to keep them." />}
      </div>
    </div>
  )
}
