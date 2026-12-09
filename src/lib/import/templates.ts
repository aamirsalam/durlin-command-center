// Import contract for research scripts (spec §8). Canonical keys; dates day-first or ISO, IST if no offset.
const tendersCsv = [
  'title,authority,portal,domain,estimatedValue,deadline,dpiitExemption,primeContractorMatch,primeContractors,referenceNo,url,status,notes',
  '"Annual maintenance of district portal",KSITM,Kerala e-Tenders,Application Maintenance,45 L,15/01/2027 15:00,Yes,Yes,"Keltron",KSITM/2027/AMS/01,https://etenders.kerala.gov.in/,New,',
].join('\n')

const leadsCsv = [
  'company,city,signalType,signalDetail,contactName,contactRole,contactEmail,contactPhone,contactLinkedIn,priorityScore,outreachStatus,notes',
  'Example Traders Pvt Ltd,Kochi,ERP Migration (Tally/Odoo),"Hiring an Odoo consultant",Priya Nair,CFO,priya@example.com,,,70,Not Contacted,',
].join('\n')

const eventsCsv = [
  'name,date,endDate,location,organizer,targetAudience,url,checklist,attending,notes',
  'KSUM Startup Mixer,20/01/2027 17:00,,"Kalamassery, Kochi",Kerala Startup Mission,"Founders, enterprise buyers",,Research attendee list|Prepare 30-sec pitch,No,',
].join('\n')

const exampleJson = JSON.stringify(
  {
    tenders: [{ title: 'Annual maintenance of district portal', authority: 'KSITM', portal: 'Kerala e-Tenders', domain: 'Application Maintenance', estimatedValue: 4500000, deadline: '2027-01-15T15:00', dpiitExemption: true, primeContractorMatch: true, referenceNo: 'KSITM/2027/AMS/01' }],
    leads: [{ company: 'Example Traders Pvt Ltd', city: 'Kochi', signalType: 'ERP Migration (Tally/Odoo)', contactName: 'Priya Nair', priorityScore: 70 }],
    events: [{ name: 'KSUM Startup Mixer', date: '2027-01-20T17:00', location: 'Kalamassery, Kochi', targetAudience: 'Founders, enterprise buyers', checklist: ['Research attendee list', 'Prepare 30-sec pitch'] }],
  },
  null,
  2,
)

export const TEMPLATES = { tendersCsv, leadsCsv, eventsCsv, exampleJson }
