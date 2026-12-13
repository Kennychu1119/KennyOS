import assert from 'node:assert/strict'
import { browserFixture } from './browser-fixture.mjs'

const { base, send, pauseRequests, js, waitFor, state, reload, metrics, center, clickOn, key, screenshot, exceptions, close } =
  await browserFixture('phase3c-screenshots.local')

const consoleVisible = "!!document.querySelector('.boot-console')"
const enterStudio = "document.querySelector('.boot-final')?.textContent.includes('Enter-Studio')"
const now = () => js('Math.round(performance.now())')
const mode = value => waitFor("document.querySelector('.boot-console')?.dataset.mode === " + JSON.stringify(value))
const output = text => waitFor("document.querySelector('.boot-log')?.textContent.includes(" + JSON.stringify(text) + ")")
const gate = () => waitFor("!!document.querySelector('.boot-start')")
const closed = () => waitFor('!' + consoleVisible)

async function inject(source) {
  return (await send('Page.addScriptToEvaluateOnNewDocument', { source })).identifier
}

async function firstVisit() {
  await reload()
  await mode('full')
}

async function touch(selector) {
  const [x, y] = await center(selector)
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await metrics(1440, 900)
  const target = new URL(base)
  target.searchParams.set('studio-test', '')
  const slowOptional = await inject(
    "const request = window.fetch; const assets = new Promise(resolve => { window.releaseStudioAssets = resolve }); " +
    "window.fetch = (url, options) => /c-prism\\.glb|walnut-color\\.jpg/.test(String(url)) ? assets.then(() => request(url, options)) : request(url, options); " +
    "window.studioArrivals = 0; new MutationObserver(records => { for (const r of records) { if (r.oldValue === 'arriving' && r.target.dataset.camera === 'studio') window.studioArrivals++ } }).observe(document, {subtree:true, attributes:true, attributeOldValue:true, attributeFilter:['data-camera']});"
  )
  await send('Page.navigate', { url: target.href })
  await mode('full')
  await screenshot('01-initial-terminal', 0)
  assert.ok(await js("document.querySelector('main').inert"))
  await output('Optional C-PRISM GLB is loading')
  await screenshot('02-resource-loading-console', 0)
  await gate()
  const firstGateMs = await now()
  const readinessMs = await js("Number(document.querySelector('.boot-log').textContent.match(/completed in (\\d+) ms/)[1])")
  await output('First studio frame rendered.')
  assert.equal(await js("document.querySelector('main').dataset.camera"), 'arriving')
  assert.equal(await js("document.querySelectorAll('canvas').length"), 1)
  await js("window.firstStudioRenderer = window.__kennyStudio.renderer; window.releaseStudioAssets(); void 0")
  await output('Optional C-PRISM GLB applied.')
  await output('3 optional material maps applied.')
  await screenshot('04-start-confirmation', 0)
  const enteredAt = await now()
  await key('Enter', 13)
  await waitFor(enterStudio)
  await screenshot('03-completed-console', 0)
  await closed()
  const afterEnterMs = await now()
  await screenshot('05-studio-after-transition', 0)
  await state('studio')
  assert.equal(await js('window.studioArrivals'), 1)
  console.log('First visit (navigation clock): gate ' + firstGateMs + ' ms; essentials (app clock): ' + readinessMs + ' ms; START-to-reveal ' + (afterEnterMs - enteredAt) + ' ms')
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: slowOptional })

  await clickOn('.enter')
  await state('monitor')
  await clickOn('.dock [data-app="about"]')
  await waitFor("!!document.querySelector('.os-window[data-app=about]')")
  await clickOn('.dock [data-app="terminal"]')
  await waitFor("!!document.querySelector('#workspace-command')")
  await clickOn('#workspace-command')
  await send('Input.insertText', { text: 'reboot' })
  await key('Enter', 13)
  await mode('replay')
  await gate()
  await clickOn('.boot-start')
  await closed()
  await state('monitor')
  assert.equal(await js('window.firstStudioRenderer === window.__kennyStudio.renderer'), true)
  assert.equal(await js('window.studioArrivals'), 1)
  assert.ok(await js("document.querySelector('.os-window[data-app=about]') && document.querySelector('.terminal-transcript').textContent.includes('reboot')"))
  await clickOn('.dock [data-app="settings"]')
  await waitFor("!!document.querySelector('.os-replay')")
  await js("document.querySelector('.os-replay').scrollIntoView()")
  await clickOn('.os-replay')
  await mode('replay')
  await key('Escape', 27)
  await closed()
  await state('monitor')
  assert.equal(await js('window.firstStudioRenderer === window.__kennyStudio.renderer'), true)
  console.log('PASS: Enter, START button, Settings replay and reboot preserve the renderer, one arrival and desktop session')

  await reload()
  await mode('full')
  await gate()
  assert.equal(await js("document.querySelector('.boot-actions .sound-toggle')?.getAttribute('aria-label')"), 'Enable sound')
  await clickOn('.boot-start')
  await closed()
  await state('studio')
  assert.equal(await js("document.querySelector('.studio-language .sound-toggle')?.getAttribute('aria-label')"), 'Mute music')
  console.log('PASS: refresh runs full startup and START enables sound')

  // Suspend the actual module request while testing Skip Boot.
  const runtime = await pauseRequests(url => /\/(?:src\/studio\/runtime\.ts|assets\/runtime-[^/]+\.js)$/.test(new URL(url).pathname))
  await firstVisit()
  await waitFor("document.querySelector('.boot-console')?.dataset.ready === 'false'")
  await clickOn('.boot-skip')
  await output('Waiting for the studio runtime module...')
  assert.ok(await js(consoleVisible))
  assert.equal(await js("document.querySelectorAll('canvas').length"), 0)
  assert.ok(runtime.count, 'Runtime module request was paused')
  await runtime.resume()
  await closed()
  await state('studio')
  console.log('PASS: repeat visit and Skip Boot while the required runtime module is still loading')

  const failures = await inject(
    "const request = window.fetch; window.fetch = (url, options) => /c-prism\\.glb|walnut-color\\.jpg/.test(String(url)) ? Promise.resolve(new Response(null, {status:404})) : request(url, options);"
  )
  await firstVisit()
  await gate()
  await output('Procedural model retained.')
  await output('walnut-color.jpg. Base material channels retained.')
  await key('Escape', 27)
  await closed()
  await state('studio')
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: failures })
  console.log('PASS: missing optional GLB and texture report real retained fallbacks')

  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  const noWebgl = await inject(
    "const native = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type,...args) { return type.startsWith('webgl') ? null : native.call(this,type,...args) };"
  )
  await firstVisit()
  await gate()
  await output('WebGL renderer could not be created.')
  await output('Direct desktop selected.')
  assert.equal(await js("getComputedStyle(document.querySelector('.boot-cursor')).animationName"), 'none')
  await clickOn('.boot-start')
  await closed()
  await state('direct')
  assert.ok(await js("!!document.querySelector('.desktop-notice')"))
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noWebgl })

  await metrics(390, 844, true)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await firstVisit()
  await gate()
  await screenshot('06-mobile-boot', 0)
  assert.equal(await js("document.querySelectorAll('.scene-host canvas').length"), 1)
  await touch('.boot-start')
  await closed()
  await state('studio')
  assert.deepEqual(exceptions, [])
  console.log('PASS: Reduced Motion, WebGL initialization failure and touch-first mobile startup')
} finally {
  await close()
}
