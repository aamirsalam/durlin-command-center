import { gemBids, bidFacts, gemItem } from './gem-parse.ts'
import { gemStep, missedPhrases, TERMS } from './gem.ts'

const doc = (over: object) => ({
  id: '10152353', b_bid_number: ['GEM/2026/B/8262308'], b_bid_type: [1], b_cat_id: ['services_home_cust'],
  b_category_name: ['Custom Bid for Services - AMC of Moo'], bd_category_name: ['Custom Bid for Services - AMC of Moodle'],
  final_end_date_sort: ['2026-12-22T17:00:00Z'], ba_official_details_deptName: ['DARE'], ...over,
})
const list = (...docs: object[]) => ({ response: { response: { numFound: docs.length, docs } } })

// Text as the PDF reader returns it: Hindi labels become stray symbols.
const PDF = (years: string, relax: string) =>
  `/Ministry/State Name Ministry Of Agriculture /Department Name DARE /Organisation Name Icar % % /Office Name Naarm Hyderabad % % / Contact details of Grievance redressal ` +
  `/Minimum Average Annual Turnover of the bidder (For the last 3 Financial Years) 30 Lakh (s) 0 0 // %/Years of Past Experience Required for same/similar service ${years} Year (s) ; ; ` +
  `/Past Experience of Similar Services required Yes ${relax} /Document required from seller x / Estimated Bid Value in INR (Inclusive of all taxes) 750000 /EMD Detail ; /Required No /ePBG Detail`
const NONE = '/MSE Relaxation for Years of Experience and Turnover No /Startup Relaxation for Years of Experience and Turnover No'

describe('gemBids', () => {
  it('reads a bid, treating the mislabelled Z time as Indian time', () => {
    expect(gemBids(list(doc({})))).toEqual([
      { id: '10152353', ref: 'GEM/2026/B/8262308', title: 'AMC of Moodle', dept: 'DARE', deadline: '2026-12-22T17:00:00+05:30' },
    ])
  })
  it('skips reverse auctions, which only admit firms that already qualified', () => {
    expect(gemBids(list(doc({ b_bid_type: [2] })))).toEqual([])
  })
  it('throws when GeM changes its reply, so the failure is visible', () => {
    expect(() => gemBids({ error: 1 })).toThrow(/GeM/)
  })
})

describe('bidFacts', () => {
  it('reads limits, value, EMD and the buyer', () => {
    expect(bidFacts(PDF('3', NONE))).toEqual({
      buyer: 'Naarm Hyderabad, Icar', state: 'Ministry Of Agriculture', turnover: '₹30 lakh', years: 3, similarWork: true,
      mse: 'No', startup: 'No', value: 750000, emd: 'none',
    })
  })
  it('keeps the relaxation scope', () => {
    const f = bidFacts(PDF('7', '/ MSE Relaxation for Turnover Yes | Complete /Startup Relaxation for Years of Experience and Turnover No'))
    expect(f.mse).toBe('Yes, complete (turnover)')
  })
  it('returns nulls, not guesses, for unreadable text', () => {
    expect(bidFacts('')).toMatchObject({ buyer: null, turnover: null, years: null, startup: null, value: null, emd: null })
  })
})

