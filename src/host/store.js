/**
 * Weekly journal storage: one JSON document holding at most
 * `retentionWeeks` notes (the current week and the previous one by default).
 * Writes are serialized and replaced atomically.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dateKey, isMonday, parseKey, shiftWeeks, weekRange } from './week.js'

const VERSION = 1
const MAX_ITEMS = 200
const MAX_TEXT = 5000
const MAX_TITLE = 200
const MAX_BYTES = 512 * 1024
const ITEM_ID_RE = /^it_[A-Za-z0-9]{6,}$/

/**
 * Create one note object for a Monday key.
 * @param {string} startKey - the Monday key.
 * @param {string} stamp - ISO timestamp.
 * @returns {object} the note.
 */
function makeNote(startKey, stamp) {
  const start = parseKey(startKey)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
  return {
    id: startKey,
    weekStart: startKey,
    weekEnd: dateKey(end),
    title: '',
    items: [],
    createdAt: stamp,
    updatedAt: stamp,
  }
}

/**
 * Validate and normalize one stored item.
 * @param {unknown} value - the stored value.
 * @param {string} stamp - fallback timestamp.
 * @returns {object | null} the normalized item.
 */
function normalizeItem(value, stamp) {
  if (value === null || typeof value !== 'object') return null
  const id = typeof value.id === 'string' && ITEM_ID_RE.test(value.id) ? value.id : `it_${Math.random().toString(36).slice(2, 12)}`
  return {
    id,
    text: typeof value.text === 'string' ? value.text.slice(0, MAX_TEXT) : '',
    done: value.done === true,
    doneAt: typeof value.doneAt === 'string' ? value.doneAt : null,
    taskId: typeof value.taskId === 'string' && value.taskId !== '' ? value.taskId : null,
    taskSummary: typeof value.taskSummary === 'string' && value.taskSummary !== '' ? value.taskSummary : null,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : stamp,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : stamp,
  }
}

/**
 * Validate and normalize one stored note.
 * @param {unknown} value - the stored value.
 * @returns {object | null} the normalized note.
 */
function normalizeNote(value) {
  if (value === null || typeof value !== 'object') return null
  const startKey = typeof value.weekStart === 'string' ? value.weekStart : value.id
  if (!isMonday(startKey) || value.id !== startKey) return null
  const start = parseKey(startKey)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
  const stamp = new Date().toISOString()
  const items = Array.isArray(value.items)
    ? value.items.map(item => normalizeItem(item, stamp)).filter(Boolean).slice(0, MAX_ITEMS)
    : []
  return {
    id: startKey,
    weekStart: startKey,
    weekEnd: typeof value.weekEnd === 'string' ? value.weekEnd : dateKey(end),
    title: typeof value.title === 'string' ? value.title.slice(0, MAX_TITLE) : '',
    items,
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : stamp,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : stamp,
  }
}

/**
 * Build the journal store bound to one home directory.
 * @param {{ home: string, retentionWeeks?: number, logger?: { warn: Function } }} options - store options.
 * @returns {object} the store API.
 */
