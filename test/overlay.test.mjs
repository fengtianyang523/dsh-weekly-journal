import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createOverlay, unfinishedItems } from '../src/host/overlay.js'

const home = await mkdtemp(join(tmpdir(), 'wj-overlay-'))
const spawned = []
let killed = 0

const fakeChild = {
  on() { return this },
  kill() { killed += 1 },
}

const fakeSpawn = (command, args) => {
  spawned.push({ command, args })
  return fakeChild
}

assert.deepEqual(unfinishedItems(null), [])
assert.deepEqual(
  unfinishedItems({
    items: [
      { text: 'one', done: false },
      { text: 'two', done: true },
      { text: '   ', done: false },
      { text: 'three', done: false },
    ],
  }),
  ['one', 'three'],
)

const overlay = createOverlay({ home, scriptPath: 'C:/x/overlay.ps1', spawnProcess: fakeSpawn })

const statePath = join(home, 'storages', 'weekly-journal', 'overlay.json')

await overlay.syncItems(['a', 'b'])
let state = JSON.parse(await readFile(statePath, 'utf8'))
assert.deepEqual(state.items, [{ text: 'a' }, { text: 'b' }])
assert.equal(state.enabled, false)
assert.equal(spawned.length, 0, 'the helper stays down while the switch is off')

const on = await overlay.setEnabled(true)
assert.equal(on.enabled, true)
assert.equal(spawned.length, 1)
assert.equal(spawned[0].command, 'powershell.exe')
assert.ok(spawned[0].args.includes('-DataHome'))
assert.ok(spawned[0].args.includes(home))

// The tray writes the file, so a later item sync must not flip the switch back.
await overlay.syncItems(['a', 'b', 'c'])
state = JSON.parse(await readFile(statePath, 'utf8'))
assert.deepEqual(state.items, [{ text: 'a' }, { text: 'b' }, { text: 'c' }])
assert.equal(state.enabled, true)

await overlay.setEnabled(false)
state = JSON.parse(await readFile(statePath, 'utf8'))
assert.equal(state.enabled, false)
assert.equal(killed, 0, 'turning the widget off keeps the tray alive')

overlay.dispose()
assert.equal(killed, 1)

await rm(home, { recursive: true, force: true })
console.log('overlay checks passed')