describe('gemItem', () => {
  const bid = gemBids(list(doc({})))[0]
  const generic = { ...bid, title: 'Hiring of Agency for IT Projects- Milestone basis' }
  const barred = bidFacts(PDF('3', NONE))
  const open = { ...barred, similarWork: false, startup: 'Yes, complete (years of experience and turnover)' }
  it('marks a bid with an experience bar as P3', () => {
    expect(gemItem(bid, barred)).toMatchObject({ portal: 'GeM', referenceNo: bid.ref, estimatedValue: 750000, url: 'https://bidplus.gem.gov.in/showbidDocument/10152353' })
    expect(gemItem(bid, barred)!.notes).toMatch(/^P3\..*3 yrs.*₹30 lakh/)
  })
  it('marks a fully relaxed bid as P2 with the startup exemption', () => {
    const item = gemItem(generic, open)!
    expect(item.notes).toMatch(/^P2\./)
    expect(item.dpiitExemption).toBe(true)
    expect(item.title).toContain(bid.ref) // two generic bids from one buyer must not merge
  })
  it('drops a barred bid with a generic title unless the buyer is in Kerala', () => {
    expect(gemItem(generic, barred)).toBeNull()
    expect(gemItem(generic, { ...barred, buyer: 'Cusat, Kochi' })).not.toBeNull()
  })
  it('says so when the document could not be read', () => {
    const item = gemItem(bid, null)!
    expect(item.notes).toContain('not read')
    expect(item.authority).toBe('DARE')
  })
  it('keeps notes short', () => expect(gemItem(bid, barred)!.notes.length).toBeLessThan(600))
})

describe('gemStep', () => {
  const LIST = 'https://bidplus.gem.gov.in/all-bids'
  const generic = { bd_category_name: ['Hiring of Agency for IT Projects- Milestone basis'] }
  const second = { id: '2', b_bid_number: ['GEM/2026/B/2'] }
  const run = (over: { bids?: object; seen?: string[]; text?: string; down?: RegExp; maxPdfs?: number } = {}) =>
    gemStep(['moodle', 1], {
      get: async (url) => {
        if (over.down?.test(url)) throw new Error('connection dropped')
        if (url === LIST) return new Response(`csrf_bd_gem_nk': '${'a'.repeat(32)}'`)
        return url.endsWith('/all-bids-data') ? Response.json(over.bids ?? list(doc({}))) : new Response('pdf')
      },
      readPdf: async () => over.text ?? PDF('3', NONE),
      unseen: async (refs) => new Set(refs.filter((r) => !over.seen?.includes(r))),
      now: new Date('2026-12-16T00:00:00Z'),
      pause: async () => {},
      maxPdfs: over.maxPdfs ?? 40,
    })

  it('returns a new bid and marks it handled', async () => {
    const r = await run()
    expect(r.items.map((i) => i.referenceNo)).toEqual(['GEM/2026/B/8262308'])
    expect(r).toMatchObject({ handled: ['GEM/2026/B/8262308'], matched: 1, fresh: 1 })
    expect(r.error).toBeUndefined()
  })
  it('skips bids handled before and bids closing within 3 days', async () => {
    expect((await run({ seen: ['GEM/2026/B/8262308'] })).items).toEqual([])
    expect((await run({ bids: list(doc({ final_end_date_sort: ['2026-12-17T10:00:00Z'] })) })).items).toEqual([])
  })
  it('remembers a rejected bid, but retries one whose PDF was unreadable', async () => {
    expect(await run({ bids: list(doc(generic)) })).toMatchObject({ items: [], handled: ['GEM/2026/B/8262308'] })
    expect(await run({ bids: list(doc(generic)), text: '' })).toMatchObject({ items: [], handled: [] })
  })
  it('reports an error when GeM drops the search, so the PC can cover it', async () => {
    expect(await run({ down: /all-bids-data/ })).toMatchObject({ items: [], handled: [], error: expect.stringContaining('dropped') })
  })
  it('keeps what it has and reports an error when GeM drops a PDF', async () => {
    const r = await run({ bids: list(doc({}), doc(second)), down: /Document\/2$/ })
    expect(r.items).toHaveLength(1)
    expect(r.error).toContain('dropped')
  })
  it('reads no more PDFs than allowed', async () => {
    expect((await run({ bids: list(doc({}), doc(second)), maxPdfs: 1 })).handled).toHaveLength(1)
  })
})

describe('missedPhrases', () => {
  it('leaves only the phrases that did not succeed today', () => {
    const left = missedPhrases(['GeM: moodle', 'C-DIT']).map(([p]) => p)
    expect(left).not.toContain('moodle')
    expect(left).toHaveLength(TERMS.length - 1)
  })
})
