import type { Store } from '../types'
import { istDate } from './dates'

/** Backup format = import format (spec §8.2, §8.5). */
export const exportJson = (store: Store) =>
  JSON.stringify({ tenders: store.tenders, leads: store.leads, events: store.events }, null, 2)

export const exportFilename = (now: Date) => `durlin-command-center-${istDate(now.toISOString())}.json`

export function downloadText(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
