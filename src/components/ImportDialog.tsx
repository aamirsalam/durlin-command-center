import { useId, useMemo, useState, type DragEvent } from 'react'
import { UploadCloud, FileJson, FileSpreadsheet, AlertCircle, Download } from 'lucide-react'
import type { Feed, Store } from '../types'
import type { Action } from '../state/store'
import { parseFile, type ParsedBatch } from '../lib/import/parse'
import { normalizeRow } from '../lib/import/normalize'
import { mergeImport, type FeedReport } from '../lib/import/merge'
import { TEMPLATES } from '../lib/import/templates'
import { downloadText } from '../lib/download'
import { humanReason } from './RecordForm'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'
import { cx } from './ui/cx'

const FEEDS: Feed[] = ['tenders', 'leads', 'events']
const FEED_LABEL: Record<Feed, string> = { tenders: 'Tenders', leads: 'Leads', events: 'Events' }
const TEMPLATE_FILES: [string, string, string][] = [
  ['tenders.csv', TEMPLATES.tendersCsv, 'text/csv'],
  ['leads.csv', TEMPLATES.leadsCsv, 'text/csv'],
  ['events.csv', TEMPLATES.eventsCsv, 'text/csv'],
  ['example.json', TEMPLATES.exampleJson, 'application/json'],
]

function FeedSummary({ feed, r }: { feed: Feed; r: FeedReport }) {
  const skipped = r.invalid.length + r.skippedDeleted
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-zinc-200">{FEED_LABEL[feed]}</span>
        <span className={cx('text-xs tabular-nums', skipped ? 'text-amber-200' : 'text-zinc-400')}>
          {`${r.added} new · ${r.updated} updated · ${r.unchanged} unchanged · ${skipped} skipped`}
        </span>
      </div>
      {skipped > 0 && (
        <details className="mt-1.5 text-xs text-zinc-400">
          <summary className="cursor-pointer text-zinc-500 hover:text-zinc-300">Show skipped rows</summary>
          <ul className="mt-1.5 max-h-40 space-y-0.5 overflow-y-auto">
            {r.skippedDeleted > 0 && <li>{r.skippedDeleted} deleted earlier (deleted records stay deleted)</li>}
            {r.invalid.map((x, i) => <li key={i}>Row {x.row}: {humanReason(feed, x.reason)}</li>)}
          </ul>
        </details>
      )}
    </div>
  )
}

export function ImportDialog({ open, onClose, store, dispatch }: { open: boolean; onClose: () => void; store: Store; dispatch: (a: Action) => void }) {
  const [batches, setBatches] = useState<ParsedBatch[]>([])
  const [dragging, setDragging] = useState(false)
  const inputId = useId()

  const addFiles = async (files: FileList | File[]) => {
    const parsed = await Promise.all([...files].map(async (f) => parseFile(f.name, await f.text())))
    setBatches((cur) => [...cur, ...parsed.flat()])
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length) void addFiles(e.dataTransfer.files)
  }

  const usable = batches.filter((b) => !b.error)
  const needsFeed = usable.filter((b) => !b.feed)
  const result = useMemo(() => {
    const usable = batches.filter((b) => !b.error)
    if (!usable.length || usable.some((b) => !b.feed)) return null
    const isJson = (b: ParsedBatch) => /\.json$/i.test(b.file)
    return mergeImport(
      store,
      usable.map((b) => ({ feed: b.feed!, items: b.rows.map((r, i) => normalizeRow(b.feed!, r, isJson(b) ? i + 1 : i + 2)) })),
      new Date(),
    )
  }, [batches, store])

  const changes = result ? FEEDS.reduce((n, f) => n + result.report[f].added + result.report[f].updated, 0) : 0
  const touched = result ? FEEDS.filter((f) => { const r = result.report[f]; return r.added + r.updated + r.unchanged + r.invalid.length + r.skippedDeleted > 0 }) : []

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import research"
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!changes} onClick={() => { dispatch({ type: 'replace', store: result!.store }); onClose() }}>
            {changes ? `Import ${changes} record${changes === 1 ? '' : 's'}` : 'Import'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label
          htmlFor={inputId}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            'flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-7 text-center transition-colors has-focus-visible:outline-2 has-focus-visible:outline-cyan-400',
            dragging ? 'border-cyan-400 bg-cyan-400/5' : 'border-zinc-700 hover:border-zinc-500',
          )}
        >
          <UploadCloud aria-hidden className="size-6 text-cyan-300" />
          <span className="text-sm text-zinc-200">Drop JSON or CSV files here, or <span className="text-cyan-300 underline-offset-2 hover:underline">choose files</span></span>
          <span className="text-xs text-zinc-500">Nothing is saved until you confirm. Your statuses, notes and checklists are never overwritten.</span>
          <input id={inputId} type="file" accept=".json,.csv,application/json,text/csv" multiple className="sr-only" aria-label="Choose files" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = '' }} />
        </label>

        {batches.length > 0 && (
          <ul className="space-y-1.5">
            {batches.map((b, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-xs">
                {/\.json$/i.test(b.file) ? <FileJson aria-hidden className="size-4 text-zinc-500" /> : <FileSpreadsheet aria-hidden className="size-4 text-zinc-500" />}
                <span className="text-zinc-300">{b.file}</span>
                {b.error ? (
                  <span className="flex items-center gap-1 text-red-300"><AlertCircle aria-hidden className="size-3.5" />{b.error}</span>
                ) : b.feed && !needsFeed.includes(b) ? (
                  <span className="text-zinc-500">{FEED_LABEL[b.feed]} · {b.rows.length} row{b.rows.length === 1 ? '' : 's'}</span>
                ) : (
                  <label className="flex items-center gap-1.5 text-amber-200">
                    Which feed is {b.file}?
                    <select
                      aria-label={`Which feed is ${b.file}?`}
                      value={b.feed ?? ''}
                      onChange={(e) => setBatches((cur) => cur.map((x) => (x === b ? { ...x, feed: e.target.value as Feed } : x)))}
                      className="rounded-md border border-amber-400/40 bg-zinc-900 px-1.5 py-0.5 text-xs text-zinc-200"
                    >
                      <option value="">Choose…</option>
                      {FEEDS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </label>
                )}
              </li>
            ))}
          </ul>
        )}

        {result && <div className="space-y-2">{touched.map((f) => <FeedSummary key={f} feed={f} r={result.report[f]} />)}</div>}

        <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
          <span>Templates for your research scripts:</span>
          {TEMPLATE_FILES.map(([name, text, mime]) => (
            <button key={name} type="button" onClick={() => downloadText(name, text, mime)} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-cyan-300 hover:bg-cyan-400/10">
              <Download aria-hidden className="size-3" />{name}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  )
}
