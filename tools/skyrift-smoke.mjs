import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { preview } from 'vite'
import { browserFixture } from './browser-fixture.mjs'

const standalone = !process.env.KENNYOS_URL
let server
if (standalone) {
  server = await preview({
    preview: { host: '127.0.0.1', port: 5458, strictPort: true },
  })
  process.env.KENNYOS_URL = 'http://127.0.0.1:5458/'
  process.env.KENNYOS_LOOPBACK_ONLY = '1'
}

const screenshotDir = process.env.KENNYOS_SCREENSHOTS ?? 'skyrift-screenshots.local'
mkdirSync(screenshotDir, { recursive: true })
const b = await browserFixture(screenshotDir)
const { base, send, on, js, waitFor, metrics, click, clickOn, exceptions, close } = b

async function snap(name) {
  await sleep(100)
  // Briefly freeze RAF and CSS animations so SwiftShader software compositing commits the rendered frame immediately.
  await js(`(() => {
    document.getAnimations().forEach(a => a.pause());
    window.__origRAF = window.requestAnimationFrame;
    window.__queuedRAF = [];
    window.requestAnimationFrame = cb => { window.__queuedRAF.push(cb); return 0; };
  })()`)
  await sleep(60)
  const { data } = await send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })
  await js(`(() => {
    window.requestAnimationFrame = window.__origRAF;
    const q = window.__queuedRAF.splice(0);
    q.forEach(cb => window.requestAnimationFrame(cb));
    document.getAnimations().forEach(a => a.play());
  })()`)
  writeFileSync(join(screenshotDir, name + '.png'), Buffer.from(data, 'base64'))
}

async function pressKey(code, keyName = code, vk = 0) {
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: keyName, code, windowsVirtualKeyCode: vk })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk })
}

