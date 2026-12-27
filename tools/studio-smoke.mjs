import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { browserFixture } from './browser-fixture.mjs'

const { base, send, js, waitFor, state, current, reload, metrics, move, click, center, clickOn, skipBoot, key, screenshot, aligned, compareWallpaper, exceptions, close } =
  await browserFixture('phase2b-screenshots.local')

const read = (fn, ...args) => js('(' + fn + ')(...' + JSON.stringify(args) + ')')
const probe = 'window.__kennyStudio.'
const cameraState = () => js(current)
const aboutOpen = "!!document.querySelector('#about-title')"

async function clickText(selector, label) {
  const point = await read((selector, label) => {
    const node = [...document.querySelectorAll(selector)].find(node => node.textContent.trim() === label)
    if (!node) return null
    const { x, y, width, height } = node.getBoundingClientRect()
    return [x + width / 2, y + height / 2]
  }, selector, label)
  assert.ok(point, 'Available control: ' + label)
  await click(...point)
}

async function menu(label) {
  await clickOn('.object-menu summary')
  await clickText('.object-menu nav button', label)
}

async function physicalTarget(id) {
  const point = await read(id => {
    const { picker, studio, camera, orbit } = window.__kennyStudio
    const pointer = orbit.clone()
    const world = camera.position.clone()
    const points = []
    for (const root of studio.roots[id]) root.traverse(mesh => {
      if (!mesh.geometry || !mesh.visible) return
      mesh.geometry.computeBoundingBox()
      const box = mesh.geometry.boundingBox
      for (const u of [.5, .25, .75]) for (const v of [.5, .25, .75]) {
        world.set(box.min.x + (box.max.x - box.min.x) * u, box.min.y + (box.max.y - box.min.y) * v, box.max.z)
        points.push(mesh.localToWorld(world).project(camera).clone())
      }
    })
    for (const point of points) {
      const x = Math.round(innerWidth * (.5 + point.x * .5))
      const y = Math.round(innerHeight * (.5 - point.y * .5))
      pointer.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2)
      if (document.elementFromPoint(x,y)?.tagName === 'CANVAS' && picker.pick(pointer, camera) === id) return [x,y]
    }
    return null
  }, id)
  assert.ok(point, 'Reachable visible target: ' + id)
  return point
}

async function enter(id, repeat = 1) {
  const point = await physicalTarget(id)
  await click(...point, repeat)
  await state('inspection')
  assert.equal(await js("document.querySelector('main').dataset.inspection"), id)
}

async function back(button = false) {
  if (button) await clickOn('.exit')
  else await key('Escape', 27)
  await state('studio')
}

async function drag(from, to) {
  await send('Input.dispatchMouseEvent', { type:'mousePressed', x:from[0], y:from[1], button:'left', clickCount:1 })
  for (let i = 1; i <= 6; i++) {
    await send('Input.dispatchMouseEvent', {
      type:'mouseMoved', x:from[0]+(to[0]-from[0])*i/6, y:from[1]+(to[1]-from[1])*i/6, button:'left', buttons:1,
    })
  }
  await send('Input.dispatchMouseEvent', { type:'mouseReleased', x:to[0], y:to[1], button:'left', clickCount:1 })
}

async function touch(x,y) {
  await send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{x,y}] })
  await send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] })
}

function objectState(id) {
  return read(id => {
    const { studio } = window.__kennyStudio
    const object = id === 'pitwall' ? studio.carModel : id === 'skyrift' ? studio.drone : studio.prism
    const parts = []
    object.traverse(node => {
      if (node.name.startsWith('prism-')) parts.push([node.name, ...node.position.toArray()])
      if (node.isMesh) parts.push([node.material.uuid, node.castShadow])
    })
    return { position:object.position.toArray(), rotation:object.rotation.toArray(), parts }
  }, id)
}

function scenePoint(name) {
  return read(name => {
    const { scene, camera } = window.__kennyStudio
    const v = scene.getObjectByName(name).getWorldPosition(camera.position.clone()).project(camera)
    return [(v.x+1)*innerWidth/2, (1-v.y)*innerHeight/2]
  }, name)
}

