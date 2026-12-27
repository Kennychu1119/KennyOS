import assert from 'node:assert/strict'
import { browserFixture } from './browser-fixture.mjs'

const { base, send, js, waitFor, state, metrics, clickOn, skipBoot, key, aligned, exceptions, close } =
  await browserFixture('phase3b-screenshots.local')

async function openApp(id) {
  await clickOn('.dock [data-app="' + id + '"]')
  await waitFor('!!document.querySelector(\'.os-window[data-active="true"][data-app="' + id + '"]\')')
}

async function submit(command) {
  await clickOn('#workspace-command')
  await send('Input.insertText', { text: command })
  await key('Enter', 13)
}

try {
  await send('Page.enable')
  await send('Runtime.enable')
  await metrics(1440, 900)
  await send('Page.navigate', { url: base })
  await skipBoot()
  await state('studio')
  await clickOn('.enter')
  await state('monitor')
  await aligned()
  assert.equal(await js("document.querySelector('link[rel=canonical]').href"), 'https://kennyos.com/')
  await openApp('pitwall')
  await waitFor("document.querySelector('[data-project=pitwall] footer a')?.href === 'https://pitwall.kennyos.com/'")
  await clickOn('[data-project="pitwall"] .workbench-options button:nth-child(2)')
  await waitFor('document.querySelector(\'.workbench-result strong\')?.textContent === "Stay out for track position"')

  await openApp('terminal')
  await submit('help')
  await waitFor('document.querySelector(\'.terminal-transcript\')?.textContent.includes("open <app>")')
  await key('ArrowUp', 38)
  assert.equal(await js("document.querySelector('#workspace-command').value"), 'help')
  await key('ArrowDown', 40)
  await submit('open atlas')
  await waitFor('!!document.querySelector(\'.os-window[data-app="atlas"][data-active="true"]\')')
  await waitFor("document.querySelector('[data-project=atlas] footer a')?.href === 'https://atlas.kennyos.com/'")
  await clickOn('[data-project="atlas"] .workbench-options button:nth-child(2)')
  await waitFor('document.querySelector(\'[data-project="atlas"] .workbench-result strong\')?.textContent === "Evidence"')
  await clickOn('.os-return')
  await state('studio')
  await clickOn('.direct-button')
  await state('direct')
  await openApp('terminal')
  await waitFor('document.querySelector(\'.terminal-transcript\')?.textContent.includes("Opening Atlas Research.")')

  await submit('links')
  await waitFor("document.querySelectorAll('.terminal-transcript a').length === 6")
  assert.deepEqual(await js("[...document.querySelectorAll('.terminal-transcript a')].map(a => a.href)"), [
    'https://kennyos.com/', 'https://pitwall.kennyos.com/', 'https://atlas.kennyos.com/', 'https://skyrift.kennyos.com/',
    'https://github.com/Kennychu1119', 'mailto:chukenny56@gmail.com',
  ])
  await openApp('about')
  assert.ok(await js("document.querySelector('.os-about').textContent.includes('1.0.0')"))
  await js("document.querySelector('[data-shortcut=showcase]').click()")
  await waitFor("!!document.querySelector('.showcase-app')")
  await js("[...document.querySelectorAll('.showcase-app nav button')].find(button => button.textContent === 'Projects').click()")
  assert.deepEqual(await js("[...document.querySelectorAll('.showcase-page a')].map(a => a.href)"), [
    'https://pitwall.kennyos.com/', 'https://atlas.kennyos.com/',
    'https://skyrift.kennyos.com/',
  ])
  assert.ok(await js("[...document.querySelectorAll('.showcase-page button')].some(button => button.textContent === 'Play on KennyOS')"))
  await js("[...document.querySelectorAll('.showcase-app nav button')].find(button => button.textContent === 'Contact').click()")
  assert.deepEqual(await js("[...document.querySelectorAll('.showcase-page a')].map(a => a.href)"), [
    'mailto:chukenny56@gmail.com', 'https://github.com/Kennychu1119',
  ])

  await openApp('files')
  await clickOn('.file-browser nav div:nth-child(2) button:nth-of-type(2)')
  assert.match(await js("document.querySelector('.file-reading h3').textContent"), /PRISM/)
  await js("HTMLAnchorElement.prototype.click = function () { const name = this.download; fetch(this.href).then(r => r.text()).then(body => { window.workspaceExport = { name, body } }) }")
  await clickOn('.file-reading button')
  await waitFor('!!window.workspaceExport')
  const exported = await js('window.workspaceExport')
  assert.match(exported.name, /\.txt$/)
  assert.match(exported.body, /PRISM/)

  await openApp('lab')
  await clickOn('.lab-list button:first-of-type')
  await waitFor('!!document.querySelector(\'.os-window[data-app="pitwall"][data-active="true"]\')')
  await openApp('github')
  await waitFor('document.querySelector(\'.os-window[data-app="github"] a\')?.href === "https://github.com/Kennychu1119"')
  await openApp('contact')
  await waitFor('document.querySelector(\'.os-window[data-app="contact"] a\')?.href === "mailto:chukenny56@gmail.com"')
  assert.deepEqual(exceptions, [])
  console.log('PASS: projected project examples, Terminal commands and history, direct mode, file export, Lab navigation and confirmed links')
} finally {
  await close()
}
