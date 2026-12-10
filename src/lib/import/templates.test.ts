import { TEMPLATES } from './templates'
import { parseFile } from './parse'
import { normalizeRow } from './normalize'

test.each([
  ['tenders.csv', TEMPLATES.tendersCsv],
  ['leads.csv', TEMPLATES.leadsCsv],
  ['events.csv', TEMPLATES.eventsCsv],
  ['example.json', TEMPLATES.exampleJson],
])('template %s parses and every row is valid', (name, text) => {
  for (const b of parseFile(name, text)) {
    expect(b.feed).not.toBeNull()
    expect(b.rows.length).toBeGreaterThan(0)
    for (const [i, r] of b.rows.entries()) expect(normalizeRow(b.feed!, r, i + 2)).toMatchObject({ ok: true })
  }
})
