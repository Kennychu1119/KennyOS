import assert from 'node:assert/strict'
import { reserveScript, releaseScript } from '../netlify/functions/intelligence.mjs'

export const code = 'local-fixture-access-code-only'
export const env = {
  INTELLIGENCE_ENABLED: 'true',
  DEEPSEEK_API_KEY: 'local-fixture-provider-key',
  DEEPSEEK_CHAT_MODEL: 'deepseek-flash',
  DEEPSEEK_REASONING_MODEL: 'deepseek-v4-pro',
  INTELLIGENCE_ACCESS_CODE: code,
  INTELLIGENCE_REDIS_URL: 'https://fixture.upstash.io/',
  INTELLIGENCE_REDIS_TOKEN: 'local-fixture-redis-token',
}

export function mockNetwork({ output, broken = false, slow = false, quotaDown = false, onProvider = () => {} } = {}) {
  const counts = new Map()
  const reservations = new Map()
  return (url, options) => {
    const data = JSON.parse(options.body)
    if (url === env.INTELLIGENCE_REDIS_URL) {
      if (quotaDown) return new Response('', { status: 502 })
      assert.equal(data[0], 'EVAL')
      const keys = data.slice(3, 3 + Number(data[2]))
      const args = data.slice(3 + keys.length)
      if (data[1] === releaseScript) {
        reservations.delete(args[0])
        return Response.json({ result: 1 })
      }
      assert.equal(data[1], reserveScript)
      const [time, expires, id, mode] = args
      for (const [lease, detail] of reservations) if (detail.expires <= Number(time)) reservations.delete(lease)
      if (reservations.size >= 3 || [...reservations.values()].some(lease => lease.client === keys[1])
        || (counts.get(keys[2]) ?? 0) >= 100 || (counts.get(keys[3]) ?? 0) >= 10
        || (mode === 'reasoning' && (counts.get(keys[4]) ?? 0) >= 3)) return Response.json({ result: 0 })
      for (const key of keys.slice(2, mode === 'reasoning' ? 5 : 4)) counts.set(key, (counts.get(key) ?? 0) + 1)
      reservations.set(id, { client: keys[1], expires: Number(expires) })
      return Response.json({ result: 1 })
    }

    assert.equal(url, 'https://api.deepseek.com/chat/completions')
    assert.equal(options.headers.Authorization, 'Bearer ' + env.DEEPSEEK_API_KEY)
    onProvider(data, options.signal)
    const answer = output ?? '## Local test fixture\n\n- Streamed answer\n\n| Tyre | Life |\n| --- | --- |\n| Soft | Short |\n\n> Sample quote\n\n```js\nconst lap = 1\n```\n\n<img src=x onerror=alert(1)> [bad](javascript:alert(1)) [safe](https://example.com)'
    const encoder = new TextEncoder()
    const event = (delta, finish_reason = null) => 'data: ' + JSON.stringify({ choices: [{ delta, finish_reason }] }) + '\r\n\r\n'
    const stream = new ReadableStream({
      start(controller) {
        const first = event({ reasoning_content: 'Fixture private reasoning', content: answer.slice(0, 26) })
        controller.enqueue(encoder.encode(first.slice(0, 19)))
        controller.enqueue(encoder.encode(first.slice(19)))
        const timer = setTimeout(() => {
          controller.enqueue(encoder.encode(broken ? 'data: broken\n' : event({ content: answer.slice(26) }, 'stop') + 'data: [DONE]\n\n'))
          controller.close()
        }, slow ? 1100 : 0)
        options.signal.addEventListener('abort', () => {
          clearTimeout(timer)
          try { controller.error(options.signal.reason) } catch { /* Stream already closed. */ }
        }, { once: true })
      },
    })
    return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } })
  }
}
