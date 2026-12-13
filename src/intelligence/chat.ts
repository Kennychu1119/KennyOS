export type Mode = 'chat' | 'reasoning'
export type Message = { role: 'user' | 'assistant'; content: string }
export type Conversation = { id: string; title: string; messages: Message[] }
export type History = { welcomed: boolean; active: string; conversations: Conversation[] }

const key = 'kennyos.intelligence.v1'
const storageLimit = 2_000_000
export const endpoint = '/api/intelligence/chat'
export const maxPrompt = 4000
const empty: History = { welcomed: false, active: '', conversations: [] }

export function parseHistory(raw: string | null): History {
  if (!raw || raw.length > storageLimit) return empty
  try {
    const value = JSON.parse(raw)
    if (value.version !== 1 || !Array.isArray(value.conversations)) return empty
    const seen = new Set<string>()
    const conversations = value.conversations.slice(0, 12).filter((item: Conversation) => {
      if (!item || typeof item.id !== 'string' || !/^[a-z0-9-]{1,48}$/i.test(item.id) || seen.has(item.id)
        || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 72
        || !Array.isArray(item.messages) || item.messages.length > 20
        || !item.messages.every((message, index) => message
          && message.role === (index % 2 ? 'assistant' : 'user')
          && typeof message.content === 'string' && !!message.content.trim()
          && message.content.length <= (index % 2 ? 16_000 : maxPrompt))) return false
      seen.add(item.id)
      return true
    }).map(({ id, title, messages }: Conversation) => ({ id, title, messages: messages.map(({ role, content }) => ({ role, content })) }))
    return {
      welcomed: value.welcomed === true,
      active: seen.has(value.active) ? value.active : conversations[0]?.id ?? '',
      conversations,
    }
  } catch { return empty }
}

export function loadHistory() {
  try { return parseHistory(localStorage.getItem(key)) } catch { return empty }
}

export function saveHistory(history: History) {
  try {
    const encoded = JSON.stringify({ ...history, version: 1 })
    if (encoded.length > storageLimit) return false
    localStorage.setItem(key, encoded)
    return true
  } catch { return false }
}

export function contextFor(messages: Message[]) {
  const context = messages.slice(-1)
  let size = context[0]?.content.length ?? 0
  for (let i = messages.length - 3; i >= 0 && context.length < 15; i -= 2) {
    const pair = messages.slice(i, i + 2)
    size += pair[0].content.length + pair[1].content.length
    if (size > 12_000) break
    context.unshift(...pair)
  }
  return context
}

export async function readAnswer(stream: ReadableStream<Uint8Array>, onDelta: (delta: string) => void) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  let total = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) throw Error('stream')
      pending += decoder.decode(value, { stream: true })
      if (pending.length > 131_072) throw Error('stream')
      let end
      while ((end = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, end)
        pending = pending.slice(end + 1)
        const item = JSON.parse(line)
        if (item.error) throw Error(item.error === 'timeout' ? 'timeout' : 'stream')
        if (item.done === true && total) return item.truncated === true
        if (typeof item.delta !== 'string' || !item.delta) throw Error('stream')
        total += item.delta.length
        if (total > 16_000) throw Error('stream')
        onDelta(item.delta)
      }
    }
  } finally { void reader.cancel().catch(() => {}) }
}

export async function streamAnswer(mode: Mode, messages: Message[], code: string, signal: AbortSignal, onDelta: (delta: string) => void) {
  const response = await fetch(endpoint, {
    method: 'POST', signal, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + code },
    body: JSON.stringify({ mode, messages: contextFor(messages) }),
  })
  if (!response.ok) {
    if (response.status === 401) throw Error('access')
    if (response.status === 429) throw Error('limit')
    if (response.status === 503 || response.status === 404) throw Error('unavailable')
    if (response.status === 502) {
      const reply = await response.json().catch(() => null)
      throw Error(reply?.error === 'timeout' ? 'timeout' : 'provider')
    }
    throw Error('request')
  }
  if (!response.body || !response.headers.get('content-type')?.startsWith('application/x-ndjson')) throw Error('unavailable')
  return readAnswer(response.body, onDelta)
}
