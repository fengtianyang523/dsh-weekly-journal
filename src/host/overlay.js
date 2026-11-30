/**
 * Desktop overlay bridge for Windows.
 *
 * The desktop shell owns the app window and tray, and a profile plugin runs in
 * a separate Node process, so the floating widget is a small WPF helper that
 * this module starts and feeds. The JSON state file is the single source of
 * truth: both this module and the helper's tray menu read and write it.
 */
import { spawn as spawnChild } from 'node:child_process'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const MAX_ITEMS = 30
const MAX_TEXT = 200

/**
 * Pick the unfinished, non-empty entries of one note.
 * @param {object | null} note - the current week's note.
 * @returns {string[]} the entry texts.
 */
export function unfinishedItems(note) {
  if (note === null || note === undefined || !Array.isArray(note.items)) return []
  const out = []
  for (const item of note.items) {
    if (item === null || typeof item !== 'object' || item.done === true) continue
    const text = typeof item.text === 'string' ? item.text.trim() : ''
    if (text === '') continue
    out.push(text.slice(0, MAX_TEXT))
    if (out.length >= MAX_ITEMS) break
  }
  return out
}

/**
 * Create the overlay controller.
 * @param {object} options - home, logger, scriptPath, enabled, spawnProcess.
 * @returns {object} the controller.
 */
export function createOverlay({ home, logger, scriptPath, enabled = false, spawnProcess = spawnChild }) {
  const statePath = join(home, 'storages', 'weekly-journal', 'overlay.json')
  const available = process.platform === 'win32'
  /** @type {import('node:child_process').ChildProcess | null} */
  let child = null
  let items = []
  let wanted = enabled === true
  let disposed = false
  let attempts = 0

  /**
   * Read the shared state file.
   * @returns {Promise<{ enabled: boolean, items: string[] }>} the state.
   */
  async function readState() {
    try {
      const raw = await readFile(statePath, 'utf8')
      const parsed = JSON.parse(raw)
      const list = Array.isArray(parsed?.items)
        ? parsed.items
          .map(entry => (entry !== null && typeof entry === 'object' && typeof entry.text === 'string' ? entry.text : ''))
          .filter(text => text.trim() !== '')
        : []
      return { enabled: parsed?.enabled === true, items: list }
    } catch {
      return { enabled: false, items: [] }
    }
  }

  /**
   * Replace the shared state file atomically.
   * @param {{ enabled: boolean, items: string[] }} next - the next state.
   * @returns {Promise<void>} resolution after the rename.
   */
  async function writeState(next) {
    const payload = {
      enabled: next.enabled === true,
      updatedAt: new Date().toISOString(),
      items: next.items.map(text => ({ text })),
    }
    try {
      await mkdir(dirname(statePath), { recursive: true })
      const temp = `${statePath}.tmp`
      await writeFile(temp, JSON.stringify(payload, null, 2), 'utf8')
      await rename(temp, statePath)
    } catch (error) {
      logger?.warn?.(`weekly-journal: overlay state could not be written (${error?.message ?? error})`)
    }
  }

  /**
   * Start the helper if it is not running.
   * @returns {void}
   */
  function ensureProcess() {
    if (!available || disposed || child !== null) return
    try {
      child = spawnProcess('powershell.exe', [
        '-NoProfile',
        '-STA',
        '-ExecutionPolicy',
        'Bypass',
        '-WindowStyle',
        'Hidden',
        '-File',
        scriptPath,
        '-DataHome',
        home,
        '-ParentPid',
        String(process.pid),
      ], { windowsHide: true, stdio: 'ignore' })
      child?.on?.('exit', () => {
        child = null
        if (disposed || !wanted) return
        attempts += 1
        if (attempts > 3) {
          logger?.warn?.('weekly-journal: the desktop overlay stopped repeatedly; giving up until the plugin reloads')
          return
        }
        const timer = setTimeout(() => {
          if (!disposed && wanted) ensureProcess()
        }, 3000)
        timer.unref?.()
      })
    } catch (error) {
      child = null
      logger?.warn?.(`weekly-journal: the desktop overlay could not start (${error?.message ?? error})`)
    }
  }

  /**
   * Push the current week's unfinished entries to the helper.
   * @param {string[]} next - the entry texts.
   * @param {boolean} [force] - rewrite even when nothing changed.
   * @returns {Promise<void>} resolution after the write.
   */
  async function syncItems(next, force = false) {
    if (disposed) return
    const same = next.length === items.length && next.every((text, index) => text === items[index])
    if (same && !force) {
      if (wanted) ensureProcess()
      return
    }
    items = next
    const state = await readState()
    wanted = state.enabled
    await writeState({ enabled: state.enabled, items })
    if (state.enabled) ensureProcess()
  }

  /**
   * Read the effective switch, preferring the file the tray also writes.
   * @returns {Promise<boolean>} whether the overlay is on.
   */
  async function isEnabled() {
    const state = await readState()
    wanted = state.enabled
    if (state.items.length > 0 && items.length === 0) items = state.items
    return state.enabled
  }

  /**
   * Turn the overlay on or off and persist it.
   * @param {boolean} value - the next state.
   * @returns {Promise<{ enabled: boolean, available: boolean }>} the applied state.
   */
  async function setEnabled(value) {
    wanted = value === true
    attempts = 0
    const state = await readState()
    await writeState({ enabled: wanted, items })
    if (wanted) ensureProcess()
    return { enabled: wanted, available }
  }

  /**
   * Stop the helper and stop accepting updates.
   * @returns {void}
   */
  function dispose() {
    disposed = true
    wanted = false
    if (child !== null) {
      try {
        child.kill()
      } catch {
        /* already gone */
      }
      child = null
    }
  }

  return { available, syncItems, isEnabled, setEnabled, dispose, statePath, readState }
}