export function createStore({ home, retentionWeeks = 2, logger }) {
  const keep = Math.max(2, Number.isInteger(retentionWeeks) ? retentionWeeks : 2)
  const dir = join(home, 'storages', 'weekly-journal')
  const file = join(dir, 'notes.json')
  /** @type {{ version: number, updatedAt: string, notes: Record<string, object> } | null} */
  let doc = null
  let chain = Promise.resolve()

  /**
   * Run one operation after every previously queued operation settles.
   * @template T
   * @param {() => Promise<T>} task - the operation.
   * @returns {Promise<T>} the operation result.
   */
  function queue(task) {
    const next = chain.then(task, task)
    chain = next.then(() => undefined, () => undefined)
    return next
  }

  /**
   * Load the document once, recovering from an unreadable file.
   * @returns {Promise<object>} the document.
   */
  async function load() {
    if (doc !== null) return doc
    const stamp = new Date().toISOString()
    try {
      const raw = await readFile(file, 'utf8')
      const parsed = JSON.parse(raw)
      if (parsed === null || typeof parsed !== 'object' || parsed.version !== VERSION || parsed.notes === null || typeof parsed.notes !== 'object') {
        throw new Error('unsupported-shape')
      }
      const notes = {}
      for (const [key, value] of Object.entries(parsed.notes)) {
        const note = normalizeNote(value)
        if (note !== null && note.id === key) notes[key] = note
      }
      doc = { version: VERSION, updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : stamp, notes }
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'ENOENT') {
        doc = { version: VERSION, updatedAt: stamp, notes: {} }
        return doc
      }
      doc = { version: VERSION, updatedAt: stamp, notes: {} }
      try {
        await rename(file, file.replace(/notes\.json$/, `notes.corrupt-${Date.now()}.json`))
      } catch {
        /* nothing to preserve */
      }
      logger?.warn?.(`weekly-journal: notes.json could not be read; starting empty (${error?.message ?? error})`)
    }
    return doc
  }

  /**
   * Write the whole document atomically.
   * @returns {Promise<void>} resolution after the rename.
   */
  async function persist() {
    doc.updatedAt = new Date().toISOString()
    const body = JSON.stringify(doc, null, 2)
    if (Buffer.byteLength(body, 'utf8') > MAX_BYTES) {
      const error = new Error('journal exceeds the storage limit')
      error.code = 'too-large'
      throw error
    }
    await mkdir(dir, { recursive: true })
    const tmp = `${file}.tmp`
    await writeFile(tmp, body, 'utf8')
    await rename(tmp, file)
  }

  /**
   * Drop notes older than the retained window.
   * @param {string} currentStart - the current Monday key.
   * @returns {boolean} whether anything was removed.
   */
  function retain(currentStart) {
    const cutoff = shiftWeeks(currentStart, -(keep - 1))
    let changed = false
    for (const key of Object.keys(doc.notes)) {
      if (key < cutoff) {
        delete doc.notes[key]
        changed = true
      }
    }
    return changed
  }

  /**
   * Read the two visible notes, applying retention.
   * @param {Date} [now] - the reference time.
   * @returns {Promise<{ current: object | null, previous: object | null }>} the visible notes.
   */
  function read(now = new Date()) {
    return queue(async () => {
      await load()
      const { start } = weekRange(now)
      if (retain(start)) await persist()
      return { current: doc.notes[start] ?? null, previous: doc.notes[shiftWeeks(start, -1)] ?? null }
    })
  }

  /**
   * Full snapshot for the list route.
   * @returns {Promise<object>} the snapshot.
   */
  function snapshot() {
    return queue(async () => {
      await load()
      const { start } = weekRange(new Date())
      if (retain(start)) await persist()
      return {
        version: VERSION,
        updatedAt: doc.updatedAt,
        current: doc.notes[start] ?? null,
        previous: doc.notes[shiftWeeks(start, -1)] ?? null,
      }
    })
  }

  /**
   * Ensure the current week's note exists, then return both visible notes.
   * @returns {Promise<{ current: object, previous: object | null, created: boolean }>} the result.
   */
  function ensure() {
    return queue(async () => {
      await load()
      const { start } = weekRange(new Date())
      let changed = retain(start)
      let created = false
      if (doc.notes[start] === undefined) {
        const stamp = new Date().toISOString()
        doc.notes[start] = makeNote(start, stamp)
        created = true
        changed = true
      }
      if (changed) await persist()
      return { current: doc.notes[start], previous: doc.notes[shiftWeeks(start, -1)] ?? null, created }
    })
  }

  /**
   * Save one note with optimistic concurrency.
   * @param {object} input - `noteId`, `baseUpdatedAt`, `title`, `items`.
   * @returns {Promise<object>} `{ ok: true, note }` or `{ ok: false, code, note }`.
   */
  function save(input) {
    return queue(async () => {
      await load()
      const noteId = typeof input?.noteId === 'string' ? input.noteId : ''
      if (!isMonday(noteId)) return { ok: false, code: 'invalid-request' }
      const title = typeof input.title === 'string' ? input.title : ''
      if (title.length > MAX_TITLE) return { ok: false, code: 'invalid-item' }
      if (!Array.isArray(input.items) || input.items.length > MAX_ITEMS) return { ok: false, code: 'invalid-item' }
      const stamp = new Date().toISOString()
      const items = []
      for (const raw of input.items) {
        if (raw === null || typeof raw !== 'object') return { ok: false, code: 'invalid-item' }
        const text = typeof raw.text === 'string' ? raw.text : ''
        if (text.length > MAX_TEXT) return { ok: false, code: 'invalid-item' }
        const normalized = normalizeItem(
          {
            ...raw,
            text,
            done: raw.done === true,
            doneAt: raw.done === true ? (typeof raw.doneAt === 'string' ? raw.doneAt : stamp) : null,
          },
          stamp,
        )
        items.push(normalized)
      }
      const existing = doc.notes[noteId]
      const base = input.baseUpdatedAt === undefined ? null : input.baseUpdatedAt
      if (existing !== undefined) {
        if (base !== existing.updatedAt) return { ok: false, code: 'conflict', note: existing }
      } else if (base !== null) {
        return { ok: false, code: 'conflict', note: null }
      }
      const note = existing === undefined
        ? { ...makeNote(noteId, stamp), title, items, updatedAt: stamp }
        : { ...existing, title, items, updatedAt: stamp }
      doc.notes[noteId] = note
      await persist()
      return { ok: true, note }
    })
  }

  /**
   * Record a created automation task on one item.
   * @param {{ noteId: string, itemId: string, taskId: string | null, taskSummary: string | null }} input - the annotation.
   * @returns {Promise<object | null>} the updated note, or null when it is gone.
   */
  function attachTask(input) {
    return queue(async () => {
      await load()
      const note = doc.notes[input?.noteId]
      if (note === undefined) return null
      const item = note.items.find(entry => entry.id === input.itemId)
      if (item === undefined) return null
      const stamp = new Date().toISOString()
      item.taskId = typeof input.taskId === 'string' && input.taskId !== '' ? input.taskId : null
      item.taskSummary = typeof input.taskSummary === 'string' && input.taskSummary !== '' ? input.taskSummary : null
      item.updatedAt = stamp
      note.updatedAt = stamp
      await persist()
      return note
    })
  }

  return { snapshot, read, ensure, save, attachTask, file }
}
