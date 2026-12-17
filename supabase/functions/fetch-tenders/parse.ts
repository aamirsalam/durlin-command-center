// Pure parsing and filtering. No network, so vitest can test it. gem-parse.ts shares the filters.

export interface Notice { ref: string; title: string; deadline: string; url: string }
export interface TenderItem {
  title: string; authority: string; portal: string; domain: string; deadline: string
  referenceNo: string; url: string; notes: string; estimatedValue?: number; dpiitExemption?: true
}

const WANTED =
  /moodle|\blms\b|learning management|chatbot|web ?site|web ?portal|web[- ]based|web app|mobile app(?!roach)|software develop|software for|application (software|develop|maint|support)|agency for it projects|cloud (hosting|migration|operations|services?\b|provision|based)|devops|kubernetes|artificial intelligence|machine learning|project management software|document management|\bportal\b|\berp\b|database (admin|manag|migrat)|dashboard|data analytics|business intelligence|system admin|server (maint|admin|support|manag)|\bbackup|it facility|facility management services?\s*-?\s*it\b|it support|it helpdesk|\bkoha\b|dspace|digiti[sz]ation|email migration|google workspace|zoho|microsoft 365|\bmis\b|hosting|(manpower|hiring of professionals)[^|]{0,80}(\bit\b|software|application|system|database|network|developer|programmer)/i
const UNWANTED =
  /\bups\b|battery|power backup|\bdg set|diesel generator|surveillance|cctv|camera|call cent|\bcrane|laser|oem approved|google cloud|reseller|meity|virtual machine|cyber security audit|hardware installation|network (active|passive)|laptop|desktop|printer|vehicle|e-?content|artificial limb/i
/** Extra words that mean a product is being bought, for bids GeM lists as goods. */
const GOODS = /licen[cs]e|subscription|\bserver|antivirus|office 20|\(V\d\)|rack|\bkit\b|\bbook|monitor|infrastructure with|SSL/i

// Long shopping lists can mention software far down, so only the start of a title counts.
export const relevant = (title: string, isService: boolean) =>
  WANTED.test(title.slice(0, 200)) && !UNWANTED.test(title) && (isService || !GOODS.test(title))

const DAY = 86_400_000
export const openLongEnough = (deadline: string, now: Date) => new Date(deadline).getTime() - now.getTime() > 3 * DAY

export const domainFor = (t: string) =>
  /manpower|hiring of professionals/i.test(t) ? 'IT Manpower'
  : /artificial|machine learning|chatbot|\bai\b/i.test(t) ? 'AI Automation'
  : /cloud|devops|kubernetes/i.test(t) ? 'DevOps/Cloud Infrastructure'
  : /dashboard|analytics|business intelligence|power bi/i.test(t) ? 'BI Dashboards'
  : /web ?site|hosting/i.test(t) ? 'Website & Hosting'
  : /server|backup|system admin|facility management|it support|helpdesk|network (maint|support)/i.test(t) ? 'IT Operations & Support'
  : 'Application Maintenance'

const ENTITIES: Record<string, string> = { amp: '&', nbsp: ' ', quot: '"', lt: '<', gt: '>', '#8220': '“', '#8221': '”', '#8211': '-', '#039': "'" }
const text = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&([#\w]+);/g, (m, e) => ENTITIES[e] ?? m).replace(/\s+/g, ' ').trim()
const rows = (html: string) => html.match(/<tr[\s>][\s\S]*?<\/tr>/g) ?? []

const CDIT = 'https://cdit.kerala.gov.in/tender/'

/** C-DIT's tender table. One row can hold several numbered notices. */
export function cditTenders(html: string): Notice[] {
  return rows(html).flatMap((row) => {
    const url = row.match(/href=["'](https?:[^"']+\.pdf)["']/i)?.[1] ?? CDIT
    return text(row).split(/Notice\s*-?\s*\d+/).flatMap((n) => {
      const ref = n.match(/Tender Id\s*:\s*(\S+)/i)?.[1] ?? n.match(/Tender No\.?\s*:?\s*(\S+)/i)?.[1]
      const title = n.match(/(?:Description|Scope of Work)\s*:\s*[“”"]\s*(.+?)\s*[“”"]/i)?.[1]
      const d = n.match(/last date[^“”]*?(\d{2})\.(\d{2})\.(\d{4})\s*,?\s*(\d{1,2})[.:](\d{2})\s*([AP])M/i)
      if (!ref || !title || !d) return []
      const hour = (Number(d[4]) % 12) + (d[6].toUpperCase() === 'P' ? 12 : 0)
      return [{ ref, title, deadline: `${d[3]}-${d[2]}-${d[1]}T${String(hour).padStart(2, '0')}:${d[5]}:00+05:30`, url }]
    })
  })
}

/** Kerala State IT Mission's tender table. */
export function itMissionTenders(html: string): Notice[] {
  return rows(html).flatMap((row) => {
    const a = row.match(/views-field-title[^>]*>\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    const date = row.match(/<time datetime="(\d{4}-\d{2}-\d{2})/)?.[1]
    if (!a || !date) return []
    return [{ ref: `KSITM:${a[1]}`, title: text(a[2]), deadline: date, url: new URL(a[1], 'https://itmission.kerala.gov.in').href }]
  })
}

export const noticeItem = (n: Notice, authority: string): TenderItem => ({
  title: n.title, authority, portal: 'Other government', domain: domainFor(n.title), deadline: n.deadline, referenceNo: n.ref, url: n.url,
  notes: 'P2 (provisional). Listed on the official tender page. Eligibility not checked; read the document.',
})
