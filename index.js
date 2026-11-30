/**
 * Host half of the weekly journal: two JSON routes over one notes document,
 * plus the Schedule hand-off used by the entry menu.
 */
import { fileURLToPath } from 'node:url'
import { createStore } from './src/host/store.js'
import { createOverlay, unfinishedItems } from './src/host/overlay.js'

/** Required Host services. */
export const inject = ['connection']

const DEFAULTS = {
  retentionWeeks: 2,
  scheduleEnabled: true,
}

/**
 * Build a JSON response.
 * @param {object} payload - the body.
 * @param {number} [status] - the status code.
 * @returns {Response} the response.
 */
function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Read and parse one JSON request body.
 * @param {Request} request - the incoming request.
 * @returns {Promise<{ body?: any, error?: Response }>} the body or an error response.
 */
async function readJson(request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') {
    return { error: json({ code: 'invalid-request', message: 'Expected application/json.' }, 415) }
  }
  let raw
  try {
    raw = await request.text()
  } catch {
    return { error: json({ code: 'invalid-request', message: 'Unreadable body.' }, 400) }
  }
  if (raw.length > 128 * 1024) {
    return { error: json({ code: 'too-large', message: 'Request body is too large.' }, 413) }
  }
  try {
    return { body: JSON.parse(raw) }
  } catch {
    return { error: json({ code: 'invalid-request', message: 'Malformed JSON.' }, 400) }
  }
}

/**
 * Host plugin entry.
 * @param {any} ctx - the plugin context.
 * @param {object} [config] - the row configuration.
 */
export function apply(ctx, config = {}) {
  const options = { ...DEFAULTS, ...config }
  const home = process.env.DSH_HOME
  if (typeof home !== 'string' || home.trim() === '') {
    ctx.logger.warn('weekly-journal: DSH_HOME is unset; the journal cannot store data')
    return
  }

  const store = createStore({
    home,
    retentionWeeks: options.retentionWeeks,
    logger: ctx.logger,
  })

  const overlay = createOverlay({
    home,
    logger: ctx.logger,
    scriptPath: fileURLToPath(new URL('./overlay/overlay.ps1', import.meta.url)),
  })
  ctx.effect(() => () => overlay.dispose(), 'weekly-journal: desktop overlay')

  /**
   * Keep the desktop overlay in step with the current week.
   * @param {object | null} note - the current week's note.
   */
  function syncOverlay(note) {
    void overlay.syncItems(unfinishedItems(note))
  }

  void (async () => {
    try {
      const { current } = await store.read()
      syncOverlay(current)
      const state = await overlay.readState()
      if (state.enabled) await overlay.setEnabled(true)
    } catch {
      /* the overlay waits for the first successful read */
    }
  })()

  /**
   * Map a thrown storage error onto a JSON failure.
   * @param {unknown} error - the thrown value.
   * @returns {Response} the failure response.
   */
  function failure(error) {
    const code = error !== null && typeof error === 'object' && typeof error.code === 'string' ? error.code : 'storage-failed'
    if (code === 'invalid-item' || code === 'invalid-request') {
      return json({ code, message: 'The request was rejected.' }, 400)
    }
    if (code === 'too-large') {
      return json({ code, message: 'The journal is too large to save.' }, 413)
    }
    ctx.logger.warn(`weekly-journal: notes request failed (${code})`)
    return json({ code: 'storage-failed', message: 'The journal could not be stored.' }, 500)
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/weekly-journal/notes',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      try {
        if (request.method === 'GET') return json(await store.snapshot())
        const parsed = await readJson(request)
        if (parsed.error !== undefined) return parsed.error
        const body = parsed.body ?? {}
        const op = typeof body.op === 'string' ? body.op : ''
        if (op === 'ensureWeek') {
          const ensured = await store.ensure()
          syncOverlay(ensured.current)
          return json(ensured)
        }
        if (op === 'save' || op === 'clear') {
          const input = op === 'clear' ? { ...body, items: [] } : body
          const result = await store.save(input)
          if (result.ok !== true) {
            if (result.code === 'conflict') {
              return json({ code: 'conflict', message: 'The note changed elsewhere.', note: result.note ?? null }, 409)
            }
            return json({ code: result.code ?? 'invalid-request', message: 'The request was rejected.' }, 400)
          }
          syncOverlay(result.note)
          return json(result)
        }
        return json({ code: 'invalid-request', message: 'Unknown operation.' }, 400)
      } catch (error) {
        return failure(error)
      }
    },
  }), 'weekly-journal: notes route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/weekly-journal/overlay',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      try {
        if (request.method === 'GET') {
          const enabled = await overlay.isEnabled()
          return json({ enabled, available: overlay.available })
        }
        const parsed = await readJson(request)
        if (parsed.error !== undefined) return parsed.error
        const state = await overlay.setEnabled(parsed.body?.enabled === true)
        return json(state)
      } catch (error) {
        return failure(error)
      }
    },
  }), 'weekly-journal: overlay route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/weekly-journal/schedule',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      try {
        const parsed = await readJson(request)
        if (parsed.error !== undefined) return parsed.error
        const body = parsed.body ?? {}
        if (options.scheduleEnabled === false) {
          return json({ code: 'schedule-unavailable', message: 'Automation tasks are disabled.' }, 503)
        }
        const schedule = ctx.get('schedule')
        if (schedule === undefined || schedule === null || typeof schedule.create !== 'function') {
          return json({ code: 'schedule-unavailable', message: 'Automation tasks are unavailable.' }, 503)
        }
        const title = typeof body.title === 'string' ? body.title.trim() : ''
        const prompt = typeof body.prompt === 'string' ? body.prompt : ''
        if (title === '' || prompt.trim() === '' || body.timing === undefined || body.timing === null) {
          return json({ code: 'invalid-request', message: 'Missing task fields.' }, 400)
        }
        let created
        try {
          created = await schedule.create({
            title: title.slice(0, 120),
            prompt,
            timing: body.timing,
            target: body.target ?? { kind: 'new_once' },
          })
        } catch (error) {
          const hostCode = typeof error?.code === 'string' ? error.code : 'unknown'
          const invalid = hostCode === 'schedule/input-invalid'
          return json(
            { code: invalid ? 'invalid-timing' : 'schedule-failed', hostCode, message: 'The task could not be created.' },
            invalid ? 400 : 502,
          )
        }
        const taskId = typeof created?.id === 'string'
          ? created.id
          : typeof created?.task?.id === 'string' ? created.task.id : null
        const taskSummary = typeof body.summary === 'string' ? body.summary : null
        const note = await store.attachTask({
          noteId: typeof body.noteId === 'string' ? body.noteId : '',
          itemId: typeof body.itemId === 'string' ? body.itemId : '',
          taskId,
          taskSummary,
        })
        return json({ taskId, taskSummary, note })
      } catch (error) {
        return failure(error)
      }
    },
  }), 'weekly-journal: schedule route')
}
