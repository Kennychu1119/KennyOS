import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { preview } from 'vite'
import { browserFixture } from './browser-fixture.mjs'
import { createHandler } from '../netlify/functions/intelligence.mjs'
import { code, env, mockNetwork } from './intelligence-mock.mjs'

// This loopback-only fixture uses the real function with two injected in-process mocks.
const base = 'http://127.0.0.1:5438'
const folder = 'intelligence-screenshots.local'
const csp = /^\s*Content-Security-Policy = "([^"]+)"/m.exec(readFileSync('netlify.toml', 'utf8'))[1]
const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 5438, strictPort: true, headers: { 'Content-Security-Policy': csp } },
  plugins: [{
    name: 'intelligence-loopback-fixture',
    configurePreviewServer(vite) {
      const handle = createHandler(env, mockNetwork({ slow: true }))
      vite.middlewares.use('/api/intelligence/chat', async (incoming, outgoing) => {
        const cancellation = new AbortController()
        outgoing.once('close', () => cancellation.abort())
        const options = { method: incoming.method, headers: incoming.headers, signal: cancellation.signal }
        if (incoming.method === 'POST') Object.assign(options, { body: Readable.toWeb(incoming), duplex: 'half' })
        try {
          const result = await handle(new Request(base + '/api/intelligence/chat', options), { ip: '127.0.0.1' })
          outgoing.writeHead(result.status, Object.fromEntries(result.headers))
          if (result.body) await pipeline(Readable.fromWeb(result.body), outgoing)
          else outgoing.end()
        } catch {
          if (!outgoing.headersSent && !outgoing.destroyed) outgoing.writeHead(500).end()
        }
      })
    },
  }],
})
if (process.argv.includes('--serve')) {
  console.log('Mock-only local preview: ' + base + '/\nFixture access code: ' + code)
} else {
  process.env.KENNYOS_URL = base
  process.env.KENNYOS_LOOPBACK_ONLY = '1'
  let b
  try {
    b = await browserFixture(folder)
    const { send, js, state, waitFor, metrics, clickOn, key, screenshot } = b
    const window = '.os-window[data-app=intelligence]'
    const exists = selector => waitFor('!!document.querySelector(' + JSON.stringify(selector) + ')')
    const clickText = (selector, text) => js(`(() => {
      const button = [...document.querySelectorAll(${JSON.stringify(selector)})].find(element=>element.textContent.trim()===${JSON.stringify(text)})
      if (!button || button.disabled) throw Error('Missing enabled button: '+${JSON.stringify(text)})
      button.click()
    })()`)
    const enterText = async (selector, value) => {
      await clickOn(selector)
      await key('a', 65, 2)
      await send('Input.insertText', { text: value })
    }
    const prompt = async (value, answer = true) => {
      await enterText('.ki-compose textarea', value)
      await key('Enter', 13)
      if (answer) await waitFor("document.querySelector('.ki-code') && !document.querySelector('.ki-submit .ki-primary[type=button]')")
    }

    await send('Page.enable'); await send('Runtime.enable')
    await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.cspEvents=[];addEventListener('securitypolicyviolation', e=>cspEvents.push(e.effectiveDirective))" })
    await metrics(1440, 900)
    await send('Page.navigate', { url: base })
    await b.skipBoot(); await state('studio')
    await clickOn('.enter'); await state('monitor'); await b.aligned()
    await exists('.dock [data-app=intelligence]')
    await clickOn('[data-shortcut=intelligence]')
    await exists('.ki-welcome')
    await waitFor("document.querySelector('.ki-status')?.textContent.includes('Access code required')")
    await screenshot('01-intelligence-welcome')
    const initialWidth = await js(`document.querySelector('${window}').style.width`)
    await js(`document.querySelector('${window} .os-window-title').focus()`)
    await key('ArrowLeft', 37, 8)
    assert.notEqual(await js(`document.querySelector('${window}').style.width`), initialWidth)
    await clickOn('.ki-welcome .ki-primary')
    await exists('.ki-compose')
    await clickOn(window + ' [aria-label="Maximize KennyOS Intelligence"]')
    await exists(window + '[data-maximized=true]')
    await enterText('.ki-access input', 'incorrect-code')
    await prompt('Check invalid access', false)
    await waitFor("document.querySelector('.ki-compose').textContent.includes('access code was rejected')")
    await enterText('.ki-access input', code)
    await prompt('Explain tyre strategy')
    assert.ok(await js("document.querySelector('.ki-response table') && document.querySelector('.ki-response blockquote') ? true : false"))
    assert.equal(await js("document.querySelectorAll('.ki-response img, .ki-response a[href^=javascript]').length"), 0)
    assert.equal(await js("document.querySelector('.ki-response a').hostname"), 'example.com')
    assert.equal(await js("document.querySelector('.ki-response').textContent.includes('Fixture private reasoning')"), false)
    await screenshot('02-intelligence-conversation-mocked')
    await clickText('.ki-submit button', 'Regenerate response')
    await exists('.ki-submit .ki-primary[type=button]')
    await clickText('.ki-submit button', 'Stop')
    await waitFor("document.querySelector('.ki-compose').textContent.includes('Generation stopped')")
    await clickText('.ki-bar ~ .ki-options button', 'Rename')
    await enterText('.ki-confirm input', 'Race strategy notes')
    await clickText('.ki-confirm button', 'Save')
    await clickOn('.ki-sidebar .ki-primary')
    await prompt('Explain KennyOS')
    assert.equal(await js("document.querySelectorAll('.ki-history button').length"), 2)
    await clickText('.ki-chat-actions button', 'Delete chat')
    await clickText('.ki-confirm button', 'Confirm deletion')
    assert.equal(await js("document.querySelectorAll('.ki-history button').length"), 1)
    assert.ok(await js("document.querySelector('.ki-history').textContent.includes('Race strategy notes')"))
    assert.equal(await js("localStorage.getItem('kennyos.intelligence.v1').includes(" + JSON.stringify(code) + ")"), false)
    await clickOn(window + ' [aria-label="Minimize KennyOS Intelligence"]')
    await clickOn('.dock [data-app=intelligence]')
    await exists('.ki-compose')
    await clickOn(window + ' .os-close')
    await clickOn('.os-menu button[aria-label="Command Palette"]')
    await send('Input.insertText', { text: 'intelligence' })
    await key('Enter', 13)
    await exists('.ki-compose')
    await clickOn(window + ' .os-close')
    await clickOn('.dock [data-app=terminal]')
    await clickOn('#workspace-command')
    await send('Input.insertText', { text: 'open intelligence' })
    await key('Enter', 13)
    await exists(window + '[data-active=true]')
    await clickOn('.os-return')
    await state('studio')
    await clickOn('.direct-button')
    await state('direct')
    await exists('.ki-compose')
    await metrics(390, 844, true)
    await waitFor("innerWidth === 390 && !!document.querySelector('.ki-mobile-history')")
    await screenshot('03-intelligence-mobile-mocked')
    assert.ok(await js("document.querySelector('.ki-history').textContent.includes('Race strategy notes')"))
    assert.deepEqual(await js('window.cspEvents'), [])
    assert.deepEqual(b.exceptions, [])
    console.log('PASS: projected and direct desktop, visible shortcut, Dock, welcome, code validation, streaming, safe markup, regenerate and stop, history and deletion, maximize and restore, search, Terminal, mobile and CSP.')
  } finally {
    try { if (b) await b.close() }
    finally { await new Promise(resolve => server.httpServer.close(resolve)) }
  }
}
