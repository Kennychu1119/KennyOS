import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

const models = new Set(['deepseek-flash', 'deepseek-v4-pro'])
const upstream = 'https://api.deepseek.com/chat/completions'
const instructions = [
  'You are KennyOS Intelligence, integrated into KennyOS, a digital studio created by Kenny. You are powered by DeepSeek. Help people understand ideas, write code, and solve problems. Acknowledge uncertainty. You have no tools, web access, file access, or shell.',
  'Use the following public portfolio facts for questions about Kenny’s work. Acknowledge when project details are unknown.',
  'KennyOS (https://kennyos.com/) is an interactive 3D studio. Visitors can inspect objects in the room or enter its native virtual desktop, which includes Showcase and Intelligence.',
  'PITWALL (https://pitwall.kennyos.com/) is a Formula racing strategy simulator. Players make decisions about tyre choice, pace, and pit stops and can compare how those choices affect a simulated race.',
  'Atlas Research (https://atlas.kennyos.com/) turns a research question into an expandable, editable knowledge map. Nodes connect questions, evidence and ideas, and citations link back to sources.',
  'Kenny independently created a custom GTA V vehicle mod and an in-game trainer. The KennyOS Showcase has a gallery of the McLaren 600LT vehicle mod. Kenny’s public 3DM author profile is https://mod.3dmgame.com/u/22689093.',
].join('\n')
const day = 86_400_000
const timeout = 45_000
const maxBody = 65_536
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }

