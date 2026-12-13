import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { installRequestGate } from './browser-request-gate.mjs'

export async function browserFixture(screenshotFolder) {
  const base = process.env.KENNYOS_URL ?? 'http://localhost:5173/'
  const output = process.env.KENNYOS_SCREENSHOTS ?? screenshotFolder
  const localOnly = process.env.KENNYOS_LOOPBACK_ONLY === '1'
  if (localOnly) assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Loopback test address required')
  mkdirSync(output, { recursive: true })
  const temporaryRoot = resolve(tmpdir())
  const profile = mkdtempSync(join(temporaryRoot, 'kennyos-test-'))
  const netLog = join(profile, 'netlog.json')
  const browser = spawn(process.env.KENNYOS_BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    ...(localOnly ? [
      '--proxy-server=http://127.0.0.1:1', '--proxy-bypass-list=localhost;127.0.0.1',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
      '--disable-breakpad', '--disable-crash-reporter', '--disable-component-update', '--disable-sync',
      '--disable-quic', '--metrics-recording-only', '--disable-extensions',
      '--log-net-log=' + netLog, '--net-log-capture-mode=Default',
    ] : ['--no-proxy-server']),
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disk-cache-size=1',
    '--user-data-dir=' + profile,
  ], { stdio: 'ignore', windowsHide: true })
  const browserClosed = new Promise(resolve => {
    browser.once('exit', resolve)
    browser.once('error', resolve)
  })
  let port
  for (let attempts = 0; attempts < 100 && !port; attempts++) {
    try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim() } catch { await sleep(80) }
  }
  assert.ok(port, 'Browser started')
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  const ws = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  let id = 0
  const pending = new Map()
  const exceptions = []
  const listeners = new Map()
  function on(event, listener) {
    listeners.set(event, listener)
    return () => listeners.delete(event)
  }
  ws.addEventListener('message', ({ data }) => {
    const item = JSON.parse(data)
    if (item.id) pending.get(item.id)?.(item)
    if (item.method === 'Runtime.exceptionThrown') exceptions.push(item.params)
    listeners.get(item.method)?.(item.params)
  })
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const requestId = ++id
      const timeout = setTimeout(() => reject(Error('Browser timeout: ' + method)), 20_000)
      pending.set(requestId, ({ result, error }) => {
        clearTimeout(timeout)
        pending.delete(requestId)
        if (error) reject(Error(method + ' ' + JSON.stringify(error)))
        else resolve(result)
      })
      ws.send(JSON.stringify({ id: requestId, method, params }))
    })
  }
  const requestGate = await installRequestGate(send, on, new URL(base).origin, localOnly)
  async function js(expression) {
    const value = await send('Runtime.evaluate', { expression, returnByValue: true })
    if (value.exceptionDetails) throw Error(JSON.stringify(value.exceptionDetails))
    return value.result.value
  }
  const current = "document.querySelector('main')?.dataset.camera"
  const state = name => waitFor(current + " === '" + name + "'")
  async function waitFor(expression) {
    for (let tries = 0; tries < 180; tries++) {
      try {
        if (await js(expression)) return
      } catch (error) {
        if (!/execution context|Cannot find context/i.test(error.message)) throw error
      }
      await sleep(75)
    }
    throw Error('Timed out: ' + expression + ' (camera=' + await js(current) + '; exceptions=' + JSON.stringify(exceptions) + ')')
  }
  async function reload() {
    const previous = await js('performance.timeOrigin')
    await send('Page.reload')
    await waitFor('performance.timeOrigin !== ' + previous)
  }
  const metrics = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: 1 })
  const move = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  async function click(x, y, repeats = 1) {
    for (let i = 0; i < repeats; i++) {
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 })
      }
    }
  }
  const center = selector => js(`(() => {
    const {x,y,width,height} = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
    return [x + width/2, y + height/2]
  })()`)
  const clickOn = async selector => click(...await center(selector))
  async function skipBoot() {
    await waitFor("!!document.querySelector('.boot-skip:not(:disabled)')")
    await clickOn('.boot-skip')
    await waitFor("!document.querySelector('.boot-console')")
  }
  async function key(name, code, modifiers = 0) {
    for (const type of (name === 'Enter' ? ['rawKeyDown', 'char', 'keyUp'] : ['rawKeyDown', 'keyUp'])) {
      await send('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, modifiers, ...(type === 'char' ? { text: '\r', unmodifiedText: '\r' } : {}) })
    }
  }
  async function screenshot(name, delay = 270) {
    if (delay) await sleep(delay)
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true })
    writeFileSync(join(output, name + '.png'), Buffer.from(data, 'base64'))
  }
  async function aligned() {
    const { x,y,w,h,vw,vh } = await js(`(() => {
      const r = document.querySelector('.desktop-layer').getBoundingClientRect()
      return { x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight }
    })()`)
    assert.ok(Math.abs(w / h - 16 / 9) < .002)
    assert.ok(Math.abs(2 * x + w - vw) < .1 && Math.abs(2 * y + h - vh) < .1, JSON.stringify({ x,y,w,h,vw,vh }))
  }
  async function compareWallpaper() {
    const rect = await js(`(() => {
      const r = document.querySelector('.desktop-layer').getBoundingClientRect()
      return { x: Math.ceil(r.x) + 2, y: Math.ceil(r.y) + 2, width: Math.floor(r.width) - 5, height: Math.floor(r.height) - 5 }
    })()`)
    const capture = async () => (await send('Page.captureScreenshot', { format: 'png', clip: { ...rect, scale: 1 } })).data
    await js("document.querySelectorAll('.desktop > :not(.wallpaper)').forEach(node => node.style.visibility = 'hidden')")
    const desktop = await capture()
    await js("document.querySelector('.desktop-layer').style.visibility = 'hidden'")
    const standby = await capture()
    await js("document.querySelector('.desktop-layer').style.visibility = ''; document.querySelectorAll('.desktop > :not(.wallpaper)').forEach(node => node.style.visibility = '')")
    const difference = await send('Runtime.evaluate', { expression: `(async () => {
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      const pixels = async image => {
        const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + image)).blob())
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        context.drawImage(bitmap, 0, 0)
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data
      }
      const a = await pixels(${JSON.stringify(desktop)})
      const b = await pixels(${JSON.stringify(standby)})
      let sum = 0
      for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2])
      return sum / (a.length / 4 * 3)
    })()`, awaitPromise: true, returnByValue: true })
    assert.ok(difference.result.value < 2, 'Average desktop vs. standby RGB difference: ' + difference.result.value)
    console.log('Desktop/standby wallpaper RGB mean absolute difference: ' + difference.result.value.toFixed(3) + ' out of 255')
  }
  async function close() {
    try { await send('Browser.close') } catch { browser.kill() }
    ws.close()
    await Promise.race([browserClosed, sleep(2500)])
    if (localOnly) {
      const evidence = { blockedPageRequests: requestGate.blocked, browserRequestHosts: [], browserNetLogAvailable: false }
      try {
        const events = JSON.parse(readFileSync(netLog, 'utf8')).events
        const hosts = new Set()
        for (const event of events) {
          if (typeof event.params?.url !== 'string') continue
          const address = URL.parse(event.params.url)
          if (address?.host && address.origin !== new URL(base).origin) hosts.add(address.host)
        }
        evidence.browserRequestHosts = [...hosts].sort()
        evidence.browserNetLogAvailable = true
      } catch { /* A browser killed during shutdown may not flush its NetLog. */ }
      console.log('Network isolation: ' + JSON.stringify(evidence))
      writeFileSync(join(output, 'network-isolation.json'), JSON.stringify(evidence, null, 2))
    }
    if (dirname(resolve(profile)) === temporaryRoot && basename(profile).startsWith('kennyos-test-')) {
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 150 })
      } catch (error) {
        console.warn('Temporary Edge profile could not be removed:', error.message)
      }
    }
    assert.deepEqual(requestGate.errors, [], 'Request filter calls completed')
    if (localOnly) assert.deepEqual(requestGate.blocked, [], 'Page issued no unexpected external requests')
  }

  return { base, send, on, pauseRequests: requestGate.pauseRequests, js, waitFor, state, current, reload, metrics, move, click, center, clickOn, skipBoot, key, screenshot, aligned, compareWallpaper, exceptions, close }
}
