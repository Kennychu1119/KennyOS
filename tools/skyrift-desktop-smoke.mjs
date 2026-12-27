// Run after building, against the approved loopback Vite preview.
// KENNYOS_URL=http://127.0.0.1:4173/ KENNYOS_LOOPBACK_ONLY=1 node tools/skyrift-desktop-smoke.mjs
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { browserFixture } from './browser-fixture.mjs'

assert.equal(process.env.KENNYOS_LOOPBACK_ONLY, '1', 'Use the isolated browser fixture')
const b = await browserFixture('skyrift-desktop-screenshots.local')
const { base, send, js, waitFor, state, metrics, click, clickOn, skipBoot, aligned, screenshot, close, exceptions } = b
const app = '.os-window[data-app="skyrift"]'
const frame = app + ' iframe'
const frameExpr = 'document.querySelector(' + JSON.stringify(frame) + ')'
const child = frameExpr + '?.contentDocument'
const ready = 'document.querySelector(".skyrift-app")?.dataset.status === "ready"'
const exists = selector => waitFor('!!document.querySelector(' + JSON.stringify(selector) + ')')

async function waitReady() {
  for (let attempt = 0; attempt < 90; attempt++) {
    if (await js(ready)) return
    const status = await js('document.querySelector(".skyrift-app")?.dataset.status')
    if (status === 'error' || status === 'timeout') throw Error('Embedded SKYRIFT: ' + status)
    await sleep(500)
  }
  throw Error('Embedded game readiness timed out')
}
async function childClick(selector) {
  const point = await js('(() => { const f = ' + frameExpr + '; const node = f.contentDocument.querySelector(' +
    JSON.stringify(selector) + '); const a = f.getBoundingClientRect(), r = node.getBoundingClientRect(); return [a.x+r.x+r.width/2,a.y+r.y+r.height/2] })()')
  await click(...point)
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await metrics(1440, 900)
  await send('Page.navigate', { url: new URL('?skyrift=local', base).href })
  await skipBoot()
  await state('studio')

  await clickOn('.object-menu summary')
  await js('[...document.querySelectorAll(".object-menu nav button")].find(b => b.textContent === "SKYRIFT").click()')
  await state('inspection')
  assert.equal(await js('document.querySelector("main").dataset.inspection'), 'skyrift')
  await clickOn('.skyrift-launch button')
  await state('monitor')
  await aligned()
  await exists(app + '[data-maximized="true"]')
  await waitReady()
  assert.equal(await js(frameExpr + '.contentWindow.location.pathname'), '/skyrift/index.html')
  assert.ok(await js(child + '.getElementById("menu").hidden === false'))
  assert.equal(await js('document.querySelectorAll(".scene-host canvas").length'), 1)
  await screenshot('01-projected-skyrift-lobby')

  await childClick('#train')
  await waitFor(child + '?.getElementById("hud")?.hidden === false')
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await waitFor(child + '?.getElementById("pause")?.hidden === false')
  await screenshot('02-projected-skyrift-pause')

  await js('window.gameFrame = ' + frameExpr)
  await js('document.querySelector(' + JSON.stringify(app + ' button[aria-label="Minimize SKYRIFT"]') + ').click()')
  await waitFor('document.querySelector(' + JSON.stringify(app) + ').hidden')
  await clickOn('.dock [data-app="skyrift"]')
  await waitFor('!document.querySelector(' + JSON.stringify(app) + ').hidden')
  assert.ok(await js('window.gameFrame === ' + frameExpr), 'Minimizing preserves the same game document')
  assert.ok(await js(child + '.getElementById("pause").hidden === false'))

  await childClick('#pause [data-kenny]')
  await waitFor('!document.querySelector(' + JSON.stringify(app) + ')')
  await state('monitor')
  await clickOn('.os-return')
  await state('studio')

  await clickOn('.direct-button')
  await state('direct')
  await clickOn('[data-shortcut=skyrift]')
  await waitReady()
  assert.equal(await js('document.querySelectorAll(".scene-host canvas").length'), 0)
  await screenshot('03-direct-skyrift-lobby')
  await childClick('#backKenny')
  await waitFor('!document.querySelector(' + JSON.stringify(app) + ')')
  await state('direct')
  await metrics(390, 844, true)
  await clickOn('[data-shortcut=skyrift]')
  await waitReady()
  const r = await js('(() => { const r=' + frameExpr + '.getBoundingClientRect(); return { w:r.width,h:r.height,vw:innerWidth,vh:innerHeight } })()')
  assert.ok(r.w <= r.vw && r.h <= r.vh && r.w > 200 && r.h > 250)
  await screenshot('04-mobile-skyrift-lobby')
  await childClick('#backKenny')
  await waitFor('!document.querySelector(' + JSON.stringify(app) + ')')
  assert.deepEqual(exceptions, [])
  console.log('PASS: booth-to-monitor, real in-desktop game, training, minimize/restore, return, direct desktop and mobile lobby.')
} finally {
  await close()
}
