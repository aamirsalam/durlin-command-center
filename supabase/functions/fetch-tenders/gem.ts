// One GeM search. The online job (index.ts) tries it first; scripts/gem-daily.ts repeats on the PC what failed.
import { bidFacts, gemBids, gemItem } from './gem-parse.ts'
import type { Bid, Facts } from './gem-parse.ts'
import { openLongEnough } from './parse.ts'
import type { TenderItem } from './parse.ts'

const GEM = 'https://bidplus.gem.gov.in'

/** GeM matches any word, so each phrase is read newest first and filtered in gem-parse.ts. [phrase, pages of 10] */
export const TERMS: [string, number][] = [
  ['software development', 3], ['application development', 2], ['Agency for IT Projects Milestone', 3], ['website', 1],
  ['web portal', 2], ['mobile app', 2], ['cloud services', 3], ['learning management', 2], ['moodle', 1], ['chatbot', 1],
  ['artificial intelligence', 2], ['dashboard', 2], ['data analytics', 2], ['database', 2], ['software maintenance', 2], ['devops', 1],
  ['system administrator', 2], ['IT facility management', 2], ['website hosting', 1], ['digitization', 1], ['koha', 1], ['email migration', 1],
]

export const sourceName = (phrase: string) => `GeM: ${phrase}`
/** Phrases still to search today, given the sources that already succeeded. */
export const missedPhrases = (done: string[]) => TERMS.filter(([phrase]) => !done.includes(sourceName(phrase)))

interface Tools {
  get: (url: string, init?: { method: string; headers: Record<string, string>; body: string }) => Promise<Response>
  readPdf: (data: Uint8Array) => Promise<string>
  unseen: (refs: string[]) => Promise<Set<string>>
  now: Date
  pause: (ms: number) => Promise<unknown>
  /** Bids over this limit stay unseen and are picked up the next day. */
  maxPdfs: number
}

async function search([phrase, pages]: [string, number], { get, pause }: Tools): Promise<Bid[]> {
  const page = await get(`${GEM}/all-bids`)
  const token = (await page.text()).match(/csrf_bd_gem_nk': '([0-9a-f]{32})'/)?.[1]
  if (!token) throw new Error('GeM page has changed: no form token')
  const cookie = page.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  const bids = new Map<string, Bid>()
  for (let n = 1; n <= pages; n++) {
    await pause(1000)
    const payload = {
      page: n,
      param: { searchBid: phrase, searchType: 'fullText' },
      filter: { bidStatusType: 'ongoing_bids', byType: 'all', highBidValue: '', byEndDate: { from: '', to: '' }, sort: 'Bid-Start-Date-Latest' },
    }
    const reply = await get(`${GEM}/all-bids-data`, {
      method: 'POST',
      headers: { cookie, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ payload: JSON.stringify(payload), csrf_bd_gem_nk: token }).toString(),
    })
    const json = (await reply.json()) as { response: { response: { numFound: number } } }
    for (const b of gemBids(json)) bids.set(b.ref, b)
    if (json.response.response.numFound <= n * 10) break
  }
  return [...bids.values()]
}

export async function gemStep(term: [string, number], tools: Tools) {
  const result = { matched: 0, fresh: 0, items: [] as TenderItem[], handled: [] as string[], error: undefined as string | undefined }
  try {
    const open = (await search(term, tools)).filter((b) => openLongEnough(b.deadline, tools.now))
    const fresh = await tools.unseen(open.map((b) => b.ref))
    const todo = open.filter((b) => fresh.has(b.ref))
    result.matched = open.length
    result.fresh = todo.length
    for (const bid of todo.slice(0, tools.maxPdfs)) {
      await tools.pause(1000)
      const pdf = new Uint8Array(await (await tools.get(`${GEM}/showbidDocument/${bid.id}`)).arrayBuffer())
      let facts: Facts | null = bidFacts(await tools.readPdf(pdf).catch(() => ''))
      if (!facts.buyer) facts = null
      const item = gemItem(bid, facts)
      if (item) result.items.push(item)
      if (facts || item) result.handled.push(bid.ref) // otherwise try again tomorrow
    }
  } catch (e) {
    result.error = String(e)
  }
  return result
}
