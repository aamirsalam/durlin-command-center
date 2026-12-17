import { exportJson, exportFilename } from './download'
import { buildSampleData } from '../test/sampleData'
import { emptyStore } from './storage'
import { parseFile } from './import/parse'
import { normalizeRow } from './import/normalize'
import { mergeImport } from './import/merge'

const now = new Date('2026-12-10T20:00:00Z')

test('export then import onto empty data restores every record exactly', () => {
  const store = buildSampleData(now)
  const batches = parseFile('backup.json', exportJson(store)).map((b) => ({
    feed: b.feed!,
    items: b.rows.map((r, i) => normalizeRow(b.feed!, r, i + 1)),
  }))
  const { store: restored, report } = mergeImport(emptyStore(), batches, now)
  expect(report.tenders.invalid).toEqual([])
  expect(restored.tenders).toEqual(store.tenders)
  expect(restored.leads).toEqual(store.leads)
  expect(restored.events).toEqual(store.events)
})

test('export filename uses the IST date', () => {
  expect(exportFilename(now)).toBe('durlin-command-center-2026-12-11.json')
})
