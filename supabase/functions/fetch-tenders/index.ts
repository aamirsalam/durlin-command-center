// Fetches open software tenders from GeM, C-DIT and Kerala State IT Mission into the dashboard's inbox.
// Started by pg_cron (see supabase/tender-fetch.sql), one small step per call: reading bid PDFs is
// CPU-heavy and Supabase limits CPU time per call. Runs in Mumbai; GeM refuses servers outside India.
// GeM often drops this server too. Such a step is saved with an error, and the PC covers it (scripts/gem-daily.ts).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { extractText, getDocumentProxy } from 'npm:unpdf@3.1.0'
import { SECTIGO_OV_R36 } from './ca.ts'
import { gemStep, sourceName, TERMS } from './gem.ts'
import { cditTenders, itMissionTenders, noticeItem, openLongEnough, relevant } from './parse.ts'
import type { Notice, TenderItem } from './parse.ts'

const STEPS = TERMS.length + 2 // the last two are C-DIT and IT Mission

const get = async (url: string, init: RequestInit & { client?: Deno.HttpClient } = {}) => {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(25_000) })
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`)
  return r
}

async function notices(step: number): Promise<{ list: Notice[]; authority: string }> {
  if (step === TERMS.length) {
    const list = cditTenders(await (await get('https://cdit.kerala.gov.in/tender/')).text())
    if (!list.length) throw new Error('C-DIT page has changed: no tenders found')
    return { list, authority: 'C-DIT, Thiruvananthapuram' }
  }
  const client = Deno.createHttpClient({ caCerts: [SECTIGO_OV_R36] })
  const list = itMissionTenders(await (await get('https://itmission.kerala.gov.in/index.php/tenders', { client })).text())
  if (!list.length) throw new Error('IT Mission page has changed: no tenders found')
  return { list, authority: 'Kerala State IT Mission' }
}

Deno.serve(async (req) => {
  const key = req.headers.get('x-fetch-key') ?? ''
  const { step, dry } = await req.json().catch(() => ({}))
  if (!Number.isInteger(step) || step < 0 || step >= STEPS) return new Response('Bad step', { status: 400 })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  /** Also checks the key: a wrong one gets an error before any site is contacted. */
  const unseen = async (refs: string[]): Promise<Set<string>> => {
    const { data, error } = await db.rpc('tender_fetch_new', { key, refs })
    if (error) throw new Error(error.message)
    return new Set(data as string[])
  }
  try {
    await unseen([])
  } catch {
    return new Response('Not allowed', { status: 403 })
  }

  const now = new Date()
  let handled: string[] = []
  let items: TenderItem[] = []
  const report: Record<string, unknown> = { region: Deno.env.get('SB_REGION') }
  if (step < TERMS.length) {
    const r = await gemStep(TERMS[step], {
      get, unseen, now,
      readPdf: async (data) => (await extractText(await getDocumentProxy(data), { mergePages: true })).text,
      pause: (ms) => new Promise((done) => setTimeout(done, ms)),
      maxPdfs: 4,
    })
    ;({ handled, items } = r)
    Object.assign(report, { source: sourceName(TERMS[step][0]), matched: r.matched, new: r.fresh, error: r.error })
  } else {
    report.source = step === TERMS.length ? 'C-DIT' : 'IT Mission'
    try {
      const { list, authority } = await notices(step)
      const open = list.filter((n) => openLongEnough(n.deadline, now) && relevant(n.title, true))
      const fresh = await unseen(open.map((n) => n.ref))
      const todo = open.filter((n) => fresh.has(n.ref))
      handled = todo.map((n) => n.ref)
      items = todo.map((n) => noticeItem(n, authority))
      Object.assign(report, { listed: list.length, matched: open.length })
    } catch (e) {
      report.error = String(e)
    }
  }
  report.sent = items.length
  if (dry) return Response.json({ ...report, handled, items })

  const { error } = await db.rpc('tender_fetch_save', { key, refs: handled, items, report })
  if (error) return Response.json({ ...report, error: error.message }, { status: 500 })
  return Response.json(report, { status: report.error ? 502 : 200 })
})
