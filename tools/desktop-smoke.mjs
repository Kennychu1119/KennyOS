import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { browserFixture } from './browser-fixture.mjs'

const { base, send, js, waitFor, state, reload, metrics, move, click, center, clickOn, skipBoot, key, screenshot, aligned, compareWallpaper, exceptions, close } =
  await browserFixture('phase3a-screenshots.local')
const windowSelector = id => '.os-window[data-app="' + id + '"]'
const dockSelector = id => '.dock [data-app="' + id + '"]'
const rect = selector => js('(() => {const r=document.querySelector(' + JSON.stringify(selector) + ').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}})()')
const about = windowSelector('about')
const settings = windowSelector('settings')
const ctrl = 2
const meta = 4

async function waitForNode(selector) {
  await waitFor('!!document.querySelector(' + JSON.stringify(selector) + ')')
}
async function openApp(id) {
  await clickOn(dockSelector(id))
  await waitForNode(windowSelector(id) + '[data-active="true"]')
}
async function button(label) {
  await clickOn('button[aria-label="' + label + '"]')
}
async function choose(label, scope = '.os-panel') {
  const coords = await js('(() => {const node=[...document.querySelectorAll(' + JSON.stringify(scope + ' button') +
    ')].find(button=>button.textContent.trim().toLowerCase()===' + JSON.stringify(label.toLowerCase()) +
    '); if(!node)return null;const r=node.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()')
  assert.ok(coords, 'Available desktop control: ' + label)
  await click(...coords)
}
async function drag(from, to, cancel = false) {
  const [x, y] = from
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
  for (let i = 1; i <= 5; i++) {
    await send('Input.dispatchMouseEvent', {
      type: 'mouseMoved', x: x + (to[0] - x) * i / 5, y: y + (to[1] - y) * i / 5, button: 'left', buttons: 1,
    })
  }
  if (cancel) {
    await js("document.activeElement.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true}))")
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to[0], y: to[1], button: 'left', clickCount: 1 })
}
function closeTo(a, b, message) {
  assert.ok(Math.abs(a - b) < 1.1, message + ' (' + a + ' vs ' + b + ')')
}
async function fit(selector) {
  const [item, area] = await Promise.all([rect(selector), rect('.os-workspace')])
  assert.ok(item.x >= area.x - 1 && item.y >= area.y - 1
    && item.x + item.width <= area.x + area.width + 1
    && item.y + item.height <= area.y + area.height + 1, 'Window stays in workspace')
}
async function exactWindow(a, b) {
  for (const field of ['x', 'y', 'width', 'height']) closeTo(a[field], b[field], field)
}
async function keyboardPalette(modifier = ctrl) {
  await key('k', 75, modifier)
  await waitForNode('.os-overlay-palette')
  await waitFor("document.activeElement?.getAttribute('aria-label') === 'Search commands'")
}
const theme = value => waitFor("document.querySelector('.desktop').dataset.theme === '" + value + "'")
const wallpaper = value => waitFor("document.querySelector('.desktop').dataset.wallpaper === '" + value + "'")
const storageKey = 'kennyos.desktop'
const touch = async (x, y) => {
  await send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[{x,y}]})
  await send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]})
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await metrics(1440, 900)
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] })
  await send('Page.navigate', { url: base })
  await skipBoot()
  await state('studio')
  await clickOn('.enter')
  await state('monitor')
  await theme('light')
  await aligned()
  await compareWallpaper()
  assert.ok(await js("Math.abs(Date.now()-Date.parse(document.querySelector('.os-clock').dateTime))<65000"))
  assert.deepEqual(await js("[...document.querySelectorAll('.dock button')].map(button => button.dataset.app)"), ['intelligence', 'about', 'pitwall', 'atlas', 'skyrift', 'lab', 'files', 'terminal', 'github', 'contact', 'settings'])
  assert.equal(await js("document.querySelectorAll('canvas').length"), 1)
  const dockAbout = await center(dockSelector('about'))
  await move(...dockAbout)
  await waitFor("Number(document.querySelector('.dock [data-app=about]').style.getPropertyValue('--dock-scale')) > 1.14")
  await openApp('about')
  await move(40, 85)
  await waitFor("document.querySelector('.dock [data-app=about]').style.getPropertyValue('--dock-scale') === '1'")
  await screenshot('07-projected-monitor')
  const original = await rect(about)
  const [x, y] = await center(about + ' .os-window-title')
  await drag([x, y], [x + 99, y + 55])
  const moved = await rect(about)
  closeTo(moved.x, original.x + 99, 'Drag x')
  closeTo(moved.y, original.y + 55, 'Drag y')
  const resizeAt = await center(about + ' .os-resize')
  await drag(resizeAt, [resizeAt[0] + 64, resizeAt[1] + 35])
  const resized = await rect(about)
  closeTo(resized.x, moved.x, 'Resize keeps x')
  closeTo(resized.y, moved.y, 'Resize keeps y')
  closeTo(resized.width, moved.width + 64, 'Resize width')
  closeTo(resized.height, moved.height + 35, 'Resize height')

  const cancelAt = await center(about + ' .os-window-title')
  await drag(cancelAt, [cancelAt[0] + 67, cancelAt[1] - 28], true)
  await exactWindow(await rect(about), resized)
  await clickOn(about + ' .os-window-title')
  await key('ArrowRight', 39)
  closeTo((await rect(about)).x, resized.x + 18, 'Arrow key movement')
  await key('ArrowRight', 39, 8)
  closeTo((await rect(about)).width, resized.width + 18, 'Shift/arrow sizing')
  await fit(about)

  await openApp('settings')
  await openApp('pitwall')
  assert.equal(await js("document.querySelectorAll('.os-window').length"), 3)
  await screenshot('03-overlapping-windows')
  const aboutLocation = await rect(about)
  await click(aboutLocation.x + 16, aboutLocation.y + 17)
  await waitForNode(about + '[data-active="true"]')
  assert.ok(await js("Number(document.querySelector('.os-window[data-app=about]').style.zIndex) > Number(document.querySelector('.os-window[data-app=settings]').style.zIndex)"))
  await button('Minimize About')
  await waitFor("document.querySelector('.dock [data-app=about]').dataset.minimized === 'true'")
  assert.equal(await js("!!document.querySelector('.os-window[data-app=about]')"), false)
  await openApp('about')
  await exactWindow(await rect(about), aboutLocation)

  await button('Maximize About')
  await exactWindow(await rect(about), await rect('.os-workspace'))
  await button('Restore About')
  await exactWindow(await rect(about), aboutLocation)
  await openApp('pitwall')
  await button('Close PITWALL')
  await waitFor("!document.querySelector('.os-window[data-app=pitwall]')")
  assert.equal(await js("document.querySelector('.dock [data-app=pitwall]').dataset.running"), 'false')
  console.log('PASS: projected bounds, pointer drag/resize/cancel, keyboard geometry, stacking, Dock and window lifecycle')

  await button('Control Center')
  await waitForNode('.os-overlay-center')
  await screenshot('04-control-center')
  await choose('dark')
  await theme('dark')
  await choose('Light Field')
  await wallpaper('field')
  await choose('night')
  await waitFor("document.querySelector('main').dataset.lighting === 'night'")
  await keyboardPalette()
  await screenshot('05-command-palette')
  await send('Input.insertText', { text: 'open terminal' })
  await waitForNode('#command-terminal')
  await key('ArrowDown', 40)
  await key('Enter', 13)
  await waitForNode(windowSelector('terminal'))
  assert.equal(await js("!!document.querySelector('.os-overlay')"), false)

  await keyboardPalette(meta)
  await key('Escape', 27)
  assert.equal(await js("document.querySelector('main').dataset.camera"), 'monitor')
  assert.equal(await js("!!document.querySelector('.os-overlay')"), false)
  await clickOn('.os-system-trigger')
  await waitForNode('.os-overlay-system')
  await key('Escape', 27)
  assert.equal(await js("document.querySelector('main').dataset.camera"), 'monitor')
  await compareWallpaper()
  await key('Escape', 27)
  await state('studio')
  await clickOn('.enter')
  await state('monitor')
  await waitForNode(windowSelector('terminal'))
  await exactWindow(await rect(about), aboutLocation)
  await theme('dark')
  await wallpaper('field')
  await metrics(1024, 730)
  await waitFor("Math.abs(document.querySelector('.desktop-layer').getBoundingClientRect().right + document.querySelector('.desktop-layer').getBoundingClientRect().left - innerWidth) < .1")
  await aligned()
  await fit(settings)
  await metrics(1440, 900)
  await waitFor("document.querySelector('.os-workspace').clientWidth > 1150")
  await exactWindow(await rect(about), aboutLocation)
  console.log('PASS: appearance, wallpaper parity, Control Center, Ctrl/Cmd+K, keyboard search, Escape priority and persistent projection state')

  await button('Return to Studio')
  await state('studio')
  await clickOn('.direct-button')
  await state('direct')
  await waitForNode(settings)
  await keyboardPalette()
  await send('Input.insertText', { text: 'reset desktop' })
  await key('Enter', 13)
  await waitFor("document.querySelectorAll('.os-window').length === 0")
  await openApp('about')
  await move(60, 75)
  await screenshot('02-dark-desktop')
  await button('Control Center')
  await choose('light')
  await theme('light')
  await choose('Fusion')
  await wallpaper('fusion')
  await key('Escape', 27)
  await screenshot('01-light-desktop')
  await openApp('settings')
  await waitForNode(settings + ' .os-preferences')
  await choose('Reduce', settings)
  assert.equal(await js("document.querySelector('.desktop').dataset.reduced"), 'true')
  await choose('Follow system', settings)

  await metrics(390, 844, true)
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await reload()
  await skipBoot()
  await state('studio')
  await touch(...await center('.studio-controls .enter'))
  await state('monitor')
  await exactWindow(await rect('.desktop-layer'), { x: 0, y: 0, width: 390, height: 844 })
  await waitForNode(settings)
  assert.equal(await js("document.querySelectorAll('.os-window').length"), 1)
  await exactWindow(await rect(settings), await rect('.os-workspace'))
  assert.equal(await js("document.querySelectorAll('.scene-host canvas').length"), 1)
  await screenshot('06-mobile-application')
  await touch(...await center(dockSelector('about')))
  await waitForNode(about)
  assert.equal(await js("document.querySelectorAll('.os-window').length"), 1)
  await exactWindow(await rect(about), await rect('.os-workspace'))
  console.log('PASS: shared direct mode, layout reset, settings, reload persistence and mobile single-window touch layout')

  await js('localStorage.setItem(' + JSON.stringify(storageKey) + ', "invalid JSON")')
  await reload()
  await skipBoot()
  await state('studio')
  await clickOn('.direct-button')
  await state('direct')
  await theme('light')
  await wallpaper('fusion')
  assert.equal(await js("document.querySelectorAll('.os-window').length"), 0)
  await js('localStorage.setItem(' + JSON.stringify(storageKey) + ', JSON.stringify({version:1,preferences:{theme:"bad",wallpaper:"not-installed",motion:"bad",parallax:"false"},windows:[{id:"__proto__",rect:{x:1,y:1,width:400,height:400},minimized:false,maximized:false},{id:"about",rect:{x:1,y:1,width:-99,height:30},minimized:false,maximized:false}]}))')
  await reload()
  await skipBoot()
  await state('studio')
  await clickOn('.direct-button')
  await state('direct')
  await theme('light')
  assert.equal(await js("document.querySelectorAll('.os-window').length"), 0)

  await metrics(1440, 900)
  await send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
  await send('Page.addScriptToEvaluateOnNewDocument', {source:
    "const native=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(type,...options){return type.startsWith('webgl')?null:native.call(this,type,...options)}"
  })
  await reload()
  await skipBoot()
  await state('direct')
  await waitForNode('.desktop-notice')
  await theme('dark')
  await openApp('settings')
  assert.equal(await js("document.querySelector('.desktop').dataset.reduced"), 'true')
  assert.equal(await js("getComputedStyle(document.querySelector('.os-dock-launch')).animationDuration"), '0s')
  assert.equal(await js("!!document.querySelector('.os-return')"), false)
  assert.deepEqual(exceptions, [])
  console.log('PASS: invalid localStorage recovery, System appearance, Reduced Motion, and WebGL fallback')
} finally {
  await close()
}
