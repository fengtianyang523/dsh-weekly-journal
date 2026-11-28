import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dateKey, isMonday, parseKey, shiftWeeks, startOfWeek, weekRange } from '../src/host/week.js'
import { createStore } from '../src/host/store.js'

/**
 * Run one named check.
 * @param {string} name - the label.
 * @param {Function} fn - the body.
 */
async function test(name, fn) {
  try {
    await fn()
    console.log(`ok   ${name}`)
  } catch (error) {
    console.log(`FAIL ${name}`)
    throw error
  }
}

await test('monday of a sunday', () => {
  assert.equal(dateKey(startOfWeek(new Date(2026, 10, 29))), '2026-11-23')
})

await test('monday stays monday', () => {
  assert.equal(dateKey(startOfWeek(new Date(2026, 10, 30))), '2026-11-30')
})

await test('cross-year week start', () => {
  assert.equal(weekRange(new Date(2026, 0, 1)).start, '2025-12-29')
})

await test('next cross-year week start', () => {
  assert.equal(weekRange(new Date(2027, 0, 1)).start, '2026-12-28')
})

await test('leap-year week start', () => {
  assert.equal(weekRange(new Date(2024, 11, 30)).start, '2024-12-30')
})

await test('week end is sunday', () => {
  assert.equal(weekRange(new Date(2026, 10, 23)).end, '2026-11-29')
})

await test('key helpers', () => {
  assert.equal(isMonday('2026-11-23'), true)
  assert.equal(isMonday('2026-11-24'), false)
  assert.equal(shiftWeeks('2026-11-23', -1), '2026-11-16')
  assert.equal(shiftWeeks('2026-12-28', 1), '2027-01-04')
  assert.equal(parseKey('nope'), null)
})

const home = await mkdtemp(join(tmpdir(), 'wj-test-'))

await test('ensure creates only the current week', async () => {
  const store = createStore({ home })
  const result = await store.ensure()
  const week = weekRange(new Date())
  assert.equal(result.created, true)
  assert.equal(result.current.id, week.start)
  assert.equal(result.previous, null)
})

await test('save + conflict', async () => {
  const store = createStore({ home })
  const first = await store.ensure()
  const saved = await store.save({
    noteId: first.current.id,
    baseUpdatedAt: first.current.updatedAt,
    title: 'hello',
    items: [{ id: 'it_abcdef1234', text: 'one', done: false }],
  })
  assert.equal(saved.ok, true)
  assert.equal(saved.note.items.length, 1)
  const stale = await store.save({
    noteId: first.current.id,
    baseUpdatedAt: first.current.updatedAt,
    title: 'stale',
    items: [],
  })
  assert.equal(stale.ok, false)
  assert.equal(stale.code, 'conflict')
})

await test('retention keeps two weeks', async () => {
  const store = createStore({ home })
  const week = weekRange(new Date())
  const older = shiftWeeks(week.start, -2)
  // Seed three weeks straight into the document.
  const ensured = await store.ensure()
  await store.save({
    noteId: older,
    baseUpdatedAt: null,
    title: 'old',
    items: [],
  })
  await store.save({
    noteId: shiftWeeks(week.start, -1),
    baseUpdatedAt: null,
    title: 'last',
    items: [],
  })
  const snapshot = await store.snapshot()
  assert.equal(snapshot.current.id, ensured.current.id)
  assert.equal(snapshot.previous.title, 'last')
  const raw = JSON.parse(await readFile(join(home, 'storages', 'weekly-journal', 'notes.json'), 'utf8'))
  assert.deepEqual(Object.keys(raw.notes).sort(), [shiftWeeks(week.start, -1), week.start].sort())
})

await test('clear keeps title', async () => {
  const store = createStore({ home })
  const ensured = await store.ensure()
  const saved = await store.save({
    noteId: ensured.current.id,
    baseUpdatedAt: ensured.current.updatedAt,
    title: 'keep me',
    items: [{ id: 'it_zzzz111111', text: 'x', done: true }],
  })
  const cleared = await store.save({
    noteId: saved.note.id,
    baseUpdatedAt: saved.note.updatedAt,
    title: saved.note.title,
    items: [],
  })
  assert.equal(cleared.ok, true)
  assert.equal(cleared.note.title, 'keep me')
  assert.equal(cleared.note.items.length, 0)
})

await test('corrupt file is preserved', async () => {
  const brokenHome = await mkdtemp(join(tmpdir(), 'wj-broken-'))
  const store = createStore({ home: brokenHome })
  await store.ensure()
  const file = join(brokenHome, 'storages', 'weekly-journal', 'notes.json')
  const { writeFile } = await import('node:fs/promises')
  await writeFile(file, '{ not json', 'utf8')
  const fresh = createStore({ home: brokenHome })
  const result = await fresh.ensure()
  assert.equal(result.current.id, weekRange(new Date()).start)
  const files = await (await import('node:fs/promises')).readdir(join(brokenHome, 'storages', 'weekly-journal'))
  assert.equal(files.some(name => name.startsWith('notes.corrupt-')), true)
  await rm(brokenHome, { recursive: true, force: true })
})

await rm(home, { recursive: true, force: true })
console.log('all checks passed')
