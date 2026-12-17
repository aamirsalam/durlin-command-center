import { cditTenders, itMissionTenders, relevant, openLongEnough, domainFor } from './parse.ts'

describe('relevant', () => {
  it.each([
    'AMC of Moodle', 'Redesigning and Maintenance of Official Website', 'Maintenance of Web based Gate pass Application software',
    'Hiring of Agency for IT Projects- Milestone basis', 'Managed Services For Cloud - Cloud Migration Services',
    'Artificial intelligence, Machine Learning, and Deep Learning as a Service - Chatbots/Conversational Agents',
    'Hiring of Professionals for Application Development and Maintenance',
    'Manpower Outsourcing Services - Fixed Remuneration - System Administrator', 'IT Facility Management Services',
    'Annual maintenance of servers and data backup', 'Maintenance of Koha library software', 'DSpace institutional repository',
    'Data digitisation of land records', 'Email migration to Google Workspace', 'Website hosting services',
  ])('keeps %s', (t) => expect(relevant(t, true)).toBe(true))
  it.each([
    'AMC of Integrated Security and Surveillance System - Hardware, Software', 'Custom Bid for Services - HIRING OF MOBILE CRANE',
    'Repair and Overhauling Service - FITMENT OF DASHBOARD CAMERA IN VEHICLES',
    'Manpower Outsourcing Services - Fixed Remuneration - Security Guard', 'Facility Management Services - Housekeeping and cleaning',
    'AMC of UPS with battery backup', 'Hiring of DG set for power backup',
    'Call Centre Service - Cloud based call center solution', 'Software Support Services 2.0 - SPSS Software; OEM approved service provider',
    'Cloud Services from Meity Empaneled Cloud Service Provider', 'Supply, installation and commissioning of Network Active components',
  ])('drops %s', (t) => expect(relevant(t, true)).toBe(false))
  it('drops goods that only mention software', () => {
    expect(relevant('White Phenyl,Broom,'.repeat(20) + 'web portal', false)).toBe(false)
    expect(relevant('Rack Server,Website Compatibility', false)).toBe(false)
    expect(relevant('website development services', false)).toBe(true)
  })
})

describe('department pages', () => {
  it('reads several C-DIT notices from one table row', () => {
    const html = `<tr><td>10-12-2026</td><td><strong>Notice-1</strong><br />Tender Id : 2026_CDIT_892330_1<br />Tender Reference No : CDIT/11/PF/T892A dtd 25.11.2026<br />
      Scope of Work : <strong>&#8220;Supply of Digital Camera &#8220;</strong>Last date for online submission of bids: <strong>14.12.2026, 3.00 PM</strong><br />Bid opening Date: 15.12.2026
      <p><strong>Notice-2</strong><br />Tender Id : 2026_CDIT_892346_1<br />Scope of Work : <strong>&#8221;Development of web portal &#8220;</strong> Last date for online submission of bids: <strong>04.01.2027, 11.30 AM</strong></p></td>
      <td>14.12.2026</td><td><a href="https://cdit.kerala.gov.in/a.pdf">Details</a></td></tr>`
    expect(cditTenders(html)).toEqual([
      { ref: '2026_CDIT_892330_1', title: 'Supply of Digital Camera', deadline: '2026-12-14T15:00:00+05:30', url: 'https://cdit.kerala.gov.in/a.pdf' },
      { ref: '2026_CDIT_892346_1', title: 'Development of web portal', deadline: '2027-01-04T11:30:00+05:30', url: 'https://cdit.kerala.gov.in/a.pdf' },
    ])
  })
  it('reads a single C-DIT tender', () => {
    const html = `<tr><td>09-12-2026</td><td>Tender No. C-DIT/12/COE/T908 Dated: 09.12.2026<br />Description: <strong>&#8221; Network components &#8220;</strong><br />
      The last date for receipt of tenders will be on <strong>19.12.2026, 03.00 PM</strong></td><td></td><td></td></tr>`
    expect(cditTenders(html)).toEqual([{ ref: 'C-DIT/12/COE/T908', title: 'Network components', deadline: '2026-12-19T15:00:00+05:30', url: 'https://cdit.kerala.gov.in/tender/' }])
  })
  it('reads the IT Mission table', () => {
    const html = `<tr><td class="views-field views-field-title"><a href="/index.php/tenders/x" hreflang="en">Quotation for web &amp; app</a> </td><td><time datetime="2026-12-03T12:00:00Z">03-12-2026</time></td></tr>`
    expect(itMissionTenders(html)).toEqual([{ ref: 'KSITM:/index.php/tenders/x', title: 'Quotation for web & app', deadline: '2026-12-03', url: 'https://itmission.kerala.gov.in/index.php/tenders/x' }])
  })
})

it('needs more than 3 days before the deadline', () => {
  const now = new Date('2026-12-16T00:00:00Z')
  expect(openLongEnough('2026-12-18T17:00:00+05:30', now)).toBe(false)
  expect(openLongEnough('2026-12-21T17:00:00+05:30', now)).toBe(true)
  expect(openLongEnough('not a date', now)).toBe(false)
})

it('picks a dashboard domain', () => {
  expect(domainFor('Chatbots')).toBe('AI Automation')
  expect(domainFor('Cloud migration')).toBe('DevOps/Cloud Infrastructure')
  expect(domainFor('Power BI dashboard')).toBe('BI Dashboards')
  expect(domainFor('AMC of Moodle')).toBe('Application Maintenance')
  expect(domainFor('Manpower Outsourcing Services - System Administrator')).toBe('IT Manpower')
  expect(domainFor('Hiring of Professionals for Application Development')).toBe('IT Manpower')
  expect(domainFor('Redesigning and Maintenance of Official Website')).toBe('Website & Hosting')
  expect(domainFor('Annual maintenance of servers and data backup')).toBe('IT Operations & Support')
  expect(domainFor('Maintenance of Koha library software')).toBe('Application Maintenance')
})
