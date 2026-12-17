// Pure parsing for the GeM search (gem.ts). No network, so vitest can test it.
import { domainFor, relevant } from './parse.ts'
import type { TenderItem } from './parse.ts'

export interface Bid { id: string; ref: string; title: string; dept: string; deadline: string }
export interface Facts {
  buyer: string | null
  state: string | null
  turnover: string | null
  years: number | null
  similarWork: boolean
  mse: string | null
  startup: string | null
  value: number | null
  emd: string | null
}

type GemDoc = Record<string, (string | number)[] | undefined> & { id: string }

/** Open bids from one GeM list reply. Reverse auctions are skipped: only firms that qualified in the first round can join. */
export function gemBids(json: unknown): Bid[] {
  const docs = (json as { response?: { response?: { docs?: GemDoc[] } } })?.response?.response?.docs
  if (!Array.isArray(docs)) throw new Error('GeM reply has changed: no list of bids')
  return docs
    .filter((d) => d.b_bid_type?.[0] === 1)
    .map((d) => ({
      id: String(d.id),
      ref: String(d.b_bid_number?.[0]),
      title: String(d.bd_category_name?.[0] ?? d.b_category_name?.[0] ?? '').replace(/^Custom Bid for Services - /, '').trim(),
      dept: String(d.ba_official_details_deptName?.[0] ?? d.ba_official_details_minName?.[0] ?? 'Not stated'),
      // GeM labels Indian time as UTC.
      deadline: String(d.final_end_date_sort?.[0]).replace(/Z$/, '+05:30'),
      service: String(d.b_cat_id?.[0]).startsWith('services_'),
    }))
    .filter((b) => relevant(b.title, b.service))
    .map(({ service: _service, ...b }) => b)
}

/** Eligibility facts from the text of a GeM bid PDF (first two pages). Null means the PDF didn't say. */
export function bidFacts(raw: string): Facts {
  const t = raw.replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ')
  const get = (re: RegExp) => t.match(re)?.[1].replace(/[\s%/]+$/, '').trim() || null
  const relax = (who: string) => {
    const m = t.match(new RegExp(`${who} Relaxation for ([A-Za-z ]+?) (Yes|No)\\b(?: \\| (\\w+))?`, 'i'))
    if (!m) return null
    return m[2] === 'No' ? 'No' : `Yes${m[3] ? `, ${m[3].toLowerCase()}` : ''} (${m[1].toLowerCase()})`
  }
  const org = get(/\/Organisation Name (.+?)\s*(?:% %\s*)?\/Office Name/)
  const office = get(/\/Office Name (.+?)\s*(?:% %\s*)?\/ ?(?:Contact|Total|Item)/)
  const turnover = t.match(/Turnover of the bidder \(For the last 3 Financial Years\) ([\d.]+) (Lakh|Crore)/i)
  const years = get(/Years of Past Experience Required for same\/similar service (\d+) Year/)
  const value = get(/Estimated Bid Value in INR \(Inclusive of all taxes\) (\d+)/)
  const emd = get(/\/EMD Amount (\d+)/)
  return {
    buyer: [office, org].filter((x) => x && !/^n\/?a$/i.test(x)).join(', ') || null,
    state: get(/\/Ministry\/State Name (.+?)\s*\/Department Name/),
    turnover: turnover ? `₹${turnover[1]} ${turnover[2].toLowerCase()}` : null,
    years: years ? Number(years) : null,
    similarWork: /Past Experience of Similar Services required Yes/.test(t),
    mse: relax('MSE'),
    startup: relax('Startup'),
    value: value ? Number(value) : null,
    emd: emd ? `₹${Number(emd).toLocaleString('en-IN')}` : /\/EMD Detail\W+Required No/.test(t) ? 'none' : null,
  }
}

const KERALA = /kerala|keralam|thiruvananthapuram|trivandrum|kochi|cochin|ernakulam|kozhikode|calicut|thrissur|kollam|kannur|kottayam|palakkad|alappuzha|malappuram|kasaragod|wayanad|idukki|pathanamthitta/i
const covers = (relaxation: string | null, need: RegExp) => !!relaxation && /^Yes, complete/.test(relaxation) && need.test(relaxation)

/** Builds the inbox item, or null when the bid isn't worth the owner's time. */
export function gemItem(bid: Bid, f: Facts | null): TenderItem | null {
  const generic = /^Hiring of Agency for IT Projects/i.test(bid.title)
  const kerala = !!f && KERALA.test(`${f.buyer} ${f.state}`)
  let notes: string
  if (!f) {
    if (generic) return null
    notes = 'P2 (provisional). Bid document could not be read, so turnover, experience and exemptions are not read. Open the link to check.'
  } else {
    const relaxed = (need: RegExp) => covers(f.mse, need) || covers(f.startup, need)
    const barred = (!!f.years && !relaxed(/experience/)) || (!!f.turnover && !relaxed(/turnover/)) || f.similarWork
    if (barred && generic && !kerala) return null
    notes = [
      barred ? 'P3. Needs a track record; a new firm does not qualify alone.' : 'P2. No experience or turnover bar found for a registered startup or MSE.',
      `Experience: ${f.years ? `${f.years} yrs` : 'not stated'}${f.similarWork ? ', past similar work needed' : ''}.`,
      `Turnover: ${f.turnover ? `${f.turnover} avg` : 'not stated'}.`,
      `Startup relaxation: ${f.startup ?? 'not stated'}. MSE relaxation: ${f.mse ?? 'not stated'}.`,
      `EMD: ${f.emd ?? 'not stated'}.`,
      'Read by script from the main GeM document only; LLP rules, subcontracting and extra conditions are in the attachments.',
    ].join(' ')
  }
  const title = bid.title.slice(0, 250)
  return {
    title: generic ? `${title} (${bid.ref})` : title,
    authority: f?.buyer ?? bid.dept,
    portal: 'GeM',
    domain: domainFor(title),
    deadline: bid.deadline,
    referenceNo: bid.ref,
    url: `https://bidplus.gem.gov.in/showbidDocument/${bid.id}`,
    notes: notes.slice(0, 590),
    ...(f?.value ? { estimatedValue: f.value } : {}),
    ...(f?.startup?.startsWith('Yes') ? { dpiitExemption: true as const } : {}),
  }
}
