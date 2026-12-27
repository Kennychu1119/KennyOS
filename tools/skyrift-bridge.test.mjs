import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createContext, runInContext } from 'node:vm'

const game = readFileSync('public/skyrift/game.js', 'utf8')
const prelude = game.slice(0, game.indexOf('function __skyFallbackImage'))
const origin = 'http://127.0.0.1:5173'
const channel = 'kennyos:skyrift'

function host(embedded) {
  const messages = []
  const redirects = []
  const listeners = new Map()
  const document = { documentElement: { dataset: {} }, pointerLockElement: null, exitPointerLock() { this.pointerLockElement = null } }
  let pauses = 0
  let translations = 0
  const parent = { postMessage(message, target) { messages.push({ message: JSON.parse(JSON.stringify(message)), target }) } }
  const window = {
    location: { origin, search: embedded ? '?embedded=1' : '', assign(path) { redirects.push(path) } },
    addEventListener(type, handler) { listeners.set(type, handler) },
    __skyPause() { pauses++ },
    __skyApplyLang() { translations++ },
  }
  window.parent = embedded ? parent : window
  const ctx = createContext({ window, document, URLSearchParams, localStorage: { getItem: () => 'en' } })
  const evaluate = expression => runInContext(expression, ctx)
  evaluate(prelude)
  function send(data, sender = parent, messageOrigin = origin) {
    listeners.get('message')?.({ origin: messageOrigin, source: sender, data })
  }
  return { messages, redirects, send, evaluate, document, pauses: () => pauses, translations: () => translations }
}

test('standalone game ignores host protocol and keeps its existing navigation', () => {
  const h = host(false)
  assert.equal(h.evaluate('__skyActive'), true)
  h.send({ channel, type: 'state', active: false, language: 'zh-CN' })
  assert.equal(h.evaluate('__skyActive'), true)
  h.evaluate('__skyLeave()')
  assert.deepEqual(h.redirects, ['/'])
  assert.deepEqual(h.messages, [])
})

test('embedded game accepts only its same-origin host, follows language and pauses without navigation', () => {
  const h = host(true)
  assert.equal(h.evaluate('__skyActive'), false)
  h.send({ channel, type: 'state', active: true }, {}, origin)
  h.send({ channel, type: 'state', active: true }, undefined, 'https://untrusted.example')
  h.send({ channel: 'unrelated', type: 'state', active: true })
  assert.equal(h.evaluate('__skyActive'), false)
  h.send({ channel, type: 'state', active: true, language: 'zh-CN' })
  assert.equal(h.evaluate('__skyActive'), true)
  assert.equal(h.document.documentElement.dataset.kennyHostedActive, 'true')
  assert.equal(h.evaluate('__skyLang'), 'zh-CN')
  assert.equal(h.translations(), 1)
  h.evaluate('__skyBoot("ready")')
  assert.deepEqual(h.messages.at(-1), { message: { channel, type: 'ready' }, target: origin })
  h.document.pointerLockElement = {}
  h.send({ channel, type: 'state', active: false, language: 'zh-CN' })
  assert.equal(h.evaluate('__skyActive'), false)
  assert.equal(h.document.pointerLockElement, null)
  assert.equal(h.document.documentElement.dataset.kennyHostedActive, 'false')
  assert.equal(h.pauses(), 1)
  h.evaluate('__skyLeave()')
  assert.deepEqual(h.messages.at(-1), { message: { channel, type: 'exit' }, target: origin })
  assert.deepEqual(h.redirects, [])
})

test('the imported game reports real boot results and skips the inactive/hidden render loop', () => {
  assert.match(game, /window\.__skyPause=d,window\.__skyRefreshDynamic=/)
  assert.match(game, /!__skyActive\|\|document\.hidden\)\{\$Z=s;return\}/)
  assert.match(game, /IZ\("menu"\)\.hidden=!1,__skyBoot\("ready"\)/)
  assert.match(game, /sN\(\)\.catch\(s=>\{console\.error\(s\),IZ\("loading"\)\.textContent=s\.message,__skyBoot\("error"\)/)
})
