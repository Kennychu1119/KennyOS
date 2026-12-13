import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { soundtrackRoute } from '../src/audio/soundtrack.ts'

const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

export function localSoundtrack(): Plugin {
  const filename = process.env.KENNYOS_SOUNDTRACK_FILE || join(process.cwd(), 'private-audio.local', 'kids.mp3')
  return {
    name: 'kennyos-local-soundtrack',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url !== soundtrackRoute) return next()
        const localHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host ?? '')
        if (!localHost || !loopback.has(req.socket.remoteAddress ?? '') || req.headers['sec-fetch-site'] === 'cross-site') {
          res.writeHead(404).end()
          return
        }
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          res.writeHead(405, { Allow: 'GET, HEAD' }).end()
          return
        }
        try {
          const file = await stat(filename)
          if (!file.isFile() || file.size === 0) throw new Error('Missing soundtrack')
          const headers = { 'Content-Type': 'audio/mpeg', 'Content-Length': file.size, 'Cache-Control': 'no-store' }
          if (req.method === 'HEAD') { res.writeHead(200, headers).end(); return }
          const stream = createReadStream(filename)
          stream.once('error', () => {
            if (!res.headersSent) res.writeHead(404).end()
            else res.destroy()
          })
          res.once('close', () => stream.destroy())
          stream.once('open', () => {
            if (res.destroyed) { stream.destroy(); return }
            res.writeHead(200, headers)
            stream.pipe(res)
          })
        } catch {
          res.writeHead(404).end()
        }
      })
    },
  }
}
