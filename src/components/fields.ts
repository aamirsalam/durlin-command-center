import { CITIES, DOMAINS, OUTREACH_STATUSES, PORTALS, SIGNAL_TYPES, TENDER_STATUSES, type Feed } from '../types'

export type FieldType = 'text' | 'textarea' | 'select' | 'datetime' | 'bool' | 'number' | 'money' | 'email' | 'tel' | 'url' | 'dpiit'
export type Field = { name: string; label: string; type: FieldType; options?: readonly string[]; required?: boolean; wide?: boolean; placeholder?: string }

export const FIELDS: Record<Feed, Field[]> = {
  tenders: [
    { name: 'title', label: 'Tender title', type: 'text', required: true, wide: true },
    { name: 'authority', label: 'Issuing authority', type: 'text', required: true, wide: true },
    { name: 'portal', label: 'Portal', type: 'select', options: PORTALS, required: true },
    { name: 'domain', label: 'Domain', type: 'select', options: DOMAINS, required: true },
    { name: 'estimatedValue', label: 'Estimated value (INR)', type: 'money', placeholder: 'e.g. 45 L, 2.4 Cr, 4500000' },
    { name: 'deadline', label: 'Deadline (IST)', type: 'datetime', required: true },
    { name: 'status', label: 'Action status', type: 'select', options: TENDER_STATUSES },
    { name: 'referenceNo', label: 'Reference no.', type: 'text' },
    { name: 'dpiitExemption', label: 'DPIIT/Startup exemption', type: 'dpiit' },
    { name: 'primeContractorMatch', label: 'Prime contractor match', type: 'bool' },
    { name: 'primeContractors', label: 'Likely prime contractors', type: 'text', wide: true },
    { name: 'url', label: 'Portal link', type: 'url', wide: true, placeholder: 'https://' },
    { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
  ],
  leads: [
    { name: 'company', label: 'Company name', type: 'text', required: true, wide: true },
    { name: 'city', label: 'City', type: 'select', options: CITIES, required: true },
    { name: 'signalType', label: 'Signal type', type: 'select', options: SIGNAL_TYPES, required: true },
    { name: 'signalDetail', label: 'Signal detail', type: 'text', wide: true, placeholder: 'e.g. Posted 2 SRE roles on Naukri' },
    { name: 'contactName', label: 'Decision maker', type: 'text' },
    { name: 'contactRole', label: 'Role', type: 'text' },
    { name: 'contactEmail', label: 'Email', type: 'email' },
    { name: 'contactPhone', label: 'Phone', type: 'tel' },
    { name: 'contactLinkedIn', label: 'LinkedIn URL', type: 'url', wide: true, placeholder: 'https://' },
    { name: 'priorityScore', label: 'Priority score (0–100)', type: 'number', required: true },
    { name: 'outreachStatus', label: 'Outreach status', type: 'select', options: OUTREACH_STATUSES },
    { name: 'meetingAt', label: 'Meeting (IST)', type: 'datetime' },
    { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
  ],
  events: [
    { name: 'name', label: 'Event name', type: 'text', required: true, wide: true },
    { name: 'date', label: 'Date (IST)', type: 'datetime', required: true },
    { name: 'endDate', label: 'End date (IST)', type: 'datetime' },
    { name: 'location', label: 'Location', type: 'text', required: true, wide: true },
    { name: 'organizer', label: 'Organizer', type: 'text' },
    { name: 'url', label: 'Event link', type: 'url', placeholder: 'https://' },
    { name: 'targetAudience', label: 'Target audience', type: 'text', required: true, wide: true },
    { name: 'attending', label: 'Attending', type: 'bool' },
    { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
  ],
}

export const labelFor = (feed: Feed, field: string) => FIELDS[feed].find((f) => f.name === field)?.label ?? field

/** Swaps the leading field name of a validation reason for its human label. */
export const humanReason = (feed: Feed, reason: string) => {
  const field = reason.split(' ')[0]
  return reason.replace(field, labelFor(feed, field))
}
