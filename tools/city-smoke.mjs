import assert from 'node:assert/strict'
import { browserFixture } from './browser-fixture.mjs'

const { base, send, on, js, waitFor, state, metrics, clickOn, skipBoot, key, screenshot, exceptions, close } =
  await browserFixture('city-screenshots.local')
const shaders = []
const probe = 'window.__kennyStudio.'
const shuttle = probe + "scene.getObjectByName('Exterior / distant air shuttle')"

async function motion(value) {
  await send('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value },
  ] })
}
async function usePreset(name) {
  await clickOn('.lighting-switch button:nth-child(' + (name === 'day' ? 1 : 2) + ')')
  await waitFor("document.querySelector('main').dataset.lighting === " + JSON.stringify(name))
}
async function capture(name) {
  await screenshot(name)
  const render = await js(probe + 'renderer.info.render')
  console.log(name + ' ' + JSON.stringify(render))
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  on('Runtime.consoleAPICalled', event => {
    if (event.type === 'error' && event.args.some(arg => /shader|WebGLProgram/i.test(arg.value ?? ''))) shaders.push(event.args)
  })
  await metrics(1440, 900)
  await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 8 })
  await motion('reduce')
  const address = new URL(base)
  address.searchParams.set('studio-test', '')
  await send('Page.navigate', { url: address.href })
  await skipBoot()
  await state('studio')
  await waitFor(probe + 'studio.prism.children.length === 2')
  await waitFor('!!' + probe + 'scene.getObjectByName("studio-wall-photo").material.map')
  await usePreset('day')
  await capture('01-day-studio')
  await usePreset('night')
  await capture('02-night-studio')
  assert.equal(await js(shuttle + '.visible'), false)

  await clickOn('.object-menu summary')
  assert.equal(await js("(() => {const button = [...document.querySelectorAll('.object-menu nav button')].find(button => button.textContent === 'Panoramic window'); if (!button) return false; button.click(); return true})()"), true)
  await state('inspection')
  await capture('03-window-close-up')
  await motion('no-preference')
  await waitFor(shuttle + '.visible')
  const start = await js(shuttle + '.position.x')
  await waitFor(shuttle + '.position.x > ' + (start + .15))
  console.log('Air shuttle active render ' + JSON.stringify(await js(probe + 'renderer.info.render')))
  await motion('reduce')
  await waitFor('!' + shuttle + '.visible')
  await key('Escape', 27)
  await state('studio')

  await clickOn('.explore-control')
  await clickOn('[aria-label="Look left"]')
  await clickOn('[aria-label="Look left"]')
  await capture('04-studio-wide')
  await key('Escape', 27)
  await state('studio')

  assert.deepEqual(shaders, [], 'Exterior shaders compile')
  assert.deepEqual(exceptions, [])
  console.log('PASS: Day/Night, window inspection, Explore, moving shuttle and Reduced Motion')
} finally {
  await close()
}
