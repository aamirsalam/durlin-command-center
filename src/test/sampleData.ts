import { DEFAULT_CHECKLIST, newId } from '../types'
import type { Store, Tender, Lead, EventItem } from '../types'
import { istDate, parseDate } from '../lib/dates'

const H = 3600_000

/** Sample data with dates relative to `now`, so countdowns are always live (spec §10). Lead companies are fictional. */
export function buildSampleData(now: Date): Store {
  const at = (hours: number) => new Date(Math.round((now.getTime() + hours * H) / H) * H).toISOString()
  const istAt = (days: number, hour: number) =>
    parseDate(`${istDate(new Date(now.getTime() + days * 24 * H).toISOString())}T${String(hour).padStart(2, '0')}:00`, 'event')!
  const stamp = (daysAgo: number) => ({
    id: newId(),
    createdAt: at(-daysAgo * 24),
    updatedAt: at(-daysAgo * 24),
    source: 'sample' as const,
  })

  const tender = (t: Omit<Tender, 'id' | 'createdAt' | 'updatedAt' | 'source'>, daysAgo: number): Tender => ({ ...stamp(daysAgo), ...t })

  const tenders: Tender[] = [
    tender({ title: 'Annual maintenance of e-District Kerala citizen services portal', authority: 'Kerala State IT Mission (KSITM)', portal: 'Kerala e-Tenders', domain: 'Application Maintenance', estimatedValue: 8500000, deadline: at(30), dpiitExemption: true, primeContractorMatch: true, primeContractors: 'Keltron, C-DIT', referenceNo: 'KSITM/2026/AMS/114', status: 'Subcontracting Outreach', notes: 'Prime bidders need a Java + PostgreSQL support team on site in Trivandrum.' }, 6),
    tender({ title: 'Migration of consumer billing workloads to managed cloud', authority: 'Kerala State Electricity Board (KSEB)', portal: 'Kerala e-Tenders', domain: 'DevOps/Cloud Infrastructure', estimatedValue: 24000000, deadline: at(60), dpiitExemption: false, primeContractorMatch: true, primeContractors: 'Keltron; large national SIs', referenceNo: 'KSEB/IT/2026/0457', status: 'New' }, 4),
    tender({ title: 'AI assistant for citizen grievance triage (innovation challenge)', authority: 'Kerala Startup Mission', portal: 'KSUM', domain: 'AI Automation', estimatedValue: 1800000, deadline: at(100), dpiitExemption: true, primeContractorMatch: false, referenceNo: 'KSUM/IGC/2026/09', status: 'New' }, 3),
    tender({ title: 'Revenue and NRW analytics dashboards (Power BI)', authority: 'Kerala Water Authority', portal: 'GeM', domain: 'BI Dashboards', estimatedValue: 3200000, deadline: at(140), dpiitExemption: true, primeContractorMatch: false, referenceNo: 'GEM/2026/B/5871203', status: 'Bidding' }, 8),
    tender({ title: 'Kubernetes platform operations and 24x7 support', authority: 'Technopark, Trivandrum', portal: 'Kerala e-Tenders', domain: 'DevOps/Cloud Infrastructure', estimatedValue: 4600000, deadline: at(200), dpiitExemption: false, primeContractorMatch: true, primeContractors: 'Existing data-centre operator', referenceNo: 'TP/ITD/2026/31', status: 'New' }, 2),
    tender({ title: 'Application support for e-Office modules (state rollout)', authority: 'NIC Kerala State Centre', portal: 'CPPP', domain: 'Application Maintenance', estimatedValue: 12000000, deadline: at(12 * 24), dpiitExemption: false, primeContractorMatch: true, primeContractors: 'Empanelled NICSI vendors', referenceNo: 'NICSI/KL/2026/118', status: 'Subcontracting Outreach' }, 10),
    tender({ title: 'District data dashboard for welfare scheme monitoring', authority: 'District Collectorate, Ernakulam', portal: 'GeM', domain: 'BI Dashboards', estimatedValue: 950000, deadline: at(20 * 24), dpiitExemption: true, primeContractorMatch: false, referenceNo: 'GEM/2026/B/5903318', status: 'New' }, 1),
    tender({ title: 'RPA bots for loan document verification', authority: 'Kerala State Co-operative Bank', portal: 'GeM', domain: 'AI Automation', estimatedValue: 6000000, deadline: at(9 * 24), dpiitExemption: false, primeContractorMatch: false, referenceNo: 'GEM/2026/B/5899012', status: 'New' }, 2),
    tender({ title: 'CI/CD and cloud hosting for research data portal', authority: 'CSIR-NIIST, Thiruvananthapuram', portal: 'CPPP', domain: 'DevOps/Cloud Infrastructure', estimatedValue: 2200000, deadline: at(15 * 24), dpiitExemption: true, primeContractorMatch: false, referenceNo: '2026_CSIR_812345_1', status: 'New' }, 5),
    tender({ title: 'Ridership forecasting proof-of-concept', authority: 'Kerala State Road Transport Corporation', portal: 'KSUM', domain: 'AI Automation', estimatedValue: 1200000, deadline: at(25 * 24), dpiitExemption: true, primeContractorMatch: false, referenceNo: 'KSUM/OPEN/2026/22', status: 'New' }, 1),
    tender({ title: 'Maintenance of intranet and HR self-service portal', authority: 'Cochin Shipyard Limited', portal: 'CPPP', domain: 'Application Maintenance', estimatedValue: 2800000, deadline: at(-48), dpiitExemption: false, primeContractorMatch: false, referenceNo: '2026_CSL_790221_1', status: 'Passed', notes: 'Needed 3 years of PSU experience.' }, 20),
    tender({ title: 'Branch performance BI dashboards', authority: 'Kerala State Financial Enterprises (KSFE)', portal: 'Kerala e-Tenders', domain: 'BI Dashboards', estimatedValue: 4000000, deadline: at(-20), dpiitExemption: true, primeContractorMatch: false, referenceNo: 'KSFE/IT/2026/12', status: 'Bidding', notes: 'Bid submitted. Technical evaluation pending.' }, 18),
    tender({ title: 'Managed cloud and backup services for tenant companies', authority: 'Infopark, Kochi', portal: 'GeM', domain: 'DevOps/Cloud Infrastructure', estimatedValue: null, deadline: at(18 * 24), dpiitExemption: false, primeContractorMatch: true, primeContractors: 'Tier-III data-centre providers', referenceNo: 'GEM/2026/B/5911870', status: 'New' }, 1),
    tender({ title: 'Application maintenance for local body training portal', authority: 'Kerala Institute of Local Administration (KILA)', portal: 'Kerala e-Tenders', domain: 'Application Maintenance', estimatedValue: 1500000, deadline: at(30 * 24), dpiitExemption: true, primeContractorMatch: false, referenceNo: 'KILA/2026/IT/07', status: 'Passed', notes: 'Scope is mostly PHP legacy. Not a fit.' }, 3),
  ]

  const lead = (l: Omit<Lead, 'id' | 'createdAt' | 'updatedAt' | 'source'>, daysAgo: number): Lead => ({ ...stamp(daysAgo), ...l })

  const leads: Lead[] = [
    lead({ company: 'Periyar Logistics Pvt Ltd', city: 'Kochi', signalType: 'DevOps/SRE Hiring', signalDetail: 'Two SRE openings on Naukri, posted last week', contactName: 'Anjali Menon', contactRole: 'CTO', contactEmail: 'anjali@periyarlogistics.example', priorityScore: 88, outreachStatus: 'Meeting Scheduled', meetingAt: istAt(2, 11) }, 5),
    lead({ company: 'Marine Spice Exports', city: 'Kochi', signalType: 'ERP Migration (Tally/Odoo)', signalDetail: 'Hiring an Odoo functional consultant', contactName: 'Joseph Kurian', contactRole: 'Finance Head', contactPhone: '+91 90000 11001', priorityScore: 72, outreachStatus: 'Contacted' }, 7),
    lead({ company: 'Vyttila Health Systems', city: 'Kochi', signalType: 'Production Support Need', signalDetail: 'Patient portal outages mentioned in recent reviews', contactName: 'Dr. Rahul Nair', contactRole: 'Director', priorityScore: 65, outreachStatus: 'Not Contacted' }, 2),
    lead({ company: 'Ananthapuri Fintech Labs', city: 'Trivandrum', signalType: 'Cloud Migration', signalDetail: 'Job post mentions on-prem to AWS migration', contactName: 'Sreeja Pillai', contactRole: 'VP Engineering', contactLinkedIn: 'https://www.linkedin.com/in/example-sreeja', priorityScore: 81, outreachStatus: 'Replied' }, 9),
    lead({ company: 'Kovalam Resorts Group', city: 'Trivandrum', signalType: 'ERP Migration (Tally/Odoo)', signalDetail: 'Asked for Tally to Odoo quotes on LinkedIn', contactName: 'Thomas Varghese', contactRole: 'GM Operations', priorityScore: 58, outreachStatus: 'Not Contacted' }, 1),
    lead({ company: 'Technocity Analytics', city: 'Trivandrum', signalType: 'DevOps/SRE Hiring', signalDetail: 'Platform engineer role open for 45 days', contactName: 'Arun Krishnan', contactRole: 'Head of Platform', contactEmail: 'arun@technocity.example', priorityScore: 76, outreachStatus: 'Proposal Sent' }, 14),
    lead({ company: 'Malabar Retail Chain', city: 'Kozhikode', signalType: 'Production Support Need', signalDetail: 'POS downtime complaints across 6 stores', contactName: 'Fathima Rasheed', contactRole: 'IT Manager', contactPhone: '+91 90000 11007', priorityScore: 70, outreachStatus: 'Contacted' }, 6),
    lead({ company: 'Calicut Textiles Pvt Ltd', city: 'Kozhikode', signalType: 'ERP Migration (Tally/Odoo)', signalDetail: 'Enquired about moving off Tally after renewal', contactName: 'Abdul Majeed', contactRole: 'Managing Director', priorityScore: 45, outreachStatus: 'Not Contacted' }, 3),
    lead({ company: 'Beypore Boatworks', city: 'Kozhikode', signalType: 'Other', signalDetail: 'Exploring IoT for yard asset tracking', contactName: 'Nikhil Das', contactRole: 'Operations Lead', priorityScore: 38, outreachStatus: 'Lost', notes: 'Budget frozen till next FY.' }, 30),
    lead({ company: 'Pooram Jewellers', city: 'Thrissur', signalType: 'ERP Migration (Tally/Odoo)', signalDetail: 'Searching for an Odoo implementation partner', contactName: 'Lakshmi Warrier', contactRole: 'CFO', contactEmail: 'lakshmi@pooramjewellers.example', priorityScore: 84, outreachStatus: 'Meeting Scheduled', meetingAt: istAt(5, 15) }, 4),
    lead({ company: 'Thrissur Agri Producers Co-op', city: 'Thrissur', signalType: 'Cloud Migration', signalDetail: 'Requested quotes for cloud hosting of member app', contactName: 'Vinod Menon', contactRole: 'Secretary', priorityScore: 62, outreachStatus: 'Not Contacted' }, 2),
    lead({ company: 'Guruvayur EduTech', city: 'Thrissur', signalType: 'DevOps/SRE Hiring', signalDetail: 'Hiring a senior DevOps engineer and an intern', contactName: 'Meera Shankar', contactRole: 'Founder', priorityScore: 55, outreachStatus: 'Won', notes: 'Signed 6-month DevOps retainer.' }, 40),
  ]

  const checklist = (doneCount: number) =>
    DEFAULT_CHECKLIST.map((text, i) => ({ id: newId(), text, done: i < doneCount }))
  const event = (e: Omit<EventItem, 'id' | 'createdAt' | 'updatedAt' | 'source'>, daysAgo: number): EventItem => ({ ...stamp(daysAgo), ...e })

  const events: EventItem[] = [
    event({ name: 'KSUM Startup Mixer', date: istAt(3, 17), location: 'Integrated Startup Complex, Kalamassery, Kochi', organizer: 'Kerala Startup Mission', targetAudience: 'Founders, KSUM mentors, enterprise innovation leads', checklist: checklist(2), attending: true }, 10),
    event({ name: 'TiE Kerala Tech Leaders Breakfast', date: istAt(9, 8), location: 'Marine Drive, Kochi', organizer: 'TiE Kerala', targetAudience: 'CIOs and CTOs of Kerala enterprises, angel investors', checklist: checklist(0), attending: false }, 6),
    event({ name: 'Technopark Vendor Meet', date: istAt(14, 10), location: 'Technopark Phase I, Trivandrum', organizer: 'Technopark / GTech', targetAudience: 'Prime IT contractors and procurement heads', checklist: checklist(1), attending: true }, 4),
    event({ name: 'CII Kerala Digital Transformation Summit', date: istAt(24, 9), endDate: istAt(25, 18), location: 'Kochi', organizer: 'CII Kerala', targetAudience: 'Manufacturing and SMB owners, PSU heads', checklist: checklist(0), attending: false }, 2),
    event({ name: 'Infopark Partner Connect', date: istAt(35, 16), location: 'Infopark Phase II, Kochi', organizer: 'Infopark', targetAudience: 'Large SIs looking for niche subcontractors', checklist: checklist(0), attending: false }, 1),
    event({ name: 'KSUM Founders Huddle (side meet)', date: istAt(-6, 18), location: 'Trivandrum', organizer: 'Kerala Startup Mission', targetAudience: 'Startup founders, government innovation officers', checklist: checklist(5), attending: true, notes: 'Met two KSITM contacts. Follow-ups sent.' }, 20),
  ]

  return { version: 1, tenders, leads, events, deleted: [] }
}
