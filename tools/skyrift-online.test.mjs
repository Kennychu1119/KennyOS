import test from 'node:test'
import assert from 'node:assert/strict'
import { gameFrameUrl, initialGameSource, keepGameFrame, readGameMessage, skyriftChannel } from '../src/desktop/skyriftBridge.ts'
import { site } from '../src/site.ts'
import { documentHeaders } from './document-headers.ts'

const online = 'https://skyrift.kennyos.com'
const host = 'https://kennyos.com/'

test('public desktop uses the configured production site and loopback tests can explicitly use backup', () => {
  assert.equal(site.skyrift.url, online + '/')
  assert.equal(gameFrameUrl(site.skyrift.url, host).href, online + '/?embedded=1')
  assert.equal(gameFrameUrl(site.skyrift.backupUrl, host).href, host + 'skyrift/index.html?embedded=1')
  assert.equal(initialGameSource({ hostname: 'kennyos.com', search: '?skyrift=local' }), 'online')
  assert.equal(initialGameSource({ hostname: 'localhost', search: '' }), 'online')
  assert.equal(initialGameSource({ hostname: '127.0.0.1', search: '?skyrift=local' }), 'local')
})

test('messages must match the selected frame and exact remote origin', () => {
  const child = {}
  const data = { channel: skyriftChannel, type: 'ready' }
  const event = { source: child, origin: online, data }
  assert.deepEqual(readGameMessage(event, child, online), { type: 'ready' })
  assert.equal(readGameMessage(event, child, new URL(host).origin), null)
  assert.equal(readGameMessage({ ...event, origin: online + '.example' }, child, online), null)
  assert.equal(readGameMessage({ ...event, source: {} }, child, online), null)
  assert.equal(readGameMessage({ ...event, data: null }, child, online), null)
  assert.equal(readGameMessage({ ...event, data: { ...data, type: 'language', language: 'other' } }, child, online), null)
  assert.deepEqual(readGameMessage({ ...event, data: { ...data, type: 'language', language: 'zh-CN' } }, child, online), { type: 'language', language: 'zh-CN' })
  assert.deepEqual(readGameMessage({ ...event, data: { ...data, type: 'exit' } }, child, online), { type: 'exit' })
})

test('unlinked online games are destroyed on focus loss; linked games retain their session', () => {
  assert.equal(keepGameFrame(false, false, false), false)
  assert.equal(keepGameFrame(true, true, false), true)
  assert.equal(keepGameFrame(true, false, false), false)
  assert.equal(keepGameFrame(true, false, true), true)
})

test('CSP permits only the fixed game domain and local fallback, with no change to script or ancestor security', () => {
  for (const path of ['/', '/index.html']) {
    const headers = documentHeaders(path)
    const policy = headers['Content-Security-Policy']
    assert.equal(headers['X-Frame-Options'], 'DENY')
    assert.equal(policy.split('; ').find(part => part.startsWith('frame-src ')), "frame-src 'self' " + online)
    assert.match(policy, /script-src 'self';/)
    assert.match(policy, /frame-ancestors 'none'/)
    assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/)
  }
  assert.equal(documentHeaders('/skyrift/index.html')['X-Frame-Options'], 'SAMEORIGIN')
})
import { createKennyOSHost } from './skyrift-host-client.mjs'

test('optional game-side client waits for the trusted production parent and reports actual readiness', () => {
  const sent = []
  const callbacks = []
  const listeners = new Map()
  const parent = { postMessage: (message, origin) => sent.push({ message, origin }) }
  const win = {
    parent, location: { search: '?embedded=1' },
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name),
  }
  const doc = { pointerLockElement: {}, exitPointerLock() { this.pointerLockElement = null } }
  const api = createKennyOSHost({ onActiveChange: value => callbacks.push(value) }, win, doc)
  assert.equal(api.active, false)
  api.ready()
  assert.deepEqual(sent, [])
  const state = { channel: skyriftChannel, type: 'state', active: true }
  listeners.get('message')({ source: parent, origin: 'https://evil.example', data: state })
  listeners.get('message')({ source: {}, origin: 'https://kennyos.com', data: state })
  assert.deepEqual(sent, [])
  listeners.get('message')({ source: parent, origin: 'https://kennyos.com', data: state })
  assert.equal(api.active, true)
  assert.deepEqual(sent.at(-1), { message: { channel: skyriftChannel, type: 'ready' }, origin: 'https://kennyos.com' })
  listeners.get('message')({ source: parent, origin: 'https://kennyos.com', data: { ...state, active: false } })
  assert.equal(api.active, false)
  assert.deepEqual(callbacks, [true, false])
  assert.equal(doc.pointerLockElement, null)
  api.exit()
  assert.equal(sent.at(-1).message.type, 'exit')
  api.dispose()
  assert.equal(listeners.size, 0)
})
