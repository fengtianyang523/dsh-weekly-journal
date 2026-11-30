/**
 * Weekly journal — browser half.
 *
 * One page: this week's sheet (editable), the previous week folded and
 * read-only, and nothing older. Rendering is plain React.createElement so the
 * file ships without a build step.
 */
window.__ModuleLoader__.load({
  id: 'dsh-weekly-journal',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'weeklyJournal'
    const API_NOTES = '/api/weekly-journal/notes'
    const API_SCHEDULE = '/api/weekly-journal/schedule'
    const API_OVERLAY = '/api/weekly-journal/overlay'
    const PREV_KEY = 'dsh.weekly-journal.previousOpen'

    /* ------------------------------------------------------------------ */
    /* Copy                                                                */
    /* ------------------------------------------------------------------ */

    const zh = {
      panel: '周记',
      'page.title': '周记',
      'note.titlePlaceholder': '标题（可选）',
      'note.addItem': '新增序号',
      'note.saving': '正在保存…',
      'note.saved': '已保存',
      'note.saveFailed': '未保存',
      'note.retry': '重试',
      'note.conflict': '这张周记在别处被修改了。',
      'note.reload': '重新载入',
      'note.overwrite': '保留我的修改',
      'note.clear': '清空内容',
      'note.clearTitle': '清空这张周记的内容？',
      'note.clearBody': '全部序号会被删除，标题与日期保留。5 秒内可以撤销。',
      'note.clearConfirm': '清空',
      'note.cleared': '已清空',
      'note.undo': '撤销',
      'note.deleted': '已删除一条',
      'note.delete': '删除这一条',
      'note.toTask': '设为自动化任务',
      'note.taskExists': '已创建（重新创建…）',
      'note.taskHint': '已创建自动化任务，点击查看',
      'prev.label': '上一周',
      'prev.deletesOn': ' 自动删除',
      'search.placeholder': '搜索本周与上周',
      'search.thisWeek': '本周',
      'search.prevWeek': '上周',
      'search.none': '没有匹配的内容',
      'task.title': '设为自动化任务',
      'task.desc': '到点会把这条内容发到会话里，之后可在「自动化任务」修改。',
      'task.name': '任务名称',
      'task.prompt': '指令',
      'task.repeat': '重复',
      'task.time': '时间',
      'task.zone': '时区',
      'task.target': '会话',
      'task.newOnce': '新建（复用）',
      'task.newEach': '每次新建',
      'task.repeatDaily': '每天',
      'task.repeatWeekdays': '工作日',
      'task.repeatWeekly': '每周一',
      'task.repeatMonthly': '每月 1 日',
      'task.create': '创建任务',
      'task.creating': '创建中…',
      'task.created': '已创建自动化任务',
      'task.cancel': '取消',
      'error.load': '读取周记失败',
      'error.create': '无法创建本周周记',
      'error.later': '请到「自动化任务」查看',
      'error.retry': '重试',
      'offline': '离线，修改无法保存',
      'crash': '周记面板出错',
      'overlay.toggle': '桌面悬浮',
      'overlay.on': '关闭桌面悬浮',
      'overlay.off': '打开桌面悬浮',
      'overlay.failed': '无法切换桌面悬浮',
    }

    const en = {
      panel: 'Weekly journal',
      'page.title': 'Weekly journal',
      'note.titlePlaceholder': 'Title (optional)',
      'note.addItem': 'Add entry',
      'note.saving': 'Saving…',
      'note.saved': 'Saved',
      'note.saveFailed': 'Not saved',
      'note.retry': 'Retry',
      'note.conflict': 'This note changed elsewhere.',
      'note.reload': 'Reload',
      'note.overwrite': 'Keep mine',
      'note.clear': 'Clear content',
      'note.clearTitle': 'Clear this journal?',
      'note.clearBody': 'All entries are removed; the title and the date stay. You can undo for 5 seconds.',
      'note.clearConfirm': 'Clear',
      'note.cleared': 'Cleared',
      'note.undo': 'Undo',
      'note.deleted': 'Entry deleted',
      'note.delete': 'Delete entry',
      'note.toTask': 'Create automation task',
      'note.taskExists': 'Created (create again…)',
      'note.taskHint': 'Automation task created — open it',
      'prev.label': 'Previous week',
      'prev.deletesOn': ' deleted',
      'search.placeholder': 'Search this and last week',
      'search.thisWeek': 'This week',
      'search.prevWeek': 'Last week',
      'search.none': 'No matches',
      'task.title': 'Create automation task',
      'task.desc': 'The entry is sent to a conversation at the chosen time; edit it later in Automation tasks.',
      'task.name': 'Task name',
      'task.prompt': 'Instruction',
      'task.repeat': 'Repeat',
      'task.time': 'Time',
      'task.zone': 'Time zone',
      'task.target': 'Conversation',
      'task.newOnce': 'New (reused)',
      'task.newEach': 'New each run',
      'task.repeatDaily': 'Every day',
      'task.repeatWeekdays': 'Weekdays',
      'task.repeatWeekly': 'Every Monday',
      'task.repeatMonthly': 'Monthly, 1st',
      'task.create': 'Create task',
      'task.creating': 'Creating…',
      'task.created': 'Automation task created',
      'task.cancel': 'Cancel',
      'error.load': 'Could not load the journal',
      'error.create': "Could not create this week's journal",
      'error.later': 'Open Automation tasks to see it',
      'error.retry': 'Retry',
      'offline': 'Offline — changes cannot be saved',
      'crash': 'The journal panel failed',
      'overlay.toggle': 'Desktop overlay',
      'overlay.on': 'Turn the desktop overlay off',
      'overlay.off': 'Turn the desktop overlay on',
      'overlay.failed': 'Could not switch the desktop overlay',
    }

    /* ------------------------------------------------------------------ */
    /* Dates                                                               */
    /* ------------------------------------------------------------------ */

    /**
     * Zero-pad a number.
     * @param {number} value - the number.
     * @returns {string} the padded text.
     */
    function pad2(value) {
      return value < 10 ? `0${value}` : `${value}`
    }

    /**
     * Local date as `YYYY-MM-DD`.
     * @param {Date} date - the date.
     * @returns {string} the key.
     */
    function toKey(date) {
      return `${String(date.getFullYear()).padStart(4, '0')}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
    }

    /**
     * Parse a `YYYY-MM-DD` key into a local date.
     * @param {string} key - the key.
     * @returns {Date | null} the date.
     */
    function parseKey(key) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''))
      if (match === null) return null
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    }

    /**
     * Monday of the local week containing `date`.
     * @param {Date} [date] - the reference date.
     * @returns {Date} local midnight Monday.
     */
    function mondayOf(date) {
      const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
      day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
      return day
    }

    /**
     * The current week's Monday and Sunday keys.
     * @returns {{ start: string, end: string }} the range.
     */
    function currentWeek() {
      const start = mondayOf(new Date())
      return { start: toKey(start), end: toKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)) }
    }

    /**
     * Shift a date key by whole days.
     * @param {string} key - the key.
     * @param {number} days - the offset.
     * @returns {string} the shifted key.
     */
    function shiftDays(key, days) {
      const date = parseKey(key)
      if (date === null) return key
      date.setDate(date.getDate() + days)
      return toKey(date)
    }

    /**
     * BCP-47 tag used for date formatting.
     * @returns {string} the tag.
     */
    function tag() {
      const lang = (document.documentElement && document.documentElement.lang) || navigator.language || 'en'
      return /^zh/i.test(lang) ? 'zh-CN' : 'en-US'
    }

    /**
     * Short month/day label.
     * @param {string} key - the date key.
     * @returns {string} the label.
     */
    function shortDay(key) {
      const date = parseKey(key)
      if (date === null) return key
      const month = /^zh/i.test(tag()) ? 'long' : 'short'
      return new Intl.DateTimeFormat(tag(), { month, day: 'numeric' }).format(date)
    }

    /**
     * The sheet name: the local date range of the week.
     * @param {object} note - the note.
     * @returns {string} the label.
     */
    function rangeLabel(note) {
      const start = parseKey(note.weekStart)
      const end = parseKey(note.weekEnd)
      if (start === null || end === null) return note.weekStart
      const month = /^zh/i.test(tag()) ? 'long' : 'short'
      const fmt = new Intl.DateTimeFormat(tag(), { month, day: 'numeric' })
      if (start.getFullYear() !== end.getFullYear()) {
        const full = new Intl.DateTimeFormat(tag(), { year: 'numeric', month, day: 'numeric' })
        return `${full.format(start)} – ${full.format(end)}`
      }
      return `${fmt.format(start)} – ${fmt.format(end)}`
    }

    /* ------------------------------------------------------------------ */
    /* Misc helpers                                                        */
    /* ------------------------------------------------------------------ */

    /**
     * New item id.
     * @returns {string} the id.
     */
    function newItemId() {
      return `it_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    }

    /**
     * Read the persisted fold preference.
     * @returns {boolean} whether the previous week starts expanded.
     */
    function readPrevOpen() {
      try {
        return window.localStorage.getItem(PREV_KEY) === '1'
      } catch {
        return false
      }
    }

    /**
     * POST JSON to one journal route.
     * @param {string} url - the route.
     * @param {object} body - the payload.
     * @returns {Promise<{ ok: boolean, status: number, data: any }>} the outcome.
     */
    async function postJson(url, body) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
        let data = null
        try {
          data = await response.json()
        } catch {
          data = null
        }
        return { ok: response.ok, status: response.status, data }
      } catch {
        return { ok: false, status: 0, data: null }
      }
    }

    /**
     * GET JSON from one journal route.
     * @param {string} url - the route.
     * @returns {Promise<{ ok: boolean, status: number, data: any }>} the outcome.
     */
    async function getJson(url) {
      try {
        const response = await fetch(url)
        let data = null
        try {
          data = await response.json()
        } catch {
          data = null
        }
        return { ok: response.ok, status: response.status, data }
      } catch {
        return { ok: false, status: 0, data: null }
      }
    }

    /* ------------------------------------------------------------------ */
    /* Styles                                                              */
    /* ------------------------------------------------------------------ */

    const CSS = `
.wj-page{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.6}
.wj-scroll{flex:1;min-height:0;overflow-y:auto;scrollbar-gutter:stable}
.wj-inner{max-width:960px;margin:0 auto;padding:0 clamp(24px,4vw,48px) 64px;box-sizing:border-box}
.wj-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:12px;padding:28px 0 10px;background:var(--dsw-alias-bg-base);border-bottom:.5px solid transparent;transition:border-color .15s}
.wj-head[data-scrolled="true"]{border-bottom-color:var(--dsw-alias-border-l3)}
.wj-h1{margin:0;font-size:20px;line-height:28px;font-weight:500;flex:1;min-width:0}
.wj-save{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);white-space:nowrap;display:inline-flex;align-items:center;gap:6px}
.wj-save button{border:0;background:none;padding:0;font:inherit;color:var(--dsw-alias-state-error-primary);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.wj-icon{flex:none;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-caption);cursor:pointer}
.wj-icon:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
.wj-icon[data-on="true"]{color:var(--dsw-alias-state-business-primary)}
.wj-icon:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}
.wj-search{display:flex;align-items:center;gap:8px;height:36px;margin:16px 0 24px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l3);border-radius:12px;transition:border-color .15s}
.wj-search:focus-within{border-color:var(--dsw-alias-state-business-primary)}
.wj-search svg{flex:none;color:var(--dsw-alias-label-caption)}
.wj-search input{flex:1;min-width:0;height:100%;border:0;outline:0;background:transparent;font:inherit;font-size:14px;color:inherit}
.wj-search input::placeholder{color:var(--dsw-alias-label-caption)}
.wj-search input::-webkit-search-cancel-button{display:none}
.wj-clear{flex:none;width:28px;height:28px;margin-right:-6px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.wj-clear:hover{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}
.wj-count{margin:-12px 0 16px;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.wj-sheet{max-width:672px;margin:0 auto;padding:40px 40px 48px;box-sizing:border-box;min-height:max(420px,calc(100vh - 280px));background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l4);border-radius:20px}
body:not([data-ds-dark-theme]) .wj-sheet{background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.05),0 16px 40px -20px rgba(16,24,40,.16)}
.wj-date-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.wj-date{margin:0;font-size:18px;line-height:26px;font-weight:600;font-variant-numeric:tabular-nums}
.wj-progress{flex:none;font-size:12px;line-height:18px;font-weight:400;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.wj-progress[data-full="true"]{color:var(--dsw-alias-state-success-primary)}
.wj-title{display:block;width:100%;margin:8px 0 0;padding:2px 0;border:0;outline:0;background:transparent;font:inherit;font-size:17px;line-height:26px;font-weight:500;color:inherit}
.wj-title::placeholder{color:var(--dsw-alias-label-caption)}
.wj-divider{height:0;margin:20px 0;border-top:.5px solid var(--dsw-alias-border-l4)}
.wj-items{display:flex;flex-direction:column;gap:4px}
.wj-item{display:flex;align-items:flex-start;gap:10px;margin:0 -8px;padding:6px 8px;border-radius:12px;transition:background .12s,opacity .12s}
.wj-item:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wj-item[data-dim="true"]{opacity:.4}
.wj-num{flex:none;width:30px;text-align:left;font-size:16px;line-height:28px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;user-select:none}
.wj-text{flex:1;min-width:0;margin:0;padding:0;border:0;outline:0;background:transparent;resize:none;font:inherit;font-size:16px;line-height:28px;color:inherit;max-height:224px;min-height:28px;overflow-y:auto}
.wj-text[data-done="true"]{color:var(--dsw-alias-label-tertiary);text-decoration:line-through;text-decoration-thickness:1px}
.wj-check{flex:none;width:18px;height:18px;margin:5px 0 0;padding:0;appearance:none;border:.5px solid var(--dsw-alias-border-l3);border-radius:5px;background:transparent;cursor:pointer;transition:background .12s,border-color .12s}
.wj-check:checked{background-color:var(--dsw-alias-state-business-primary);border-color:var(--dsw-alias-state-business-primary);background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='white' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'><path d='M4 10.5l4 4 8-9'/></svg>");background-size:14px 14px;background-position:center;background-repeat:no-repeat}
.wj-check:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.wj-more{flex:none;width:28px;height:28px;margin-top:1px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-caption);cursor:pointer;opacity:0;display:inline-flex;align-items:center;justify-content:center}
.wj-item:hover .wj-more,.wj-item:focus-within .wj-more{opacity:1}
.wj-more:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
@media (hover:none){.wj-more{opacity:1}}
.wj-chip{flex:none;display:inline-flex;align-items:center;gap:4px;height:24px;margin-top:2px;padding:0 6px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12px;cursor:pointer}
.wj-chip:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
.wj-add{display:flex;align-items:center;gap:8px;width:calc(100% + 16px);height:44px;margin:4px -8px 0;padding:0 8px;border:0;border-radius:12px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:24px;text-align:left;cursor:pointer}
.wj-add:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wj-add:focus-visible,.wj-fold:focus-visible,.wj-more:focus-visible,.wj-chip:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}
.wj-fold{display:flex;align-items:center;gap:8px;width:100%;max-width:672px;height:44px;margin:32px auto 0;padding:0 8px;border:0;border-radius:12px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.wj-fold:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wj-chevron{flex:none;color:var(--dsw-alias-label-tertiary);transition:transform .16s ease}
.wj-chevron[data-open="true"]{transform:rotate(90deg)}
.wj-fold-label{font-size:14px;line-height:20px;font-weight:500}
.wj-fold-date{font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.wj-fold-progress{margin-left:auto;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.wj-past{max-width:672px;margin:12px auto 0;padding:24px 32px 32px;box-sizing:border-box;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l4);border-radius:20px}
.wj-past .wj-date{font-size:16px;line-height:24px}
.wj-past-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.wj-past-meta{flex:none;font-size:12px;line-height:18px;color:var(--dsw-alias-state-warn-primary)}
.wj-past-item{display:flex;align-items:flex-start;gap:10px;padding:6px 0;font-size:16px;line-height:28px;color:var(--dsw-alias-label-secondary)}
.wj-past-item[data-done="true"]{color:var(--dsw-alias-label-tertiary);text-decoration:line-through}
.wj-past-num{flex:none;width:30px;text-align:left;font-size:16px;line-height:28px;color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums}
.wj-past-body{flex:1;min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}
.wj-mark{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent);color:inherit;border-radius:3px}
.wj-menu{position:fixed;z-index:1200;min-width:180px;padding:6px;border:.5px solid var(--dsw-alias-border-l3);border-radius:16px;background:var(--dsw-alias-bg-layer-2);box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.18))}
.wj-menu button{display:flex;align-items:center;gap:8px;width:100%;height:36px;padding:0 10px;border:0;border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;text-align:left;cursor:pointer}
.wj-menu button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wj-menu button[data-danger="true"]{color:var(--dsw-alias-state-error-primary)}
.wj-dialog{width:min(480px,calc(100vw - 32px));padding:24px;border:0;border-radius:20px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.18))}
.wj-dialog::backdrop{background:rgba(0,0,0,.32)}
.wj-dialog h2{margin:0;font-size:17px;line-height:24px;font-weight:600}
.wj-dialog p{margin:8px 0 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary)}
.wj-fields{display:flex;flex-direction:column;gap:12px;margin-top:16px}
.wj-field{display:flex;flex-direction:column;gap:6px;font-size:13px}
.wj-field span{font-weight:500}
.wj-field input,.wj-field select,.wj-field textarea{width:100%;box-sizing:border-box;min-height:36px;padding:6px 10px;border:.5px solid var(--dsw-alias-border-l3);border-radius:12px;background:var(--dsw-alias-bg-base);color:inherit;font:inherit;font-size:13px;outline:0}
.wj-field textarea{resize:vertical;line-height:20px}
.wj-field input:focus,.wj-field select:focus,.wj-field textarea:focus{border-color:var(--dsw-alias-state-business-primary)}
.wj-row{display:flex;gap:12px}
.wj-row .wj-field{flex:1;min-width:0}
.wj-error{margin:12px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}
.wj-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}
.wj-btn{height:32px;padding:0 14px;border:0;border-radius:16px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer}
.wj-btn[data-primary="true"]{background:var(--dsw-alias-state-business-primary);color:#fff}
.wj-btn[data-danger="true"]{background:var(--dsw-alias-state-error-primary);color:#fff}
.wj-btn:disabled{opacity:.5;cursor:default}
.wj-toast{position:fixed;left:50%;bottom:28px;z-index:1300;display:flex;align-items:center;gap:10px;height:40px;padding:0 8px 0 16px;transform:translateX(-50%);border:.5px solid var(--dsw-alias-border-l3);border-radius:12px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.18));font-size:13px}
.wj-toast button{height:28px;padding:0 10px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-state-business-primary);font:inherit;font-size:13px;cursor:pointer}
.wj-toast button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.wj-state{max-width:672px;margin:0 auto;padding:40px;border:.5px solid var(--dsw-alias-border-l4);border-radius:20px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary);font-size:14px;text-align:center}
.wj-state button{margin-top:16px;border:0;background:none;color:var(--dsw-alias-state-business-primary);font:inherit;font-size:13px;cursor:pointer}
.wj-skeleton{max-width:672px;margin:0 auto;padding:40px;border:.5px solid var(--dsw-alias-border-l4);border-radius:20px;background:var(--dsw-alias-bg-layer-1);min-height:420px;box-sizing:border-box}
.wj-bar{height:12px;border-radius:4px;background:var(--dsw-alias-bg-skeleton);margin-bottom:12px;animation:wj-pulse 2s cubic-bezier(.36,0,.64,1) infinite}
.wj-bar:nth-child(1){width:40%}
.wj-bar:nth-child(2){width:60%}
.wj-bar:nth-child(3){width:78%}
.wj-bar:nth-child(4){width:52%}
@keyframes wj-pulse{0%{opacity:1}40%{opacity:.6}80%,100%{opacity:1}}
@media (prefers-reduced-motion:reduce){.wj-bar{animation:none}.wj-chevron{transition:none}.wj-item,.wj-check{transition:none}}
@media (max-width:767px){.wj-inner{padding:0 20px 40px}.wj-sheet{padding:24px 20px 32px;border-radius:0;border:0;min-height:calc(100vh - 190px);box-shadow:none!important}.wj-past{padding:20px;border-radius:0;border:0}.wj-fold{margin-top:24px}}
@media (pointer:coarse){.wj-text,.wj-title,.wj-search input{font-size:16px}}
`

    /* ------------------------------------------------------------------ */
    /* Icons                                                               */
    /* ------------------------------------------------------------------ */

    const svg = (props, children) => h('svg', {
      viewBox: '0 0 24 24',
      width: props.size || 16,
      height: props.size || 16,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: props.width || 1.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      style: props.style,
    }, children)

    function JournalIcon() {
      return svg({ size: 16 }, [
        h('path', { key: 'a', d: 'M6 4.5h9A2.5 2.5 0 0 1 17.5 7v12.5H8.5A2.5 2.5 0 0 1 6 17V4.5Z' }),
        h('path', { key: 'b', d: 'M6 17a2.5 2.5 0 0 1 2.5-2.5h9' }),
        h('path', { key: 'c', d: 'M9.5 8h5' }),
      ])
    }

    function SearchIcon() {
      return svg({ size: 14 }, [
        h('circle', { key: 'a', cx: 10.5, cy: 10.5, r: 6 }),
        h('path', { key: 'b', d: 'm15 15 4 4' }),
      ])
    }

    function PlusIcon() {
      return svg({ size: 16 }, h('path', { d: 'M12 5v14M5 12h14' }))
    }

    function DotsIcon() {
      return svg({ size: 16 }, [
        h('circle', { key: 'a', cx: 6, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }),
        h('circle', { key: 'b', cx: 12, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }),
        h('circle', { key: 'c', cx: 18, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }),
      ])
    }

    function ChevronIcon() {
      return svg({ size: 12 }, h('path', { d: 'm9 6 6 6-6 6' }))
    }

    function CloseIcon() {
      return svg({ size: 14 }, h('path', { d: 'M6 6l12 12M18 6 6 18' }))
    }

    function ClockIcon() {
      return svg({ size: 12 }, [
        h('circle', { key: 'a', cx: 12, cy: 12, r: 8.5 }),
        h('path', { key: 'b', d: 'M12 8v4.5l3 1.5' }),
      ])
    }

    function PinIcon() {
      return svg({ size: 16 }, [
        h('path', { key: 'a', d: 'M9.5 4h5l-.7 5.2 2.7 2.8v1.5H7.5V12l2.7-2.8L9.5 4Z' }),
        h('path', { key: 'b', d: 'M12 13.5V20' }),
      ])
    }

    /* ------------------------------------------------------------------ */
    /* Menus and dialogs                                                   */
    /* ------------------------------------------------------------------ */

    /**
     * Anchored popup menu.
     * @param {object} props - `anchor` (DOMRect), `items`, `onDismiss`.
     * @returns {object} the element.
     */
    function Menu(props) {
      const ref = React.useRef(null)
      React.useEffect(() => {
        const onDown = event => {
          if (ref.current !== null && !ref.current.contains(event.target)) props.onDismiss()
        }
        const onKey = event => {
          if (event.key === 'Escape') props.onDismiss()
        }
        document.addEventListener('pointerdown', onDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [props])
      const rect = props.anchor
      const width = 200
      const maxLeft = Math.max(8, window.innerWidth - width - 8)
      const left = Math.min(Math.max(8, rect.right - width), maxLeft)
      const top = Math.min(rect.bottom + 6, window.innerHeight - 120)
      return h('div', { ref, className: 'wj-menu', style: { left, top, width } },
        props.items.map(item => h('button', {
          key: item.key,
          type: 'button',
          'data-danger': item.danger === true,
          onClick: () => {
            props.onDismiss()
            item.onSelect()
          },
        }, item.icon || null, h('span', null, item.label))))
    }

    /**
     * Native modal dialog shell.
     * @param {object} props - `open`, `onClose`, `title`, `children`, `footer`.
     * @returns {object} the element.
     */
    function Dialog(props) {
      const ref = React.useRef(null)
      React.useEffect(() => {
        const el = ref.current
        if (el === null) return
        if (props.open && !el.open) {
          try {
            el.showModal()
          } catch {
            el.setAttribute('open', '')
          }
        } else if (!props.open && el.open) {
          el.close()
        }
      }, [props.open])
      return h('dialog', {
        ref,
        className: 'wj-dialog',
        onCancel: event => {
          event.preventDefault()
          props.onClose()
        },
      },
        h('h2', null, props.title),
        props.description ? h('p', null, props.description) : null,
        props.children,
        props.footer)
    }

    /* ------------------------------------------------------------------ */
    /* Item row                                                            */
    /* ------------------------------------------------------------------ */

    /**
     * One numbered entry.
     * @param {object} props - item, index, query, callbacks.
     * @returns {object} the element.
     */
    function ItemRow(props) {
      const { item, index, t } = props
      const ref = React.useRef(null)
      const dim = props.dim === true
      React.useEffect(() => {
        const el = ref.current
        if (el === null) return
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 224)}px`
        if (props.autoFocus === true) el.focus()
      }, [item.id, item.text, props.autoFocus])
      React.useEffect(() => {
        if (props.autoFocus === true && ref.current !== null) {
          const el = ref.current
          el.focus()
          el.setSelectionRange(el.value.length, el.value.length)
        }
      }, [props.autoFocus])
      return h('div', { className: 'wj-item', 'data-dim': dim ? 'true' : 'false' },
        h('span', { className: 'wj-num', 'aria-hidden': true }, index + 1),
        h('textarea', {
          ref: node => {
            ref.current = node
            if (node === null) props.unregister(item.id)
            else props.register(item.id, node)
          },
          className: 'wj-text',
          rows: 1,
          value: item.text,
          'data-done': item.done ? 'true' : 'false',
          placeholder: t('note.itemPlaceholder') || '',
          'aria-label': `${index + 1}`,
          onChange: event => props.onText(item.id, event.target.value),
          onKeyDown: event => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              props.onToggle(item.id)
            } else if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              props.onEnter(item.id)
            } else if (event.key === 'Backspace' && item.text === '' && event.currentTarget.selectionStart === 0) {
              event.preventDefault()
              props.onRemove(item.id)
            }
          },
          onPaste: event => {
            const text = event.clipboardData ? event.clipboardData.getData('text/plain') : ''
            if (text.indexOf('\n') < 0) return
            const empty = item.text === ''
            const all = event.currentTarget.selectionStart === 0 && event.currentTarget.selectionEnd === item.text.length
            if (!empty && !all) return
            event.preventDefault()
            props.onPasteLines(item.id, text)
          },
        }),
        item.taskSummary
          ? h('button', {
            type: 'button',
            className: 'wj-chip',
            title: t('note.taskHint'),
            onClick: () => props.onOpenTask(item),
          }, h(ClockIcon), h('span', null, item.taskSummary))
          : null,
        h('input', {
          type: 'checkbox',
          className: 'wj-check',
          checked: item.done,
          'aria-label': `${index + 1}`,
          onChange: () => props.onToggle(item.id),
        }),
        h('button', {
          type: 'button',
          className: 'wj-more',
          'aria-label': `${index + 1}`,
          'aria-haspopup': 'menu',
          onClick: event => props.onMenu(item, event.currentTarget.getBoundingClientRect()),
        }, h(DotsIcon)))
    }

    /* ------------------------------------------------------------------ */
    /* Page                                                                */
    /* ------------------------------------------------------------------ */

    /**
     * The whole panel: header, search, this week's sheet, previous week.
     * @param {object} props - injected `t`.
     * @returns {object} the element.
     */
    function JournalPage(props) {
      const t = props.t || (key => key)
      const [phase, setPhase] = React.useState('loading')
      const [current, setCurrent] = React.useState(null)
      const [previous, setPrevious] = React.useState(null)
      const [save, setSave] = React.useState('idle')
      const [query, setQuery] = React.useState('')
      const [prevOpen, setPrevOpen] = React.useState(readPrevOpen)
      const [menu, setMenu] = React.useState(null)
      const [dialog, setDialog] = React.useState(null)
      const [toast, setToast] = React.useState(null)
      const [conflict, setConflict] = React.useState(null)
      const [scrolled, setScrolled] = React.useState(false)
      const [focusId, setFocusId] = React.useState(null)
      const [offline, setOffline] = React.useState(typeof navigator !== 'undefined' && navigator.onLine === false)
      const [overlay, setOverlay] = React.useState({ available: false, enabled: false })

      const scrollRef = React.useRef(null)
      const searchRef = React.useRef(null)
      const baseRef = React.useRef(null)
      const pendingRef = React.useRef(null)
      const timerRef = React.useRef(0)
      const idleTimer = React.useRef(0)
      const toastTimer = React.useRef(0)
      const mounted = React.useRef(true)
      const draftRef = React.useRef(null)
      const itemsRef = React.useRef(new Map())

      React.useEffect(() => { draftRef.current = current }, [current])

      /**
       * Load (or create) this week's note and its predecessor.
       * @returns {Promise<void>} resolution after the state settles.
       */
      const refreshOverlay = React.useCallback(async () => {
        const result = await getJson(API_OVERLAY)
        if (!mounted.current) return
        if (result.ok && result.data) {
          setOverlay({ available: result.data.available === true, enabled: result.data.enabled === true })
        }
      }, [])

      const bootstrap = React.useCallback(async () => {
        const result = await postJson(API_NOTES, { op: 'ensureWeek' })
        if (!mounted.current) return
        if (!result.ok || result.data === null || result.data.current === null) {
          setPhase('error')
          return
        }
        baseRef.current = result.data.current.updatedAt
        setCurrent(result.data.current)
        setPrevious(result.data.previous || null)
        setPhase('ready')
        void refreshOverlay()
      }, [refreshOverlay])

      React.useEffect(() => {
        mounted.current = true
        void bootstrap()
        return () => {
          mounted.current = false
          const pending = pendingRef.current
          pendingRef.current = null
          if (pending !== null) {
            void postJson(API_NOTES, {
              op: 'save',
              noteId: pending.id,
              baseUpdatedAt: baseRef.current,
              title: pending.title,
              items: pending.items,
            })
          }
          clearTimeout(timerRef.current)
          clearTimeout(idleTimer.current)
          clearTimeout(toastTimer.current)
        }
      }, [bootstrap])

      /**
       * Push the pending note to the host.
       * @returns {Promise<void>} resolution after the request settles.
       */
      const flush = React.useCallback(async () => {
        const note = pendingRef.current
        if (note === null) return
        pendingRef.current = null
        clearTimeout(timerRef.current)
        if (!mounted.current) return
        setSave('saving')
        const result = await postJson(API_NOTES, {
          op: 'save',
          noteId: note.id,
          baseUpdatedAt: baseRef.current,
          title: note.title,
          items: note.items,
        })
        if (!mounted.current) return
        if (result.ok && result.data && result.data.note) {
          baseRef.current = result.data.note.updatedAt
          if (pendingRef.current !== null) {
            setSave('dirty')
          } else {
            setCurrent(result.data.note)
            setSave('saved')
            window.clearTimeout(idleTimer.current)
            idleTimer.current = window.setTimeout(() => {
              if (mounted.current) setSave(state => (state === 'saved' ? 'idle' : state))
            }, 2000)
          }
          setOffline(false)
        } else if (result.status === 409) {
          pendingRef.current = note
          setConflict(result.data && result.data.note ? result.data.note : null)
          setSave('failed')
        } else {
          pendingRef.current = note
          setSave('failed')
          setOffline(result.status === 0)
        }
      }, [])

      /**
       * Store the next note locally and schedule a save.
       * @param {object} next - the next note value.
       */
      const commit = React.useCallback(next => {
        setCurrent(next)
        pendingRef.current = next
        setSave('dirty')
        setConflict(null)
        clearTimeout(timerRef.current)
        timerRef.current = window.setTimeout(() => { void flush() }, 450)
      }, [flush])

      /**
       * Replace the current note's items.
       * @param {Function} mutate - receives a copy of the items.
       */
      const withItems = React.useCallback(mutate => {
        const note = draftRef.current
        if (note === null) return
        commit({ ...note, items: mutate(note.items.map(entry => ({ ...entry }))) })
      }, [commit])

      /**
       * Update one item's text.
       * @param {string} id - the item id.
       * @param {string} text - the new text.
       */
      const updateText = React.useCallback((id, text) => {
        withItems(items => items.map(entry => (entry.id === id
          ? { ...entry, text, updatedAt: new Date().toISOString() }
          : entry)))
      }, [withItems])

      /**
       * Toggle one item's done flag.
       * @param {string} id - the item id.
       */
      const toggleItem = React.useCallback(id => {
        withItems(items => items.map(entry => (entry.id === id
          ? { ...entry, done: !entry.done, doneAt: !entry.done ? new Date().toISOString() : null, updatedAt: new Date().toISOString() }
          : entry)))
      }, [withItems])

      /**
       * Insert one empty item after `afterId` (or at the end).
       * @param {string | null} afterId - the anchor item.
       */
      const addItem = React.useCallback(afterId => {
        const item = {
          id: newItemId(),
          text: '',
          done: false,
          doneAt: null,
          taskId: null,
          taskSummary: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        withItems(items => {
          const index = afterId === null ? -1 : items.findIndex(entry => entry.id === afterId)
          if (index < 0) items.push(item)
          else items.splice(index + 1, 0, item)
          return items
        })
        setFocusId(item.id)
      }, [withItems])

      /**
       * Delete one item, offering undo.
       * @param {string} id - the item id.
       */
      const removeItem = React.useCallback(id => {
        const note = draftRef.current
        if (note === null) return
        const snapshot = note.items.map(entry => ({ ...entry }))
        const keep = snapshot.filter(entry => entry.id !== id)
        commit({ ...note, items: keep })
        clearTimeout(toastTimer.current)
        setToast({
          message: t('note.deleted'),
          actionLabel: t('note.undo'),
          onAction: () => {
            const latest = draftRef.current
            if (latest !== null) commit({ ...latest, items: snapshot })
            setToast(null)
          },
        })
        toastTimer.current = window.setTimeout(() => { if (mounted.current) setToast(null) }, 5000)
      }, [commit, t])

      /**
       * Split pasted lines into items.
       * @param {string} id - the item receiving the paste.
       * @param {string} text - the pasted text.
       */
      const pasteLines = React.useCallback((id, text) => {
        const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line !== '')
        if (lines.length === 0) return
        withItems(items => {
          const index = items.findIndex(entry => entry.id === id)
          if (index < 0) return items
          const stamp = new Date().toISOString()
          const added = lines.map(line => ({
            id: newItemId(), text: line, done: false, doneAt: null, taskId: null, taskSummary: null, createdAt: stamp, updatedAt: stamp,
          }))
          items.splice(index, 1, ...added)
          return items
        })
      }, [withItems])

      /**
       * Rewrite every item from scratch (clear / undo).
       * @param {Array} items - the replacement items.
       */
      const replaceItems = React.useCallback(items => {
        const note = draftRef.current
        if (note === null) return
        commit({ ...note, items: items.map(entry => ({ ...entry })) })
      }, [commit])

      /**
       * Clear every entry, offering undo.
       */
      const clearAll = React.useCallback(() => {
        const note = draftRef.current
        if (note === null) return
        const snapshot = note.items.map(entry => ({ ...entry }))
        setDialog(null)
        commit({ ...note, items: [] })
        clearTimeout(toastTimer.current)
        setToast({
          message: t('note.cleared'),
          actionLabel: t('note.undo'),
          onAction: () => {
            const latest = draftRef.current
            if (latest !== null) commit({ ...latest, items: snapshot })
            setToast(null)
          },
        })
        toastTimer.current = window.setTimeout(() => { if (mounted.current) setToast(null) }, 5000)
      }, [commit, t])

      /**
       * Re-read the host's state (conflict resolution, rollover, retry).
       * @returns {Promise<void>} resolution after reload.
       */
      const reload = React.useCallback(async () => {
        pendingRef.current = null
        setConflict(null)
        setSave('idle')
        const result = await postJson(API_NOTES, { op: 'ensureWeek' })
        if (!mounted.current) return
        if (!result.ok || !result.data || !result.data.current) {
          setPhase('error')
          return
        }
        baseRef.current = result.data.current.updatedAt
        setCurrent(result.data.current)
        setPrevious(result.data.previous || null)
        setPhase('ready')
      }, [])

      /**
       * Keep the page on the current week.
       * @returns {Promise<void>} resolution after any rollover.
       */
      const checkWeek = React.useCallback(async () => {
        const note = draftRef.current
        if (note === null) return
        if (currentWeek().start === note.weekStart) return
        if (pendingRef.current !== null) await flush()
        await reload()
      }, [flush, reload])

      React.useEffect(() => {
        if (phase !== 'ready') return undefined
        const id = window.setInterval(() => { void checkWeek() }, 60000)
        const onVisible = () => {
          if (document.visibilityState === 'visible') void checkWeek()
        }
        const onOnline = () => setOffline(false)
        const onOffline = () => setOffline(true)
        const onFocus = () => { void refreshOverlay() }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisible)
        window.addEventListener('online', onOnline)
        window.addEventListener('offline', onOffline)
        return () => {
          window.clearInterval(id)
          document.removeEventListener('visibilitychange', onVisible)
          window.removeEventListener('online', onOnline)
          window.removeEventListener('offline', onOffline)
          window.removeEventListener('focus', onFocus)
        }
      }, [phase, checkWeek, refreshOverlay])

      React.useEffect(() => {
        const onKey = event => {
          const target = event.target
          const typing = target !== null && target !== undefined
            && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
          if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
            event.preventDefault()
            if (searchRef.current !== null) searchRef.current.focus()
          }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [])

      React.useEffect(() => {
        try {
          window.localStorage.setItem(PREV_KEY, prevOpen ? '1' : '0')
        } catch {
          /* storage is optional */
        }
      }, [prevOpen])

      /**
       * Open the task dialog for one item.
       * @param {object} item - the item.
       */
      const openTaskDialog = React.useCallback(async item => {
        if (pendingRef.current !== null) await flush()
        setDialog({ kind: 'task', item })
      }, [flush])

      /**
       * Open the page menu.
       * @param {DOMRect} anchor - the trigger rectangle.
       */
      const openPageMenu = anchor => {
        setMenu({
          anchor,
          items: [{
            key: 'clear',
            label: t('note.clear'),
            danger: true,
            onSelect: () => setDialog({ kind: 'clear' }),
          }],
        })
      }

      /**
       * Open one item's menu.
       * @param {object} item - the item.
       * @param {DOMRect} anchor - the trigger rectangle.
       */
      const openItemMenu = (item, anchor) => {
        setMenu({
          anchor,
          items: [
            {
              key: 'task',
              label: item.taskSummary ? t('note.taskExists') : t('note.toTask'),
              icon: h(ClockIcon),
              onSelect: () => { void openTaskDialog(item) },
            },
            { key: 'delete', label: t('note.delete'), danger: true, onSelect: () => removeItem(item.id) },
          ],
        })
      }

      /**
       * Show or hide the desktop overlay.
       * @returns {Promise<void>} resolution after the request settles.
       */
      const toggleOverlay = React.useCallback(async () => {
        if (pendingRef.current !== null) await flush()
        const next = !overlay.enabled
        setOverlay(state => ({ ...state, enabled: next }))
        const result = await postJson(API_OVERLAY, { enabled: next })
        if (!mounted.current) return
        if (!result.ok || !result.data) {
          setOverlay(state => ({ ...state, enabled: !next }))
          clearTimeout(toastTimer.current)
          setToast({ message: t('overlay.failed'), actionLabel: null, onAction: null })
          toastTimer.current = window.setTimeout(() => { if (mounted.current) setToast(null) }, 4000)
          return
        }
        setOverlay({ available: result.data.available === true, enabled: result.data.enabled === true })
      }, [overlay.enabled, flush, t])

      /**
       * Jump to the Automation tasks panel.
       */
      const openTasksPanel = () => {
        try {
          props.selectPanel('schedules')
        } catch {
          clearTimeout(toastTimer.current)
          setToast({ message: t('error.later'), actionLabel: null, onAction: null })
          toastTimer.current = window.setTimeout(() => { if (mounted.current) setToast(null) }, 4000)
        }
      }

      const query2 = query.trim().toLowerCase()
      const matchCount = text => (query2 !== '' && typeof text === 'string' && text.toLowerCase().indexOf(query2) >= 0 ? 1 : 0)
      let currentMatches = 0
      let previousMatches = 0
      if (query2 !== '' && current !== null) {
        currentMatches += matchCount(current.title)
        for (const entry of current.items) currentMatches += matchCount(entry.text)
      }
      if (query2 !== '' && previous !== null) {
        previousMatches += matchCount(previous.title)
        for (const entry of previous.items) previousMatches += matchCount(entry.text)
      }

      const total = current === null ? 0 : current.items.length
      const done = current === null ? 0 : current.items.filter(entry => entry.done).length

      const header = h('div', { className: 'wj-head', 'data-scrolled': scrolled ? 'true' : 'false' },
        h('h1', { className: 'wj-h1' }, t('page.title')),
        save === 'dirty' || save === 'saving'
          ? h('span', { className: 'wj-save', role: 'status' }, t('note.saving'))
          : save === 'saved'
            ? h('span', { className: 'wj-save', role: 'status' }, t('note.saved'))
            : save === 'failed'
              ? h('span', { className: 'wj-save', role: 'status' }, t('note.saveFailed'), ' ',
                h('button', { type: 'button', onClick: () => { void flush() } }, t('note.retry')))
              : null,
        overlay.available
          ? h('button', {
            type: 'button',
            className: 'wj-icon',
            'data-on': overlay.enabled ? 'true' : 'false',
            'aria-pressed': overlay.enabled ? 'true' : 'false',
            'aria-label': overlay.enabled ? t('overlay.on') : t('overlay.off'),
            title: overlay.enabled ? t('overlay.on') : t('overlay.off'),
            onClick: () => { void toggleOverlay() },
          }, h(PinIcon))
          : null,
        h('button', {
          type: 'button',
          className: 'wj-icon',
          'aria-label': t('note.clear'),
          'aria-haspopup': 'menu',
          disabled: current === null || total === 0,
          onClick: event => openPageMenu(event.currentTarget.getBoundingClientRect()),
        }, h(DotsIcon)))

      let body = null
      if (phase === 'loading') {
        body = h('div', { className: 'wj-skeleton' }, [
          h('div', { key: 'a', className: 'wj-bar' }),
          h('div', { key: 'b', className: 'wj-bar' }),
          h('div', { key: 'c', className: 'wj-bar' }),
          h('div', { key: 'd', className: 'wj-bar' }),
        ])
      } else if (phase === 'error') {
        body = h('div', { className: 'wj-state' }, t('error.create'),
          h('div', null, h('button', { type: 'button', onClick: () => { void bootstrap() } }, t('error.retry'))))
      } else if (current !== null) {
        const items = current.items
        const previousDone = previous === null ? 0 : previous.items.filter(entry => entry.done).length
        body = [
          offline
            ? h('div', { key: 'offline', className: 'wj-count', role: 'status' }, t('offline'))
            : null,
          conflict !== null
            ? h('div', { key: 'conflict', className: 'wj-count', role: 'alert' },
              t('note.conflict'), ' ',
              h('button', { type: 'button', onClick: () => { void reload() } }, t('note.reload')), ' ',
              h('button', {
                type: 'button',
                onClick: () => {
                  const local = draftRef.current
                  if (local === null) return
                  baseRef.current = conflict.updatedAt
                  pendingRef.current = local
                  setConflict(null)
                  void flush()
                },
              }, t('note.overwrite')))
            : null,
          h('section', { key: 'sheet', className: 'wj-sheet', 'aria-labelledby': 'wj-date' },
            h('div', { className: 'wj-date-row' },
              h('h2', { className: 'wj-date', id: 'wj-date' }, rangeLabel(current)),
              total > 0
                ? h('span', {
                  className: 'wj-progress',
                  'data-full': done === total ? 'true' : 'false',
                  'aria-label': `${done}/${total}`,
                }, `${done}/${total}`)
                : null),
            h('input', {
              className: 'wj-title',
              type: 'text',
              value: current.title,
              placeholder: t('note.titlePlaceholder'),
              maxLength: 200,
              onChange: event => commit({ ...draftRef.current, title: event.target.value }),
            }),
            h('div', { className: 'wj-divider' }),
            h('div', { className: 'wj-items' },
              items.map((item, index) => h(ItemRow, {
                key: item.id,
                item,
                index,
                t,
                dim: query2 !== '' && matchCount(item.text) === 0,
                autoFocus: focusId === item.id,
                register: (id, node) => itemsRef.current.set(id, node),
                unregister: id => itemsRef.current.delete(id),
                onText: updateText,
                onToggle: toggleItem,
                onEnter: id => addItem(id),
                onRemove: removeItem,
                onMenu: openItemMenu,
                onPasteLines: pasteLines,
                onOpenTask: item2 => { void openTaskDialog(item2) },
              }))),
            h('button', {
              type: 'button',
              className: 'wj-add',
              onClick: () => addItem(null),
            }, h(PlusIcon), h('span', null, t('note.addItem')))),
          previous !== null
            ? h('button', {
              key: 'fold',
              type: 'button',
              className: 'wj-fold',
              'aria-expanded': prevOpen ? 'true' : 'false',
              'aria-controls': 'wj-previous',
              onClick: () => setPrevOpen(open => !open),
            },
            h('span', { className: 'wj-chevron', 'data-open': prevOpen ? 'true' : 'false' }, h(ChevronIcon)),
            h('span', { className: 'wj-fold-label' }, t('prev.label')),
            h('span', { className: 'wj-fold-date' }, rangeLabel(previous)),
            h('span', { className: 'wj-fold-progress' }, `${previousDone}/${previous.items.length}`))
            : null,
          previous !== null && prevOpen
            ? h('section', {
              key: 'past',
              id: 'wj-previous',
              className: 'wj-past',
              'aria-labelledby': 'wj-past-date',
            },
            h('div', { className: 'wj-past-head' },
              h('h2', { className: 'wj-date', id: 'wj-past-date' }, rangeLabel(previous)),
              h('span', { className: 'wj-past-meta' }, `${shortDay(shiftDays(current.weekStart, 7))} ${t('prev.deletesOn')}`)),
            h('div', { className: 'wj-divider' }),
            previous.items.map((item, index) => h('div', {
              key: item.id,
              className: 'wj-past-item',
              'data-done': item.done ? 'true' : 'false',
            },
            h('span', { className: 'wj-past-num', 'aria-hidden': true }, index + 1),
            h('span', { className: 'wj-past-body' }, item.text === '' ? ' ' : item.text))))
            : null,
        ]
      }

      return h('div', { className: 'wj-page' },
        h('div', {
          className: 'wj-scroll',
          ref: scrollRef,
          onScroll: event => {
            const top = event.currentTarget.scrollTop
            setScrolled(top > 4)
          },
        },
          h('div', { className: 'wj-inner' },
            header,
            h('div', { className: 'wj-search' },
              h(SearchIcon),
              h('input', {
                ref: searchRef,
                type: 'search',
                value: query,
                placeholder: t('search.placeholder'),
                'aria-label': t('search.placeholder'),
                onChange: event => setQuery(event.target.value),
                onKeyDown: event => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    setQuery('')
                    event.currentTarget.blur()
                  }
                },
              }),
              query === '' ? null : h('button', {
                type: 'button',
                className: 'wj-clear',
                'aria-label': t('note.clear'),
                onClick: () => setQuery(''),
              }, h(CloseIcon))),
            query2 === ''
              ? null
              : h('div', { className: 'wj-count', role: 'status' },
                currentMatches + previousMatches === 0
                  ? t('search.none')
                  : `${t('search.thisWeek')} ${currentMatches} · ${t('search.prevWeek')} ${previousMatches}`),
            body)),
        menu === null ? null : h(Menu, {
          anchor: menu.anchor,
          items: menu.items,
          onDismiss: () => setMenu(null),
        }),
        dialog !== null && dialog.kind === 'clear'
          ? h(Dialog, {
            open: true,
            title: t('note.clearTitle'),
            description: t('note.clearBody'),
            onClose: () => setDialog(null),
            footer: h('div', { className: 'wj-actions' },
              h('button', { type: 'button', className: 'wj-btn', onClick: () => setDialog(null) }, t('task.cancel')),
              h('button', { type: 'button', className: 'wj-btn', 'data-danger': 'true', onClick: clearAll }, t('note.clearConfirm'))),
          })
          : null,
        dialog !== null && dialog.kind === 'task'
          ? h(TaskDialog, {
            t,
            item: dialog.item,
            note: current,
            onClose: () => setDialog(null),
            onCreated: (taskId, note) => {
              setDialog(null)
              if (note) {
                baseRef.current = note.updatedAt
                setCurrent(note)
              }
              clearTimeout(toastTimer.current)
              setToast({
                message: t('task.created'),
                actionLabel: taskId === null ? null : t('note.taskHint'),
                onAction: taskId === null ? null : () => { openTasksPanel(); setToast(null) },
              })
              toastTimer.current = window.setTimeout(() => { if (mounted.current) setToast(null) }, 5000)
            },
          })
          : null,
        toast === null
          ? null
          : h('div', { className: 'wj-toast', role: 'status' },
            h('span', null, toast.message),
            toast.actionLabel === null || toast.actionLabel === undefined
              ? null
              : h('button', { type: 'button', onClick: () => toast.onAction && toast.onAction() }, toast.actionLabel)))
    }

    /**
     * Task-creation dialog.
     * @param {object} props - t, item, note, onClose, onCreated.
     * @returns {object} the element.
     */
    function TaskDialog(props) {
      const t = props.t
      const item = props.item
      const zones = React.useMemo(() => {
        const list = []
        try {
          list.push(Intl.DateTimeFormat().resolvedOptions().timeZone)
        } catch {
          /* ignore */
        }
        for (const zone of ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'UTC']) {
          if (list.indexOf(zone) < 0) list.push(zone)
        }
        return list.filter(Boolean)
      }, [])
      const [title, setTitle] = React.useState(() => {
        const first = String(item.text || '').split(/\r?\n/)[0].trim()
        return first === '' ? '' : first.slice(0, 30)
      })
      const [prompt, setPrompt] = React.useState(item.text || '')
      const [repeat, setRepeat] = React.useState('weekly')
      const [time, setTime] = React.useState('09:00')
      const [zone, setZone] = React.useState(zones[0] || 'UTC')
      const [target, setTarget] = React.useState('new_once')
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState(null)

      /**
       * Repeat label for the chip.
       * @returns {string} the label.
       */
      const repeatLabel = () => ({
        daily: t('task.repeatDaily'),
        weekdays: t('task.repeatWeekdays'),
        weekly: t('task.repeatWeekly'),
        monthly: t('task.repeatMonthly'),
      }[repeat])

      /**
       * Build the cron expression for the chosen preset.
       * @returns {string} the five-field expression.
       */
      const expression = () => {
        const parts = String(time || '09:00').split(':')
        const hour = Number(parts[0])
        const minute = Number(parts[1])
        const hh = Number.isFinite(hour) ? Math.min(23, Math.max(0, hour)) : 9
        const mm = Number.isFinite(minute) ? Math.min(59, Math.max(0, minute)) : 0
        if (repeat === 'daily') return `${mm} ${hh} * * *`
        if (repeat === 'weekdays') return `${mm} ${hh} * * 1-5`
        if (repeat === 'monthly') return `${mm} ${hh} 1 * *`
        return `${mm} ${hh} * * 1`
      }

      /**
       * Submit the task.
       * @returns {Promise<void>} resolution after the request settles.
       */
      const submit = async () => {
        if (title.trim() === '' || prompt.trim() === '') {
          setError(t('task.name'))
          return
        }
        setBusy(true)
        setError(null)
        const result = await postJson(API_SCHEDULE, {
          noteId: props.note.id,
          itemId: item.id,
          title: title.trim(),
          prompt,
          timing: { kind: 'cron', cron: { expression: expression(), time_zone: zone } },
          target: { kind: target },
          summary: `${repeatLabel()} ${time}`,
        })
        setBusy(false)
        if (result.ok && result.data) {
          props.onCreated(result.data.taskId === undefined ? null : result.data.taskId, result.data.note || null)
          return
        }
        const code = result.data && result.data.code ? result.data.code : 'schedule-failed'
        const hostCode = result.data && result.data.hostCode ? result.data.hostCode : ''
        setError(`${code}${hostCode ? ` (${hostCode})` : ''}`)
      }

      return h(Dialog, {
        open: true,
        title: t('task.title'),
        description: t('task.desc'),
        onClose: () => { if (!busy) props.onClose() },
        footer: h('div', { className: 'wj-actions' },
          h('button', {
            type: 'button',
            className: 'wj-btn',
            disabled: busy,
            onClick: () => props.onClose(),
          }, t('task.cancel')),
          h('button', {
            type: 'button',
            className: 'wj-btn',
            'data-primary': 'true',
            disabled: busy,
            onClick: () => { void submit() },
          }, busy ? t('task.creating') : t('task.create'))),
      },
        h('div', { className: 'wj-fields' },
          h('label', { className: 'wj-field' }, h('span', null, t('task.name')),
            h('input', { type: 'text', value: title, maxLength: 120, onChange: event => setTitle(event.target.value) })),
          h('label', { className: 'wj-field' }, h('span', null, t('task.prompt')),
            h('textarea', { rows: 3, value: prompt, onChange: event => setPrompt(event.target.value) })),
          h('div', { className: 'wj-row' },
            h('label', { className: 'wj-field' }, h('span', null, t('task.repeat')),
              h('select', { value: repeat, onChange: event => setRepeat(event.target.value) },
                h('option', { value: 'daily' }, t('task.repeatDaily')),
                h('option', { value: 'weekdays' }, t('task.repeatWeekdays')),
                h('option', { value: 'weekly' }, t('task.repeatWeekly')),
                h('option', { value: 'monthly' }, t('task.repeatMonthly')))),
            h('label', { className: 'wj-field' }, h('span', null, t('task.time')),
              h('input', { type: 'time', value: time, onChange: event => setTime(event.target.value) }))),
          h('div', { className: 'wj-row' },
            h('label', { className: 'wj-field' }, h('span', null, t('task.zone')),
              h('select', { value: zone, onChange: event => setZone(event.target.value) },
                zones.map(entry => h('option', { key: entry, value: entry }, entry)))),
            h('label', { className: 'wj-field' }, h('span', null, t('task.target')),
              h('select', { value: target, onChange: event => setTarget(event.target.value) },
                h('option', { value: 'new_once' }, t('task.newOnce')),
                h('option', { value: 'new' }, t('task.newEach'))))),
          error === null ? null : h('p', { className: 'wj-error' }, error)))
    }

    /* ------------------------------------------------------------------ */
    /* Boundary                                                            */
    /* ------------------------------------------------------------------ */

    class Boundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
      }

      static getDerivedStateFromError() {
        return { failed: true }
      }

      componentDidCatch(error) {
        console.error('weekly-journal: panel failed', error)
      }

      render() {
        if (this.state.failed) {
          return h('div', { className: 'wj-page' },
            h('div', { className: 'wj-scroll' },
              h('div', { className: 'wj-inner' },
                h('div', { className: 'wj-state' }, this.props.t('crash')))))
        }
        return h(JournalPage, this.props)
      }
    }

    /**
     * Registered page component: draws the boundary around the page.
     * @param {object} props - slot props including `t`.
     * @returns {object} the element.
     */
    function JournalPanel(props) {
      return h(Boundary, { t: props.t || (key => key), selectPanel: props.selectPanel })
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          if (typeof document === 'undefined') return () => {}
          const style = document.createElement('style')
          style.id = 'dsh-weekly-journal-style'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'weekly-journal: styles')

        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'weekly-journal: dictionaries')
        const t = ctx.locale.bind(NS)

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'weekly-journal',
          locale: NS,
          inject: () => ({
            selectPanel: id => {
              const layout = ctx.get('layout')
              if (layout === null || layout === undefined || typeof layout.selectPanel !== 'function') {
                throw new Error('weekly-journal: the layout service is unavailable')
              }
              layout.selectPanel(id)
            },
          }),
        }, JournalPanel))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'weekly-journal',
          order: 11,
          locale: NS,
          label: () => t('panel'),
        }, JournalIcon))
      },
    }
  },
})
