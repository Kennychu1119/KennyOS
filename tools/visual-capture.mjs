import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { browserFixture } from './browser-fixture.mjs'

const output = process.env.KENNYOS_SCREENSHOTS ?? 'phase4a-screenshots.local'
const { base, send, js, waitFor, state, metrics, clickOn, key, screenshot, aligned, exceptions, close } =
  await browserFixture(output)
const target = new URL(base)
target.searchParams.set('studio-test', '')
const readings = {}
const production = process.env.KENNYOS_PRODUCTION === '1'

const has = selector => waitFor('!!document.querySelector(' + JSON.stringify(selector) + ')')
const probe = 'window.__kennyStudio.'
const app = id => '.os-window[data-app="' + id + '"]'
async function press(selector, label) {
  const pressed = await js('(() => { const node = [...document.querySelectorAll(' + JSON.stringify(selector) +
    ')].find(item => item.textContent.trim() === ' + JSON.stringify(label) + '); if (!node) return false; node.click(); return true })()')
  assert.ok(pressed, label)
}
async function inspect(label, id) {
  await clickOn('.object-menu summary')
  await press('.object-menu nav button', label)
  await state('inspection')
  await waitFor('document.querySelector("main").dataset.inspection === ' + JSON.stringify(id))
}
async function back() {
  await key('Escape', 27)
  await state('studio')
}
async function frame(name) {
  await screenshot(name)
  if (production) return
  const info = await js(probe + 'renderer.info.render')
  readings[name] = { calls: info.calls, triangles: info.triangles, points: info.points, lines: info.lines }
}
async function open(id) {
  await clickOn('.dock [data-app="' + id + '"]')
  await has(app(id) + '[data-active=true]')
}
async function closeApp(id) {
  await js('document.querySelector(' + JSON.stringify(app(id) + ' .os-close') + ').click()')
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await metrics(1440, 900)
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' },
  ] })
  await send('Page.navigate', { url: target.href })
  await has('.boot-start')
  await screenshot('00-boot-console')
  await clickOn('.boot-start')
  await state('studio')
  if (production) {
    assert.equal(await js("typeof window.__kennyStudio"), 'undefined')
    await waitFor("performance.getEntriesByType('resource').some(entry => /studio-wall-photo.*\\.jpg/.test(entry.name))")
  } else {
    await waitFor(probe + 'studio.prism.children.length === 2')
    await waitFor('!!' + probe + 'scene.getObjectByName("studio-wall-photo").material.map')
    await waitFor(probe + 'renderer.info.render.triangles > 100')
  }
  await frame('01-day-studio')
  await press('.lighting-switch button', 'Night')
  await frame('02-night-studio')
  await press('.lighting-switch button', 'Day')
  await inspect('PITWALL', 'pitwall')
  await frame('03-pitwall-model')
  await back()
  await inspect('C-PRISM', 'prism')
  await frame('04-prism')
  await press('.inspection-dock button', 'Deconstruct')
  await frame('05-prism-exploded')
  await back()
  await inspect('Atlas Research', 'atlas')
  await press('.atlas-nodes button', 'Evidence')
  await frame('06-atlas-object')
  await back()
  await inspect('Wall photo', 'artwork')
  await has('.artwork-caption')
  await frame('17-wall-photo')
  await back()

  await clickOn('.enter')
  await state('monitor')
  await aligned()
  await frame('07-projected-monitor')
  await screenshot('08-light-desktop')
  await js("document.querySelector('[data-shortcut=showcase]').click()")
  await has(app('showcase'))
  await press('.showcase-app nav button', 'Projects')
  await screenshot('10-showcase')
  await closeApp('showcase')
  await open('pitwall')
  await press('[data-project=pitwall] .workbench-options button', 'Extend stint')
  await screenshot('11-pitwall-app')
  await closeApp('pitwall')
  await open('atlas')
  await press('.atlas-tools button', 'Evidence notes')
  await press('.atlas-graph button', 'Source notes')
  await screenshot('12-atlas-app')
  await closeApp('atlas')
  await open('files')
  await screenshot('13-files')
  await closeApp('files')
  await open('terminal')
  await clickOn('#workspace-command')
  await send('Input.insertText', { text: 'ls projects' })
  await key('Enter', 13)
  await waitFor("document.querySelector('.terminal-transcript').textContent.includes('atlas-field-guide.txt')")
  await screenshot('14-terminal')
  await closeApp('terminal')
  await clickOn('.os-menu button[aria-label="Control Center"]')
  await press('.os-overlay-center .os-switch button', 'dark')
  await key('Escape', 27)
  await screenshot('09-dark-desktop')
  await clickOn('.os-system-trigger')
  await screenshot('15-system-menu')
  await key('Escape', 27)

  const resources = await js("performance.getEntriesByType('resource').filter(x => /studio-assets\\/|studio-wall-photo/.test(x.name)).map(x => ({ file: new URL(x.name).pathname.split('/').at(-1), bodyBytes: x.encodedBodySize, transferBytes: x.transferSize }))")
  await metrics(390, 844, true)
  await state('monitor')
  await open('atlas')
  await screenshot('16-mobile')
  assert.deepEqual(exceptions, [])
  writeFileSync(join(output, 'measurements.json'), JSON.stringify({ viewport: [1440, 900], renderer: 'Edge Chromium software WebGL', readings, resources }, null, 2))
  console.log(JSON.stringify({ readings, resources }))
} finally {
  await close()
}