// All admission checks and reservations run in one atomic Redis operation.
export const reserveScript = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now)
if redis.call('ZCARD', KEYS[1]) >= 3 then return 0 end
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now)
if redis.call('ZCARD', KEYS[2]) > 0 then return 0 end
if tonumber(redis.call('GET', KEYS[3]) or '0') >= 100 then return 0 end
if tonumber(redis.call('GET', KEYS[4]) or '0') >= 10 then return 0 end
if ARGV[4] == 'reasoning' and tonumber(redis.call('GET', KEYS[5]) or '0') >= 3 then return 0 end
for i=3,4 do redis.call('INCR', KEYS[i]); redis.call('EXPIRE', KEYS[i], 172800) end
if ARGV[4] == 'reasoning' then redis.call('INCR', KEYS[5]); redis.call('EXPIRE', KEYS[5], 172800) end
for i=1,2 do redis.call('ZADD', KEYS[i], ARGV[2], ARGV[3]); redis.call('EXPIRE', KEYS[i], 120) end
return 1
`

export const releaseScript = "for i=1,2 do redis.call('ZREM', KEYS[i], ARGV[1]) end; return 1"

function json(body, status = 200, extra = {}) {
  return Response.json(body, { status, headers: { ...headers, ...extra } })
}

function configuration(env) {
  if (env.INTELLIGENCE_ENABLED !== 'true') return null
  const { DEEPSEEK_API_KEY: key, DEEPSEEK_CHAT_MODEL: chat, DEEPSEEK_REASONING_MODEL: reasoning,
    INTELLIGENCE_ACCESS_CODE: code, INTELLIGENCE_REDIS_URL: address, INTELLIGENCE_REDIS_TOKEN: token } = env
  const url = URL.parse(address ?? '')
  if (!key?.trim() || !models.has(chat) || !models.has(reasoning) || !code || code.length < 3 || code.length > 128 || !token?.trim()
    || !url || url.protocol !== 'https:' || !url.hostname.endsWith('.upstash.io') || url.href !== url.origin + '/') return null
  return { key, chat, reasoning, code, url: url.href, token }
}

const digest = value => createHash('sha256').update(value).digest()
function authorized(request, code) {
  const value = request.headers.get('authorization')
  return value?.startsWith('Bearer ') && value.length <= 135 && timingSafeEqual(digest(value.slice(7)), digest(code))
}

async function body(request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let raw = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return JSON.parse(raw + decoder.decode())
      size += value.byteLength
      if (size > maxBody) throw new RangeError('body')
      raw += decoder.decode(value, { stream: true })
    }
  } finally {
    void reader.cancel().catch(() => {})
  }
}

export function validate(input) {
  if (!input || Object.keys(input).length !== 2 || !['chat', 'reasoning'].includes(input.mode)
    || !Array.isArray(input.messages) || !input.messages.length || input.messages.length > 15 || input.messages.length % 2 !== 1) return false
  let length = 0
  return input.messages.every((message, index) => {
    if (!message || Object.keys(message).length !== 2 || message.role !== (index % 2 ? 'assistant' : 'user')
      || typeof message.content !== 'string' || !message.content.trim()
      || message.content.length > (index % 2 ? 16_000 : 4000)) return false
    length += message.content.length
    return length <= 12_000
  })
}

async function redis(network, cfg, script, keys, args) {
  const response = await network(cfg.url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(3000),
    headers: { Authorization: 'Bearer ' + cfg.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(['EVAL', script, String(keys.length), ...keys, ...args.map(String)]),
  })
  if (!response.ok) throw Error('Quota store unavailable')
  const { result } = await response.json()
  if (result !== 0 && result !== 1) throw Error('Unexpected quota result')
  return result
}

async function* events(stream) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      pending += decoder.decode(value, { stream: true })
      if (pending.length > 262_144) throw Error('Oversized provider event')
      let end
      while ((end = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, end).trimEnd()
        pending = pending.slice(end + 1)
        if (line.startsWith('data:')) yield line.slice(5).trimStart()
      }
    }
    if (pending.trim() === 'data: [DONE]') yield '[DONE]'
  } finally {
    void reader.cancel().catch(() => {})
  }
}

export function createHandler(env = process.env, network = fetch) {
  return async (request, context = {}) => {
    const cfg = configuration(env)
    if (request.method === 'GET') return json({ available: !!cfg, requiresAccessCode: !!cfg })
    if (request.method !== 'POST') return json({ error: 'method' }, 405, { Allow: 'GET, POST' })
    if (!cfg) return json({ error: 'unavailable' }, 503)
    const origin = request.headers.get('origin')
    if (origin !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'origin' }, 403)
    if (!authorized(request, cfg.code)) return json({ error: 'access' }, 401)
    if (!context.ip) return json({ error: 'unavailable' }, 503)
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return json({ error: 'invalid' }, 415)
    if (Number(request.headers.get('content-length')) > maxBody) return json({ error: 'size' }, 413)

    let input
    try { input = await body(request) } catch (error) { return json({ error: 'invalid' }, error instanceof RangeError ? 413 : 400) }
    if (!validate(input)) return json({ error: 'invalid' }, 400)
    const now = Date.now()
    const visitor = createHmac('sha256', cfg.code).update(context.ip).digest('hex')
    const prefix = '{kennyos-intelligence-v1}:'
    const utc = Math.floor(now / day)
    const keys = [prefix + 'active', prefix + 'active:' + visitor, prefix + 'day:' + utc,
      prefix + 'day:' + utc + ':' + visitor, prefix + 'reasoning:' + utc + ':' + visitor]
    const id = randomUUID()
    try {
      if (!await redis(network, cfg, reserveScript, keys, [now, now + 90_000, id, input.mode])) {
        return json({ error: 'limit' }, 429)
      }
    } catch {
      return json({ error: 'unavailable' }, 503)
    }

    const release = () => redis(network, cfg, releaseScript, keys.slice(0, 2), [id]).catch(() => {})
    const cancellation = new AbortController()
    const signal = AbortSignal.any([request.signal, cancellation.signal, AbortSignal.timeout(timeout)])
    const thinking = input.mode === 'reasoning'
    let response
    try {
      response = await network(upstream, {
        method: 'POST', redirect: 'error', signal,
        headers: { Authorization: 'Bearer ' + cfg.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: thinking ? cfg.reasoning : cfg.chat, stream: true, max_tokens: thinking ? 1536 : 2048,
          thinking: { type: thinking ? 'enabled' : 'disabled' }, ...(thinking ? { reasoning_effort: 'low' } : {}),
          messages: [{ role: 'system', content: instructions }, ...input.messages],
        }),
      })
      if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) throw Error('Provider unavailable')
    } catch {
      cancellation.abort()
      await release()
      return json({ error: signal.reason?.name === 'TimeoutError' ? 'timeout' : 'provider' }, 502)
    }

    const encode = new TextEncoder()
    let closed = false
    const stream = new ReadableStream({
      async start(controller) {
        const emit = value => { if (!closed) controller.enqueue(encode.encode(JSON.stringify(value) + '\n')) }
        let length = 0
        let finish
        try {
          for await (const event of events(response.body)) {
            if (event === '[DONE]') {
              if (!length || !['stop', 'length'].includes(finish)) throw Error('Incomplete response')
              emit({ done: true, truncated: finish === 'length' })
              return
            }
            const item = JSON.parse(event)
            if (item.error || !Array.isArray(item.choices)) throw Error('Invalid provider event')
            const choice = item.choices[0]
            if (choice?.finish_reason) finish = choice.finish_reason
            const delta = choice?.delta?.content
            if (typeof delta === 'string' && delta) {
              length += delta.length
              if (length > 16_000) throw Error('Output limit')
              emit({ delta })
            }
          }
          throw Error('Stream ended early')
        } catch {
          emit({ error: signal.reason?.name === 'TimeoutError' ? 'timeout' : 'stream' })
        } finally {
          cancellation.abort()
          await release()
          if (!closed) controller.close()
        }
      },
      cancel() {
        closed = true
        cancellation.abort()
      },
    })
    return new Response(stream, { headers: { ...headers, 'Content-Type': 'application/x-ndjson; charset=utf-8' } })
  }
}

export const config = { path: '/api/intelligence/chat' }
export default createHandler()
