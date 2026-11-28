/**
 * Loads the browser artifact under a stubbed module loader and applies it to a
 * fake Client context, so registration payloads are checked without a browser.
 */
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

const registered = []
let captured = null

globalThis.window = {
  __ModuleLoader__: {
    load(module) {
      captured = module
    },
  },
  localStorage: {
    getItem() { return null },
    setItem() {},
  },
}
globalThis.document = {
  documentElement: { lang: 'zh-CN' },
  visibilityState: 'visible',
  createElement() {
    return { textContent: '', remove() {} }
  },
  head: { appendChild() {} },
  addEventListener() {},
  removeEventListener() {},
}

class Component {
  constructor(props) { this.props = props }
}

const React = {
  createElement() { return null },
  useRef(value) { return { current: value } },
  useState(value) { return [typeof value === 'function' ? value() : value, () => {}] },
  useEffect() {},
  useCallback(fn) { return fn },
  useMemo(fn) { return fn() },
  Component,
}

await import(pathToFileURL(join(import.meta.dirname, '..', 'client.js')).href)

assert.ok(captured, 'the loader received a module')
assert.equal(captured.id, 'dsh-weekly-journal')

const mod = captured.factory(name => {
  assert.equal(name, 'react')
  return React
})

assert.deepEqual(mod.inject, ['slots', 'locale'])

const ctx = {
  effect(fn) { fn(); return () => {} },
  locale: {
    register(namespace, dictionaries) {
      assert.equal(namespace, 'weeklyJournal')
      assert.equal(typeof dictionaries.zh.panel, 'string')
      assert.equal(typeof dictionaries.en.panel, 'string')
    },
    bind() {
      return key => (key === 'panel' ? '周记' : key)
    },
  },
  slots: {
    inject(key, callback) {
      assert.ok(key === 'main' || key === 'sidebar.panellist', `unexpected slot ${key}`)
      callback()
    },
    register(options, component) {
      registered.push({ options, component })
      return () => {}
    },
  },
  get() { return undefined },
}

mod.apply(ctx)

assert.equal(registered.length, 2)
const page = registered.find(entry => entry.options.name === 'main')
const entry = registered.find(options => options.options.name === 'sidebar.panellist')

assert.equal(page.options.key, 'weekly-journal')
assert.equal(page.options.locale, 'weeklyJournal')
assert.equal(typeof page.component, 'function')

assert.equal(entry.options.id, 'weekly-journal')
assert.equal(entry.options.order, 11)
assert.equal(entry.options.label(), '周记')
assert.equal(typeof entry.component, 'function')

console.log('client shape ok')
