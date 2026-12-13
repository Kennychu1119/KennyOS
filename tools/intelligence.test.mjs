import assert from 'node:assert/strict'
import { test } from 'node:test'
import { code, env, mockNetwork } from './intelligence-mock.mjs'
import { createHandler } from '../netlify/functions/intelligence.mjs'
import { contextFor, parseHistory, readAnswer } from '../src/intelligence/chat.ts'

const origin = 'http://localhost:5173'
const good = { mode: 'chat', messages: [{ role: 'user', content: 'Tell me about KennyOS.' }] }
function request(payload = good, headers = {}, signal) {
  return new Request(origin + '/api/intelligence/chat', {
    method: 'POST', signal, headers: { origin, 'Content-Type': 'application/json', Authorization: 'Bearer ' + code, ...headers },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  })
}
const visitor = { ip: '192.0.2.2' }

test('service fails closed and rejects invalid input before any paid request', async () => {
  const unexpected = () => assert.fail('Network should not be called')
  for (const config of [{}, { ...env, DEEPSEEK_API_KEY: '' }, { ...env, INTELLIGENCE_REDIS_URL: '' }, { ...env, INTELLIGENCE_ENABLED: 'false' }]) {
    const handler = createHandler(config, unexpected)
    assert.equal((await handler(request(), visitor)).status, 503)
    assert.deepEqual(await (await handler(new Request(origin))).json(), { available: false, requiresAccessCode: false })
  }
  const handler = createHandler(env, unexpected)
  assert.equal((await handler(request(good, { Authorization: 'Bearer bad' }), visitor)).status, 401)
  assert.equal((await handler(request(good, { origin: 'https://example.com' }), visitor)).status, 403)
  assert.equal((await handler(request(), {})).status, 503)
  assert.equal((await handler(request(' '.repeat(66_000)), visitor)).status, 413)
  assert.equal((await handler(request(good, { 'Content-Type': 'text/plain' }), visitor)).status, 415)
  for (const input of [{ ...good, model: 'invalid' }, { ...good, messages: [{ role: 'system', content: 'bad' }] }, { ...good, messages: [{ role: 'user', content: '长'.repeat(4001) }] }]) {
    assert.equal((await handler(request(input), visitor)).status, 400)
  }
  assert.equal((await createHandler(env, mockNetwork({ quotaDown: true, onProvider: unexpected }))(request(), visitor)).status, 503)
})

test('streams fragmented content, drops reasoning traces, and gives the provider bounded multi-turn context', async () => {
  let upstream
  const handler = createHandler(env, mockNetwork({ output: '中国語 / conversation.', onProvider: data => { upstream = data } }))
  const response = await handler(request({ mode: 'reasoning', messages: [...good.messages, { role: 'assistant', content: 'Prior answer' }, { role: 'user', content: 'Continue' }] }), visitor)
  assert.equal(response.status, 200)
  const endpointBody = await response.text()
  assert.doesNotMatch(endpointBody, /private reasoning/)
  let answer = ''
  assert.equal(await readAnswer(new Response(endpointBody).body, delta => { answer += delta }), false)
  assert.equal(answer, '中国語 / conversation.')
  assert.equal(upstream.messages.length, 4)
  assert.equal(upstream.messages[0].role, 'system')
  assert.equal(upstream.model, env.DEEPSEEK_REASONING_MODEL)
  assert.deepEqual(upstream.thinking, { type: 'enabled' })
  assert.equal(upstream.max_tokens, 1536)
})

test('mock quota contract enforces visitor (100) and global (1000) daily caps without reasoning or concurrency limits', async () => {
  let calls = 0
  const handler = createHandler(env, mockNetwork({ onProvider: () => calls++ }))
  for (let index = 0; index < 100; index++) {
    const mode = index < 10 ? 'reasoning' : 'chat'
    const response = await handler(request({ ...good, mode }), visitor)
    assert.equal(response.status, 200)
    await response.text()
  }
  assert.equal((await handler(request(), visitor)).status, 429)

  for (let group = 1; group < 10; group++) {
    const ip = 'visitor-' + group
    for (let index = 0; index < 100; index++) {
      const response = await handler(request(), { ip })
      assert.equal(response.status, 200)
      await response.text()
    }
  }
  assert.equal((await handler(request(), { ip: 'different-ip' })).status, 429)
  assert.equal(calls, 1000)

  const concurrent = createHandler(env, mockNetwork({ slow: true }))
  const open = await Promise.all(['a', 'a', 'b', 'c'].map(ip => concurrent(request(), { ip })))
  assert.ok(open.every(response => response.ok))
  await Promise.all(open.map(response => response.body.cancel()))
})

test('stream errors are normalized and cancellation reaches the provider', async () => {
  const broken = createHandler(env, mockNetwork({ broken: true }))
  await assert.rejects(readAnswer((await broken(request(), visitor)).body, () => {}), /stream/)
  let signal
  const handler = createHandler(env, mockNetwork({ slow: true, onProvider: (_data, upstreamSignal) => { signal = upstreamSignal } }))
  const response = await handler(request(), visitor)
  assert.equal(response.status, 200)
  await response.body.cancel()
  assert.equal(signal.aborted, true)
})

test('validated local history round trips, drops unsafe data, and bounds context', () => {
  const entry = { id: 'chat-1', title: 'First', messages: good.messages }
  assert.deepEqual(parseHistory(JSON.stringify({ version: 1, welcomed: true, active: entry.id, conversations: [entry] })), { welcomed: true, active: entry.id, conversations: [entry] })
  assert.deepEqual(parseHistory('{"version":1,"conversations":[{"id":"invalid"}]}').conversations, [])
  assert.deepEqual(parseHistory('broken-json').conversations, [])
  const long = [{ role: 'user', content: 'x'.repeat(4000) }, { role: 'assistant', content: 'x'.repeat(16_000) }, ...good.messages]
  assert.deepEqual(contextFor(long), good.messages)
})