try {
  // 1. Verify /skyrift, /skyrift/, and /skyrift/index.html routing
  const noSlash = await fetch(new URL('/skyrift', base), { redirect: 'manual' })
  assert.equal(noSlash.status, 302)
  assert.equal(noSlash.headers.get('location'), '/skyrift/')
  for (const route of ['/skyrift/', '/skyrift/index.html']) {
    const res = await fetch(new URL(route, base))
    assert.equal(res.status, 200)
    const html = await res.text()
    assert.ok(html.includes('SKYRIFT'), `Expected SKYRIFT HTML at ${route}`)
    assert.ok(!html.includes('/src/main.tsx'), `Unexpected root SPA fallback at ${route}`)
  }

  const consoleErrors = []
  const consoleWarnings = []
  const failedRequests = []
  const requestedUrls = []
  const requestUrlsById = new Map()
  on('Runtime.consoleAPICalled', p => {
    const text = p.args.map(a => a.value ?? a.description ?? '').join(' ')
    if (p.type === 'error') consoleErrors.push(text)
    if (p.type === 'warning') consoleWarnings.push(text)
  })
  on('Log.entryAdded', p => {
    if (p.entry.level === 'error') consoleErrors.push(`${p.entry.source}: ${p.entry.text} (${p.entry.url ?? ''})`)
  })
  on('Network.requestWillBeSent', p => {
    requestedUrls.push(p.request.url)
    requestUrlsById.set(p.requestId, p.request.url)
  })
  on('Network.loadingFailed', p => {
    const reqUrl = requestUrlsById.get(p.requestId) ?? ''
    // Only ignore a denied proxy connection outside the app origin; local failures must fail the suite.
    const appRequest = reqUrl && URL.parse(reqUrl)?.origin === new URL(base).origin
    if (p.errorText !== 'net::ERR_PROXY_CONNECTION_FAILED' || !reqUrl || appRequest) {
      failedRequests.push({ errorText: p.errorText, type: p.type, url: reqUrl })
    }
  })

  await send('Page.enable')
  await send('Runtime.enable')
  await send('Log.enable')
  await send('Network.enable')
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: 'window.cspEvents=[];addEventListener("securitypolicyviolation", e => window.cspEvents.push(e.effectiveDirective + ":" + e.blockedURI))',
  })

  // 2. Desktop load at /skyrift/ — verify textures, deduplicated concrete.webp cache, WebGL2 state, zero errors
  await metrics(1280, 720)
  await send('Page.navigate', { url: new URL('/skyrift/', base).href })
  await waitFor('document.getElementById("menu")?.hidden === false')

  const concreteFetches = requestedUrls.filter(u => u.endsWith('/skyrift/concrete.webp')).length
  assert.equal(concreteFetches, 1, 'THREE.Cache should fetch concrete.webp only once')
  for (const tex of ['harbor.webp', 'alloy.webp', 'storm.webp', 'concrete.webp', 'tarmac.webp', 'barlow-1.woff2', 'barlow-2.woff2']) {
    assert.ok(requestedUrls.some(u => u.endsWith('/skyrift/' + tex)), `Expected asset ${tex} to load`)
  }
  assert.equal(await js('document.getElementById("world").getContext("webgl2").getError()'), 0)
  await snap('01-lobby-zh')

  // 3. Bilingual toggle (ZH -> EN -> ZH -> EN) and localStorage sync with KennyOS
  await clickOn('#langBtn')
  await waitFor('document.documentElement.lang === "en"')
  assert.equal(await js('localStorage.getItem("kennyos.language")'), 'en')
  assert.equal(await js('document.querySelector("#start span")?.textContent'), 'START CHALLENGE')
  assert.equal(await js('document.querySelector("#train span")?.textContent'), 'FREE TRAINING')
  await snap('02-lobby-en')

  // Switch quality to Performance ('low') on SwiftShader so headless frame capture stays responsive after high-quality compile succeeded
  await clickOn('#prefs')
  await waitFor('document.getElementById("options")?.open === true')
  await js('(() => { const q = document.getElementById("quality"); q.value = "low"; q.dispatchEvent(new Event("input")); })()')
  await clickOn('#options [data-close]')
  await waitFor('document.getElementById("options")?.open === false')

  // 4. Enter Cloud Harbor 07 Free Training & verify movement, camera, grapple, weapons, inspect, pause/resume
  // Use 960x540 while the live WebGL2 loop runs under SwiftShader so headless CDP frame capture stays well within budget.
  await metrics(960, 540)
  await clickOn('#train')
  await waitFor('document.getElementById("hud")?.hidden === false')
  assert.equal(await js('document.getElementById("timer")?.textContent'), 'FREE PLAY')
  assert.equal(await js('document.getElementById("activeGun")?.textContent'), 'VX-30')
  assert.equal(await js('document.getElementById("mode")?.textContent'), 'AUTO')

  // Camera look via synthetic mousemove with movementX
  const initialBearing = await js('document.getElementById("bearing")?.textContent')
  await js('document.dispatchEvent(new MouseEvent("mousemove", { movementX: 280, movementY: -20 }))')
  await waitFor(`document.getElementById("bearing")?.textContent !== ${JSON.stringify(initialBearing)}`)

  // Movement + Dash
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 })
  await pressKey('ShiftLeft', 'Shift', 16)
  await waitFor('parseFloat(document.getElementById("speed")?.textContent || "0") > 4')
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 })

  // Fire VX-30 rifle & reload
  await click(480, 270)
  await waitFor('Number(document.getElementById("ammo")?.textContent) < 30')
  await pressKey('KeyR', 'r', 82)
  await waitFor('document.getElementById("ammo")?.textContent === "30"')

  // Inspect VX-30
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 })
  await waitFor('document.getElementById("hud")?.classList.contains("inspecting") === true')
  assert.match(await js('document.getElementById("inspectLabel")?.textContent'), /PRIMARY/)
  await snap('03-training-rifle-inspect-en')
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'f', code: 'KeyF', windowsVirtualKeyCode: 70 })

  // Switch to P15 pistol, wait for draw animation to finish (ammoBox opacity === '1'), fire, and check grapple
  await pressKey('Digit2', '2', 50)
  await waitFor('document.getElementById("activeGun")?.textContent === "P15" && document.getElementById("ammoBox")?.style.opacity === "1"')
  assert.equal(await js('document.getElementById("mode")?.textContent'), 'SEMI')
  await click(480, 270)
  await waitFor('document.getElementById("ammo")?.textContent === "14"')

  // Trigger grapple (KeyE) and jump/crouch traversal
  await pressKey('Space', ' ', 32)
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 })
  await sleep(160)
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 })

  // Pause & Resume
  await pressKey('Escape', 'Escape', 27)
  await waitFor('document.getElementById("pause")?.hidden === false')
  assert.equal(await js('document.querySelector("#pause h2")?.textContent'), 'PAUSED')
  await clickOn('#resume')
  await waitFor('document.getElementById("hud")?.hidden === false')

  // Exit to main menu & test Timed Challenge
  await pressKey('Escape', 'Escape', 27)
  await waitFor('document.getElementById("pause")?.hidden === false')
  await clickOn('#pause [data-exit]')
  await waitFor('document.getElementById("home")?.hidden === false')

  await clickOn('#start')
  await waitFor('document.getElementById("hud")?.hidden === false')
  await waitFor('document.getElementById("timer")?.textContent !== "02:00"')
  await pressKey('Escape', 'Escape', 27)
  await waitFor('document.getElementById("pause")?.hidden === false')
  await clickOn('#pause [data-exit]')
  await waitFor('document.getElementById("home")?.hidden === false')

  // 5. Mobile 390x844 layout & Guide dialog check (verify zero overflow and #start visible above #cover)
  await metrics(390, 844, true)
  await sleep(250)
  const mobileMetrics = await js(`(() => {
    const startBtn = document.getElementById('start').getBoundingClientRect();
    const topEl = document.elementFromPoint(startBtn.left + startBtn.width / 2, startBtn.top + startBtn.height / 2);
    return {
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      startWidth: startBtn.width,
      startHeight: startBtn.height,
      hitInsideStart: document.getElementById('start').contains(topEl),
    };
  })()`)
  assert.equal(mobileMetrics.overflowX, false, 'Mobile 390x844 should have no horizontal overflow')
  assert.ok(mobileMetrics.startWidth > 200 && mobileMetrics.startHeight >= 40)
  assert.equal(mobileMetrics.hitInsideStart, true, '#start must sit above #cover')
  await snap('04-mobile-390x844-en')

  await clickOn('#help')
  await waitFor('document.getElementById("guide")?.open === true')
  await snap('05-mobile-guide-en')
  await clickOn('#guide [data-close]')
  await waitFor('document.getElementById("guide")?.open === false')

  // 6. ESC on lobby navigates back to KennyOS (/), and re-entry works without page errors
  await metrics(1280, 720)
  await pressKey('Escape', 'Escape', 27)
  await waitFor('location.pathname === "/"')
  await waitFor('!!document.querySelector(".boot-console")')

  // Re-enter SKYRIFT cleanly and verify zero console/CSP/network errors across the entire session
  await send('Page.navigate', { url: new URL('/skyrift/index.html', base).href })
  await waitFor('document.getElementById("menu")?.hidden === false')
  assert.equal(await js('document.documentElement.lang'), 'en', 'Language preference persists on re-entry')

  assert.deepEqual(await js('window.cspEvents'), [])
  assert.deepEqual(consoleErrors, [])
  assert.deepEqual(failedRequests, [])
  assert.deepEqual(exceptions, [])

  // 7. Graceful fallback check when a texture fails to decode (corrupt image data for alloy.webp)
  const faultScript = await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        configurable: true,
        get() { return desc.get.call(this); },
        set(value) {
          return desc.set.call(this, String(value).includes('alloy.webp') ? 'data:image/webp;base64,broken' : value);
        },
      });
    })()`,
  })
  await send('Page.reload')
  await waitFor('document.getElementById("menu")?.hidden === false')
  assert.ok(consoleWarnings.some(w => w.includes('SKYRIFT texture fallback active')), 'Expected graceful texture fallback warning')
  await clickOn('#train')
  await waitFor('document.getElementById("hud")?.hidden === false')
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: faultScript.identifier })
  assert.deepEqual(consoleErrors, [], 'Graceful fallback should produce zero console errors')
  assert.deepEqual(exceptions, [])

  console.log('PASS: SKYRIFT routing, textures, cache deduplication, graceful fallback, bilingual sync, gameplay, mobile 390x844, and KennyOS return/re-entry.')
} finally {
  try { await close() } finally {
    if (server) await new Promise(resolve => server.httpServer.close(resolve))
  }
}