const simulateFaults = String.raw`
  const nativeFetch = window.fetch.bind(window)
  window.fetch = (input, init) => {
    if (String(input).endsWith('/c-prism.glb')) return Promise.resolve(new Response('', {status:404}))
    if (String(input).endsWith('/walnut-normal.png')) return Promise.resolve(new Response('bad texture'))
    return nativeFetch(input, init)
  }
`

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await metrics(1440,900)
  const target = new URL(base)
  target.searchParams.set('studio-test','')
  await send('Page.navigate', { url:target.href })
  await skipBoot()
  await state('studio')
  await waitFor(probe + 'studio.prism.children.length === 2')
  await waitFor("performance.getEntriesByType('resource').filter(e => e.name.includes('/walnut-')).length === 3")
  const stats = () => js('JSON.stringify(' + probe + 'renderer.info.render)')
  console.log('Overview render:', await stats())
  const originalPrism = await objectState('prism')
  const originalCar = await objectState('pitwall')
  const originalDrone = await objectState('skyrift')
  await move(...await physicalTarget('skyrift'))
  await waitFor("document.querySelector('.object-hint')?.textContent === 'SKYRIFT'")
  await enter('skyrift', 2)
  const launch = "document.querySelector('.skyrift-launch a')"
  assert.equal(await js(launch + '.href'), 'https://skyrift.kennyos.com/')
  assert.equal(await js(launch + '.target'), '_blank')
  assert.ok(await js("document.querySelector('.skyrift-launch button')?.textContent.includes('Play SKYRIFT')"))
  await screenshot('skyrift-inspection')
  await drag([600,403],[760,412])
  await waitFor('Math.abs(' + probe + 'studio.drone.rotation.y - ' + originalDrone.rotation[1] + ') > .30')
  await back()
  assert.deepEqual(await objectState('skyrift'), originalDrone)
  console.log('PASS: SKYRIFT hover, inspection, game link, rotation and restoration')
  await move(...await physicalTarget('prism'))
  await waitFor("document.querySelector('.object-hint')?.textContent === 'C-PRISM'")

  await enter('prism',3)
  const yaw = probe + 'studio.prism.rotation.y'
  await waitFor(probe + 'studio.prism.position.y > 1.25')
  await screenshot('01-c-prism-inspection')
  const before = await js(yaw)
  await drag([620,410],[810,417])
  assert.ok(Math.abs(await js(yaw) - before) > .35)
  await clickOn('[aria-label="Rotate left"]')
  const activeMaterial = probe + "studio.prism.children[1].getObjectByName('upper-optical-glass').material"
  await clickText('.materials-row button','titanium')
  assert.equal(await js(activeMaterial + '.transparent'), false)
  await clickText('.materials-row button','glass')
  assert.equal(await js(activeMaterial + '.transparent'), true)
  await clickText('.inspection-dock button','Reset')
  await waitFor('Math.abs(Math.sin(' + yaw + ' - .25)) < .014')
  await clickText('.inspection-dock button','Deconstruct')
  const upper = probe + "studio.prism.children[1].getObjectByName('prism-upper-assembly').position.y"
  await waitFor(upper + ' > .57')
  await screenshot('02-c-prism-exploded')
  console.log('Exploded render:', await stats())
  await clickText('.inspection-dock button','Reassemble')
  await waitFor(upper + ' < .465')
  assert.equal(await js("document.querySelector('.materials-row button[aria-pressed=true]').textContent"), 'hybrid')
  await back(true)
  assert.deepEqual(await objectState('prism'), originalPrism)

  await enter('pitwall')
  await waitFor(probe + 'studio.carModel.position.z > .51')
  assert.equal(await js("document.querySelector('.studio-action').href"), 'https://pitwall.kennyos.com/')
  await screenshot('03-pitwall-inspection')
  await drag([600,403],[760,412])
  assert.ok(Math.abs(await js(probe + 'studio.carModel.rotation.y') - originalCar.rotation[1]) > .30)
  await back()
  assert.deepEqual(await objectState('pitwall'), originalCar)

  await enter('atlas')
  await click(...await scenePoint('atlas-node:evidence'))
  await waitFor("document.querySelector('.atlas-nodes button[aria-expanded=true]')?.textContent === 'Evidence'")
  await clickText('.atlas-nodes button','Connections')
  await clickText('.atlas-nodes button','Synthesis')
  await waitFor("document.querySelector('.atlas-summary')?.textContent.includes('hypothesis')")
  assert.equal(await js("document.querySelector('.studio-action').href"), 'https://atlas.kennyos.com/')
  assert.equal(await js(probe + "scene.getObjectByName('atlas-node:synthesis').visible"), true)
  await screenshot('04-atlas-constellation')
  console.log('Atlas expanded render:', await stats())
  await back()
  assert.equal(await js(probe + "scene.getObjectByName('Atlas local constellation').visible"), false)

  await click(...await physicalTarget('lamp'))
  await state('studio')
  await waitFor(probe + 'studio.lampOn()')
  const lampLight = probe + "scene.children.find(node => node.isSpotLight && node.position.x === -.31).intensity"
  await waitFor(lampLight + ' > 4')
  await menu('Desk lamp')
  await state('inspection')
  await clickText('.inspection-dock button','Lamp on')
  await waitFor('!' + probe + 'studio.lampOn()')
  await waitFor(lampLight + ' < .04')
  await back()
  await clickOn('.lighting-switch button:last-child')
  await waitFor(probe + 'studio.lampOn()')
  await click(...await physicalTarget('lamp'))
  await waitFor('!' + probe + 'studio.lampOn()')
  await enter('window')
  assert.equal(await js("document.querySelector('main').dataset.lighting"), 'night')
  await back()
  assert.equal(await js(probe + 'studio.lampOn()'), false)
  await clickOn('.lighting-switch button:first-child')
  await clickOn('.lighting-switch button:last-child')
  await waitFor(probe + 'studio.lampOn()')
  await clickOn('.lighting-switch button:first-child')

  await enter('keyboard')
  await clickText('.inspection-dock button','Focus to play keys')
  const group = "window.__kennyStudio.studio.keyGroups.find(item => item.codes.includes('KeyA'))"
  const heightExpression = '(() => {const g = ' + group + ";return g.mesh.instanceMatrix.array[16*g.codes.indexOf('KeyA')+13]})()"
  const rest = await js(heightExpression)
  await send('Input.dispatchKeyEvent', {type:'rawKeyDown', key:'a', code:'KeyA', windowsVirtualKeyCode:65})
  await waitFor(heightExpression + ' < ' + (rest-.008))
  await send('Input.dispatchKeyEvent', {type:'keyUp', key:'a', code:'KeyA', windowsVirtualKeyCode:65})
  await waitFor('Math.abs(' + heightExpression + ' - ' + rest + ') < .0001')
  const [x,y] = await read(() => {
    const { camera, studio } = window.__kennyStudio
    const g = studio.keyGroups.find(group => group.codes.includes('KeyA'))
    const v = camera.position.clone().fromArray(g.mesh.instanceMatrix.array, g.codes.indexOf('KeyA')*16+12)
    g.mesh.localToWorld(v).project(camera)
    return [(v.x+1)*innerWidth/2, (1-v.y)*innerHeight/2]
  })
  await send('Input.dispatchMouseEvent', {type:'mousePressed',x,y,button:'left',clickCount:1})
  await waitFor(heightExpression + ' < ' + (rest-.008))
  await send('Input.dispatchMouseEvent', {type:'mouseReleased',x,y,button:'left',clickCount:1})
  await waitFor('Math.abs(' + heightExpression + ' - ' + rest + ') < .0001')
  await back()
  console.log('PASS: physical object activations, model rotation, C-PRISM materials/explosion/reset/restoration, Atlas branches, lamp presets, window and keyboard')

  await clickOn('.explore-control')
  await drag([710,430],[90,820])
  await waitFor(probe + 'orbit.x === .13 && ' + probe + 'orbit.y === .38')
  await state('studio')
  assert.ok(await js(probe + 'camera.position.x <= 4.73'))
  await key('Escape',27)
  await waitFor(probe + 'orbit.lengthSq() === 0')
  await menu('C-PRISM')
  await state('to-inspection')
  await key('Escape',27)
  await state('studio')
  assert.deepEqual(await objectState('prism'), originalPrism)
  await js("document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerleave'))")
  await screenshot('05-returned-to-studio')
  console.log('PASS: bounded Explore, keyboard menu, rapid clicks, interrupted approach and restoration')

  await send('Emulation.setTouchEmulationEnabled', {enabled:true,maxTouchPoints:1})
  await touch(...await physicalTarget('prism'))
  await state('inspection')
  assert.equal(await js("document.querySelector('main').dataset.inspection"), 'prism')
  await back()
  await send('Emulation.setTouchEmulationEnabled', {enabled:false})

  await enter('artwork')
  await waitFor(`document.querySelector('.artwork-caption h1')?.textContent === "That's Me"`)
  assert.equal(await js(probe + "scene.getObjectByName('studio-wall-photo').material.map.image.naturalWidth"), 720)
  await back()
  console.log('PASS: physical wall frame activates the photo inspection and caption')

  await click(...await physicalTarget('monitor'),3)
  await state('monitor')
  await aligned()
  await compareWallpaper()
  await clickOn('.dock button:first-child')
  await waitFor(aboutOpen)
  await back()
  await menu('Monitor')
  await state('monitor')
  await waitFor(aboutOpen)
  await metrics(1024,730)
  await waitFor("Math.abs(document.querySelector('.desktop-layer').getBoundingClientRect().right + document.querySelector('.desktop-layer').getBoundingClientRect().left - innerWidth) < .1")
  await aligned()
  await compareWallpaper()
  await clickOn('[aria-label="Close About"]')
  await key('Enter',13)
  await waitFor(aboutOpen)
  await back(true)
  await clickOn('.direct-button')
  await state('direct')
  await waitFor(aboutOpen)
  await back(true)

  await js("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
  await clickOn('.enter')
  await state('approaching')
  await sleep(1150)
  assert.equal(await cameraState(), 'approaching')
  await js("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
  await state('monitor')
  await back()
  await send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  await menu('Panoramic window')
  assert.equal(await cameraState(), 'inspection')
  await key('Escape',27)
  assert.equal(await cameraState(), 'studio')
  let idle = await js(probe + 'renderer.info.render.frame')
  let settled = false
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(400)
    const next = await js(probe + 'renderer.info.render.frame')
    if (next === idle) {
      settled = true
      break
    }
    idle = next
  }
  assert.ok(settled, 'Reduced Motion settles without idle render frames')
  console.log('PASS: touch, monitor handoff at two sizes, desktop preservation, visibility pause and Reduced Motion')

  const failure = await send('Page.addScriptToEvaluateOnNewDocument',{source:simulateFaults})
  await reload()
  await skipBoot()
  await state('studio')
  await waitFor("performance.getEntriesByType('resource').some(e => e.name.includes('/walnut-color.jpg'))")
  assert.equal(await js(probe + 'studio.prism.children.length'),1)
  await menu('C-PRISM')
  await state('inspection')
  await clickText('.inspection-dock button','Deconstruct')
  await waitFor(probe + "studio.prism.getObjectByName('prism-upper-assembly').position.y > .58")
  await clickText('.materials-row button','glass')
  assert.equal(await js(probe + "studio.prism.getObjectByName('prism-titanium-spine').material.transparent"),true)
  await back()
  assert.equal(await js(probe + "studio.prism.getObjectByName('prism-titanium-spine').material.transparent"),false)
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:failure.identifier})
  await js("document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
  await state('direct')
  await waitFor("!!document.querySelector('.desktop-notice')")
  await clickOn('.dock button:first-child')
  await waitFor(aboutOpen)
  await metrics(390,844,true)
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
  await reload()
  await skipBoot()
  await state('studio')
  assert.equal(await js("document.querySelectorAll('.scene-host canvas').length"),1)
  await touch(...await center('.direct-button'))
  await state('direct')
  await touch(...await center('.dock button:first-child'))
  await waitFor(aboutOpen)
  await metrics(1440,900)
  await send('Emulation.setTouchEmulationEnabled',{enabled:false})
  await send('Page.addScriptToEvaluateOnNewDocument',{source:
    "const native = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type,...opts) { return type.startsWith('webgl') ? null : native.call(this,type,...opts) }"
  })
  await reload()
  await skipBoot()
  await state('direct')
  await waitFor("!!document.querySelector('.desktop-notice')")
  assert.deepEqual(exceptions,[])
  console.log('PASS: missing GLB interactions, corrupt texture fallback, mobile touch and WebGL loss/startup fallback')
} finally {
  await close()
}
