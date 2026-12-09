import { parseFile } from './parse'

test('Excel-saved CSV: BOM, CRLF, quoted commas, human headers', () => {
  const csv = '﻿Tender Title,Issuing Authority,Portal,Domain,Deadline\r\n"AMS, e-District",KSITM,gem,BI Dashboards,15/12/2026\r\n'
  const [b] = parseFile('t.csv', csv)
  expect(b.feed).toBe('tenders')
  expect(b.rows[0]).toMatchObject({ title: 'AMS, e-District', authority: 'KSITM', portal: 'gem', deadline: '15/12/2026' })
})

test('CSV feed detection', () => {
  expect(parseFile('l.csv', 'company,city,signalType\nA,Kochi,Other\n')[0].feed).toBe('leads')
  expect(parseFile('e.csv', 'Event Name,Location,Date\nX,Kochi,1/1/2027\n')[0].feed).toBe('events')
  expect(parseFile('x.csv', 'foo,bar\n1,2\n')[0].feed).toBeNull()
})

test('JSON yields one batch per present feed key', () => {
  const batches = parseFile('d.json', JSON.stringify({ tenders: [{ title: 'a' }], events: [{ name: 'b' }] }))
  expect(batches.map((b) => b.feed)).toEqual(['tenders', 'events'])
  expect(batches[0].rows[0]).toEqual({ title: 'a' })
})

test('invalid JSON gives a batch with an error', () => {
  const [b] = parseFile('d.json', '{nope')
  expect(b.error).toBeTruthy()
  expect(b.rows).toEqual([])
})

test('JSON with none of the feed keys gives an error', () => {
  expect(parseFile('d.json', '{"foo":[]}')[0].error).toBeTruthy()
})
