import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import type { Feed, AnyRecord } from './types'
import { useStore } from './state/useStore'
import { useCloudSync } from './state/useCloudSync'
import { useView } from './state/useView'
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
import { RecordDetails } from './components/RecordDetails'
import { downloadText, exportJson, exportFilename } from './lib/download'
import { PANEL_ID, tabId, type TabFilter } from './components/nav'
import { findDuplicates, pairKey } from './lib/import/merge'
import { DuplicatesDialog } from './components/DuplicatesDialog'

// Pairs you said are different, so the check stops offering them on this device.
const NOT_SAME_KEY = 'durlin-cc:not-duplicates'
const readNotSame = (): string[] => {
  try { return JSON.parse(localStorage.getItem(NOT_SAME_KEY) ?? '[]') } catch { return [] }
}

// The CSV reader is only needed when importing.
const ImportDialog = lazy(() => import('./components/ImportDialog').then((m) => ({ default: m.ImportDialog })))

export default function App() {
  const { store, dispatch, warning, saveError, clearAll } = useStore()
  const sync = useCloudSync(store, dispatch)
  const now = useNow()
  const { view, update, go } = useView()
  const { tab, preset } = view
  const [search, setSearch] = useState('')
  const [warningOpen, setWarningOpen] = useState(!!warning)
  const [form, setForm] = useState<FormMode | null>(null)
  const [viewing, setViewing] = useState<{ feed: Feed; id: string } | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [unreadHidden, setUnreadHidden] = useState(0)
  const feedsRef = useRef<HTMLElement>(null)
  const [notSame, setNotSame] = useState(readNotSame)
  const [dupesOpen, setDupesOpen] = useState(false)
  const [dupesHidden, setDupesHidden] = useState(0)
  const pairs = useMemo(
    () => findDuplicates(store).filter((p) => !notSame.includes(pairKey(p)) && !notSame.includes(`${p.drop.id}|${p.keep.id}`)),
    [store, notSame],
  )
  const setAside = (key: string) => {
    const next = [...notSame, key]
    setNotSame(next)
    try { localStorage.setItem(NOT_SAME_KEY, JSON.stringify(next)) } catch { /* kept for this visit only */ }
  }

  const open = (f: TabFilter) => {
    go(f)
    setSearch('')
  }
  const openKpi = (f: TabFilter) => {
    open(f)
    // On a phone the list starts below the cards, so bring it into view.
    if (window.innerWidth < 640) feedsRef.current?.scrollIntoView({ block: 'start' })
  }
  const quickAdd = () => setForm({ kind: 'add', feed: tab })
  const openImport = () => setImportOpen(true)
  const look = (feed: Feed) => (record: AnyRecord) => setViewing({ feed, id: record.id })
  const edit = (feed: Feed, record: AnyRecord) => setForm({ kind: 'edit', feed, record })
  // Read from the store, so the details follow a sync and close if the record goes.
  const viewed = viewing && (store[viewing.feed] as AnyRecord[]).find((r) => r.id === viewing.id)
  const shared = { search, now, dispatch, onQuickAdd: quickAdd, onImport: openImport, onClearPreset: () => update({ preset: undefined }) }
  const unread = sync.unread.length

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 max-sm:space-y-3 max-sm:py-3 sm:px-6">
      <Header onImport={openImport} onExport={() => downloadText(exportFilename(new Date()), exportJson(store), 'application/json')} onQuickAdd={quickAdd} onClear={clearAll} onDuplicates={() => setDupesOpen(true)} sync={sync} />
      <KpiBar kpis={computeKpis(store, now)} onSelect={openKpi} />
      <section ref={feedsRef} aria-label="Feeds">
        <FeedTabs
          active={tab}
          counts={{ tenders: store.tenders.length, leads: store.leads.length, events: store.events.length }}
          onChange={(f) => open({ tab: f })}
          search={search}
          onSearch={setSearch}
        />
        <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(tab)}>
          {tab === 'tenders' && <TendersTab tenders={store.tenders} filters={view.tenders} onFilters={(tenders) => update({ tenders })} preset={preset} onOpen={look('tenders')} {...shared} />}
          {tab === 'leads' && <LeadsTab leads={store.leads} filters={view.leads} onFilters={(leads) => update({ leads })} preset={preset} onOpen={look('leads')} {...shared} />}
          {tab === 'events' && <EventsTab events={store.events} onOpen={look('events')} onEdit={(e) => edit('events', e)} {...shared} />}
        </div>
      </section>
      {importOpen && (
        <Suspense fallback={null}>
          <ImportDialog open onClose={() => setImportOpen(false)} store={store} dispatch={dispatch} />
        </Suspense>
      )}
      {viewing && viewed && !form && (
        <RecordDetails feed={viewing.feed} record={viewed} onClose={() => setViewing(null)} onEdit={() => { setViewing(null); edit(viewing.feed, viewed) }} />
      )}
      {dupesOpen && <DuplicatesDialog open onClose={() => setDupesOpen(false)} pairs={pairs} dispatch={dispatch} onNotSame={setAside} />}
      {form && <RecordForm open mode={form} onClose={() => setForm(null)} dispatch={dispatch} />}
      <div className="fixed bottom-4 right-4 z-40 space-y-2 max-sm:left-4">
        {warningOpen && warning && <Toast message={warning} onDismiss={() => setWarningOpen(false)} />}
        {unread > unreadHidden && (
          <Toast
            message={`${unread} ${unread === 1 ? 'item' : 'items'} from the daily search couldn't be read, so ${unread === 1 ? "it isn't" : "they aren't"} on the dashboard.`}
            action={{ label: 'Discard', onClick: () => void sync.discardUnread() }}
            onDismiss={() => setUnreadHidden(unread)}
          >
            <ul className="mt-1 max-h-32 list-disc space-y-0.5 overflow-y-auto pl-4 text-xs">
              {sync.unread.map((u) => <li key={u.id} className="wrap-anywhere">{u.label}: {u.reason}</li>)}
            </ul>
          </Toast>
        )}
        {!dupesOpen && pairs.length > dupesHidden && (
          <Toast
            message={`${pairs.length} possible ${pairs.length === 1 ? 'duplicate' : 'duplicates'} on the dashboard.`}
            action={{ label: 'Review', onClick: () => setDupesOpen(true) }}
            onDismiss={() => setDupesHidden(pairs.length)}
          />
        )}
        {sync.inboxError && <Toast message="Couldn't check the daily search for new items. It tries again when you come back to this tab." />}
        {sync.status === 'error' && sync.error && <Toast tone="danger" message={`Sync problem: ${sync.error}`} action={{ label: 'Try again', onClick: sync.retry }} />}
        {saveError && <Toast tone="danger" message="Couldn't save to browser storage (it may be full or blocked). Your changes are only in this tab. Export now to keep them." />}
      </div>
    </div>
  )
}
