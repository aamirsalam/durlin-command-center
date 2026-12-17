// Covers on this PC the GeM searches that failed online today. Started by gem-daily.ps1.
// `--dry` runs one search, prints what it would send and saves nothing.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { extractText, getDocumentProxy } from 'unpdf'
import { gemStep, missedPhrases, sourceName, TERMS } from '../supabase/functions/fetch-tenders/gem.ts'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: apikey, DURLIN_INBOX_PASSPHRASE: key, SystemRoot } = process.env
const dry = process.argv.includes('--dry')
const run = promisify(execFile)

/** GeM drops most connections from Node but serves Windows' own curl, so requests go through that. */
async function get(address: string, init?: { method: string; headers: Record<string, string>; body: string }) {
  const args = ['-sS', '-m', '25', '-D', '-', ...Object.entries(init?.headers ?? {}).flatMap(([k, v]) => ['-H', `${k}: ${v}`])]
  if (init) args.push('--data-raw', init.body)
  const { stdout } = await run(`${SystemRoot}\\System32\\curl.exe`, [...args, address], { encoding: 'buffer', maxBuffer: 50_000_000, windowsHide: true })
  const end = stdout.indexOf('\r\n\r\n')
  const [status, ...lines] = stdout.subarray(0, end).toString('latin1').split('\r\n')
  const code = Number(status.split(' ')[1])
  if (code !== 200) throw new Error(`GeM answered ${code}`)
  const headers = new Headers()
  for (const l of lines) headers.append(l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1).trim())
  return new Response(new Uint8Array(stdout.subarray(end + 4)), { headers })
}

async function rpc<T>(name: string, args: object): Promise<T> {
  const r = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: apikey!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, ...args }),
    signal: AbortSignal.timeout(25_000),
  })
  const body = await r.text()
  if (!r.ok) throw new Error(`Dashboard database refused ${name}: ${body.slice(0, 200)}`)
  return (body ? JSON.parse(body) : null) as T
}

if (!dry && (!url || !apikey || !key)) throw new Error('Missing settings. Run scripts/gem-setup.ps1 first.')
const todo = dry ? TERMS.filter(([p]) => p === 'moodle') : missedPhrases(await rpc<string[]>('tender_fetch_done', {}))
if (process.argv.includes('--check')) {
  console.log('Passphrase works.')
  process.exit(0)
}

console.log(`${new Date().toLocaleString('en-IN')}: ${todo.length} of ${TERMS.length} GeM searches left today`)
let failedInARow = 0
for (const term of todo) {
  const r = await gemStep(term, {
    get,
    readPdf: async (data) => (await extractText(await getDocumentProxy(data), { mergePages: true })).text,
    unseen: async (refs) => new Set(dry ? refs : await rpc<string[]>('tender_fetch_new', { refs })),
    now: new Date(),
    pause: (ms) => new Promise((done) => setTimeout(done, ms)),
    maxPdfs: 40,
  })
  if (dry) console.log(JSON.stringify(r.items, null, 2))
  else {
    const report = { source: sourceName(term[0]), region: 'pc', matched: r.matched, new: r.fresh, error: r.error, sent: r.items.length }
    await rpc('tender_fetch_save', { refs: r.handled, items: r.items, report })
  }
  console.log(`${term[0]}: ${r.matched} matched, ${r.fresh} new, ${r.items.length} sent${r.error ? `, problem: ${r.error}` : ''}`)
  failedInARow = r.error ? failedInARow + 1 : 0
  if (failedInARow === 2) {
    console.log('GeM is not answering. The next run tries again.')
    process.exitCode = 1
    break
  }
}
