/**
 * Local-calendar week helpers. A week is Monday 00:00 through Sunday 23:59:59
 * in the host's time zone; no ISO week numbering is computed or stored.
 */

/**
 * Two-digit zero pad.
 * @param {number} value - the number.
 * @returns {string} the padded text.
 */
export function pad2(value) {
  return value < 10 ? `0${value}` : String(value)
}

/**
 * Format a local calendar date as `YYYY-MM-DD`.
 * @param {Date} date - the local date.
 * @returns {string} the date key.
 */
export function dateKey(date) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/**
 * Parse a `YYYY-MM-DD` key into a local-midnight Date.
 * @param {string} key - the date key.
 * @returns {Date | null} the local date, or null when the key is malformed.
 */
export function parseKey(key) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key ?? ''))
  if (match === null) return null
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * Monday of the local week containing `date`.
 * @param {Date} [date] - any local date; defaults to now.
 * @returns {Date} local midnight of that Monday.
 */
export function startOfWeek(date = new Date()) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const offset = (day.getDay() + 6) % 7
  day.setDate(day.getDate() - offset)
  return day
}

/**
 * The week containing `date`, as local date keys.
 * @param {Date} [date] - any local date; defaults to now.
 * @returns {{ start: string, end: string }} Monday and Sunday keys.
 */
export function weekRange(date = new Date()) {
  const start = startOfWeek(date)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
  return { start: dateKey(start), end: dateKey(end) }
}

/**
 * The Monday key `weeks` weeks after `startKey`.
 * @param {string} startKey - a Monday key.
 * @param {number} weeks - week offset; negative moves backward.
 * @returns {string} the resulting Monday key.
 */
export function shiftWeeks(startKey, weeks) {
  const date = parseKey(startKey)
  if (date === null) return startKey
  date.setDate(date.getDate() + weeks * 7)
  return dateKey(date)
}

/**
 * Whether `key` names a Monday.
 * @param {string} key - the date key.
 * @returns {boolean} true when the key parses and falls on Monday.
 */
export function isMonday(key) {
  const date = parseKey(key)
  return date !== null && date.getDay() === 1
}

/**
 * Short localized day label used by the client-provided deletion hint.
 * @param {string} key - the date key.
 * @returns {string} `YYYY-MM-DD`, unchanged.
 */
export function deletionKey(key) {
  return shiftWeeks(key, 1)
}
