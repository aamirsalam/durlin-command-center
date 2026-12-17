import type { Dispatch } from 'react'
import type { AnyRecord, Feed } from '../types'
import type { Action } from '../state/store'
import { pairKey, type DuplicatePair } from '../lib/import/merge'
import { formatIst } from './CountdownBadge'
import { Modal } from './ui/Modal'
import { Button } from './ui/Button'

const KIND: Record<Feed, string> = { tenders: 'Tender', leads: 'Lead', events: 'Event' }

const linkHost = (url?: string) => {
  try { return url ? new URL(url).host.replace(/^www\./, '') : undefined } catch { return url }
}

/** The fields that tell two copies apart, in the order a person compares them. */
function lines(feed: Feed, r: AnyRecord): [string, string | undefined][] {
  const x = r as unknown as Record<string, string | undefined>
  const host = linkHost(x.url)
  if (feed === 'tenders') return [['Buyer', x.authority], ['Closes', x.deadline && formatIst(x.deadline)], ['Bid no.', x.referenceNo ?? 'None'], ['Link', host]]
  if (feed === 'leads') return [['City', x.city], ['Signal', x.signalType], ['Contact', x.contactName]]
  return [['Date', x.date && formatIst(x.date)], ['Place', x.location], ['Organiser', x.organizer], ['Link', host]]
}
const titleOf = (r: AnyRecord) => ('title' in r ? r.title : 'company' in r ? r.company : r.name)

export function DuplicatesDialog({ open, onClose, pairs, dispatch, onNotSame }: {
  open: boolean
  onClose: () => void
  pairs: DuplicatePair[]
  dispatch: Dispatch<Action>
  onNotSame: (key: string) => void
}) {
  return (
    <Modal open={open} onClose={onClose} title="Possible duplicates" size="lg" footer={<Button onClick={onClose}>Done</Button>}>
      {pairs.length === 0 ? (
        <p className="text-sm text-ink-400">No possible duplicates on the dashboard.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-400">Keep one copy of each. It gets any details only the other has, including your notes and progress, and the other is deleted.</p>
          {pairs.map((p) => (
            <section key={pairKey(p)} role="group" aria-label={`${KIND[p.feed]}: ${titleOf(p.keep)}`} className="rounded-lg border border-ink-800 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {[p.keep, p.drop].map((r, i) => (
                  <div key={r.id} className="flex min-w-0 flex-col gap-2 rounded-md bg-ink-950/60 p-3">
                    <p className="text-sm font-medium text-ink-100 wrap-anywhere">{titleOf(r)}</p>
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-xs">
                      {lines(p.feed, r).filter(([, v]) => v).map(([k, v]) => (
                        <div key={k} className="contents"><dt className="text-ink-500">{k}</dt><dd className="text-ink-300 wrap-anywhere">{v}</dd></div>
                      ))}
                    </dl>
                    <Button
                      variant={i === 0 ? 'primary' : 'secondary'}
                      className="mt-auto self-start"
                      onClick={() => dispatch({ type: 'merge', feed: p.feed, keepId: r.id, dropId: (i === 0 ? p.drop : p.keep).id })}
                    >
                      Keep this one
                    </Button>
                  </div>
                ))}
              </div>
              <Button variant="ghost" className="mt-2" onClick={() => onNotSame(pairKey(p))}>Not the same</Button>
            </section>
          ))}
        </div>
      )}
    </Modal>
  )
}
