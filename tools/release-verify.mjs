import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'vite'
import { documentHeaders } from './document-headers.ts'

const prepareOnly = process.argv.includes('--prepare-only')
if (!prepareOnly) assert.equal(process.env.KENNYOS_LOOPBACK_ONLY, '1', 'Set KENNYOS_LOOPBACK_ONLY=1 before starting browser verification')
const output = await mkdtemp(join(tmpdir(), 'kennyos-release-'))
console.log('Release verification output: ' + output)

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.xml': 'application/xml', '.txt': 'text/plain',
}

async function serve(directory) {
  const root = resolve(directory)
  const server = createServer(async (req, res) => {
    try {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405).end()
        return
      }
      const parsed = new URL(req.url, 'http://127.0.0.1')
      const pathname = decodeURIComponent(parsed.pathname)
      if (pathname === '/skyrift') {
        res.writeHead(302, { Location: '/skyrift/' + parsed.search }).end()
        return
      }
      const relative = pathname === '/' ? '/index.html' : pathname.endsWith('/') ? pathname + 'index.html' : pathname
      const file = resolve(root, '.' + relative)
      if (!file.startsWith(root + sep) || !(await stat(file)).isFile()) {
        res.writeHead(404).end()
        return
      }
      res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', ...documentHeaders(pathname) })
      res.end(req.method === 'HEAD' ? undefined : await readFile(file))
    } catch {
      if (!res.headersSent) res.writeHead(404)
      res.end()
    }
  })
  await new Promise((done, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', done)
  })
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/' }
}

async function run(suite, url, production) {
  console.log('Starting ' + suite + (production ? ' on public dist' : ' on diagnostic production build'))
  const code = await new Promise((done, reject) => {
    const child = spawn(process.execPath, ['tools/' + suite + '.mjs'], {
      stdio: 'inherit', windowsHide: true,
      env: {
        ...process.env, KENNYOS_URL: url, KENNYOS_LOOPBACK_ONLY: '1',
        KENNYOS_PRODUCTION: production ? '1' : '0', KENNYOS_SCREENSHOTS: join(output, suite),
      },
    })
    child.once('error', reject)
    child.once('exit', done)
  })
  console.log(suite + ' exit: ' + code)
  if (code !== 0) process.exitCode = 1
}

async function prepareDiagnostic() {
  const diagnosticPath = join(output, 'diagnostic-dist')
  const marker = 'import.meta.env.DEV && new URLSearchParams'
  let enabled = false
  await build({
    mode: 'production',
    build: { outDir: diagnosticPath, emptyOutDir: false },
    plugins: [{
      name: 'kennyos-local-release-diagnostic',
      enforce: 'pre',
      apply: 'build',
      transform(code, id) {
        if (!id.replaceAll('\\', '/').endsWith('/src/studio/runtime.ts')) return
        assert.equal(code.split(marker).length, 2, 'Locate precisely one development probe')
        enabled = true
        return code.replace(marker, 'true && new URLSearchParams')
      },
    }],
  })
  assert.ok(enabled, 'The private diagnostic build includes the studio probe')
  return diagnosticPath
}

if (prepareOnly) {
  await prepareDiagnostic()
  console.log('PASS: private diagnostic production build prepared without a browser')
} else await verify()

async function verify() {
  const released = await serve('dist')
  let diagnostic
  try {
    // Baseline without app navigation, to distinguish browser activity from page activity.
    await run('release-network-smoke', released.url, true)
    for (const suite of ['portfolio-smoke', 'desktop-smoke', 'skyrift-smoke', 'skyrift-desktop-smoke', 'visual-capture']) await run(suite, released.url, true)
    diagnostic = await serve(await prepareDiagnostic())
    for (const suite of ['studio-smoke', 'boot-smoke', 'system-smoke', 'city-smoke']) await run(suite, diagnostic.url, false)
  } finally {
    released.server.close()
    diagnostic?.server.close()
  }
}
