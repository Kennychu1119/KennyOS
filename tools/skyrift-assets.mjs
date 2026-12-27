// Independent production asset and routing checks; no browser or GPU needed.
// Run after npm run build: node tools/skyrift-assets.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { readFileSync, readdirSync } from 'node:fs'
import { documentHeaders } from './document-headers.ts'

const server = await preview({
  preview: { host: '127.0.0.1', port: 5469, strictPort: true },
})
const base = 'http://127.0.0.1:5469'

try {
  const root = await fetch(base + '/')
  assert.equal(root.headers.get('x-frame-options'), 'DENY')
  assert.match(root.headers.get('content-security-policy'), /frame-src 'self' https:\/\/skyrift\.kennyos\.com;/)
  assert.match(root.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.match(root.headers.get('content-security-policy'), /script-src 'self';/)
  assert.ok(!root.headers.get('content-security-policy').includes('unsafe-inline'))
  const redirect = await fetch(base + '/skyrift?test=1', { redirect: 'manual' })
  assert.equal(redirect.status, 302)
  assert.equal(redirect.headers.get('location'), '/skyrift/?test=1')
  for (const route of ['/skyrift/', '/skyrift/index.html']) {
    const response = await fetch(base + route)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-security-policy'), documentHeaders(route)['Content-Security-Policy'])
    assert.equal(response.headers.get('x-frame-options'), 'SAMEORIGIN')
    assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'self'/)
    const html = await response.text()
    assert.ok(html.includes('SKYRIFT') && html.includes('src="./game.js"') && html.includes('href="./game.css"'))
    assert.ok(!/<script\s*>|<style\s*>|\sstyle="/i.test(html))
    assert.equal(html, readFileSync('public/skyrift/index.html', 'utf8'))
  }
  const dir = 'dist/skyrift/'
  const names = readdirSync(dir).sort()
  assert.deepEqual(names, readdirSync('public/skyrift').sort())
  for (const required of ['index.html', 'game.js', 'game.css', 'harbor.webp', 'alloy.webp', 'storm.webp',
    'concrete.webp', 'tarmac.webp', 'barlow-1.woff2', 'barlow-2.woff2']) {
    assert.ok(names.includes(required), 'Missing ' + required)
  }
  let size = 0
  for (const name of names) {
    const response = await fetch(base + '/skyrift/' + name)
    assert.equal(response.status, 200)
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.deepEqual(bytes, readFileSync(dir + name))
    assert.deepEqual(bytes, readFileSync('public/skyrift/' + name))
    size += bytes.length
    if (name.endsWith('.webp')) assert.equal(response.headers.get('content-type'), 'image/webp')
    if (name.endsWith('.woff2')) assert.equal(response.headers.get('content-type'), 'font/woff2')
  }
  console.log('PASS: production routing, CSP, and all ' + names.length + ' SKYRIFT static assets verified (' + size + ' bytes)')
} finally {
  await new Promise(resolve => server.httpServer.close(resolve))
}
