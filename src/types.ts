export const PORTALS = ['Kerala e-Tenders', 'GeM', 'CPPP', 'KSUM', 'Other government'] as const
export const DOMAINS = [
  'Application Maintenance',
  'DevOps/Cloud Infrastructure',
  'AI Automation',
  'BI Dashboards',
  'Website & Hosting',
  'IT Operations & Support',
  'IT Manpower',
] as const
export const TENDER_STATUSES = ['New', 'Subcontracting Outreach', 'Bidding', 'Passed'] as const
export const CITIES = ['Kochi', 'Trivandrum', 'Kozhikode', 'Thrissur', 'Other'] as const
export const SIGNAL_TYPES = [
  'DevOps/SRE Hiring',
  'Support/Cloud Ops Hiring',
  'ERP Migration (Tally/Odoo)',
  'Production Support Need',
  'Cloud Migration',
  'Government contractor',
  'Other',
] as const
export const OUTREACH_STATUSES = [
  'Not Contacted',
  'Contacted',
  'Replied',
  'Meeting Scheduled',
  'Proposal Sent',
  'Won',
  'Lost',
] as const

export type Portal = (typeof PORTALS)[number]
export type Domain = (typeof DOMAINS)[number]
export type TenderStatus = (typeof TENDER_STATUSES)[number]
export type City = (typeof CITIES)[number]
export type SignalType = (typeof SIGNAL_TYPES)[number]
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number]

export type Feed = 'tenders' | 'leads' | 'events'

export interface Base {
  id: string
  createdAt: string
  updatedAt: string
  /** 'auto' = found by the daily search agent */
  source: 'sample' | 'manual' | 'import' | 'auto'
  notes?: string
}

export interface Tender extends Base {
  title: string
  authority: string
  portal: Portal
  domain: Domain
  estimatedValue: number | null
  deadline: string
  /** Missing = not confirmed yet. Read it through `dpiitStatus`. */
  dpiitExemption?: boolean
  /** You set the exemption yourself, so a `false` on an auto-found tender really means No. */
  dpiitConfirmed?: boolean
  primeContractorMatch: boolean
  primeContractors?: string
  referenceNo?: string
  url?: string
  status: TenderStatus
}

/** New work the daily search found for a company already on the dashboard, shown as Win 1, Win 2... */
export interface LeadWin {
  at: string
  signalType: SignalType
  signalDetail: string
  priorityScore?: number
  notes?: string
}

export interface Lead extends Base {
  company: string
  city: City
  signalType: SignalType
  signalDetail?: string
  contactName?: string
  contactRole?: string
  contactEmail?: string
  contactPhone?: string
  contactLinkedIn?: string
  priorityScore: number
  outreachStatus: OutreachStatus
  meetingAt?: string
  wins?: LeadWin[]
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface EventItem extends Base {
  name: string
  date: string
  endDate?: string
  location: string
  organizer?: string
  targetAudience: string
  url?: string
  checklist: ChecklistItem[]
  attending: boolean
}

export type AnyRecord = Tender | Lead | EventItem

export interface Store {
  version: 1
  tenders: Tender[]
  leads: Lead[]
  events: EventItem[]
  deleted: string[]
}

export const USER_OWNED: Record<Feed, string[]> = {
  tenders: ['status', 'notes'],
  leads: ['outreachStatus', 'meetingAt', 'notes'],
  events: ['checklist', 'attending', 'notes'],
}

export const DEFAULT_CHECKLIST = [
  'Research attendee list',
  'Prepare 30-sec pitch',
  'Print/share capability deck',
  'Identify 3 people to meet',
  'Follow up within 48 h',
] as const

export const newId = () => crypto.randomUUID()
