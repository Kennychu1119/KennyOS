export const skyriftChannel = 'kennyos:skyrift'

export type GameSource = 'online' | 'local'
export type GameMessage = { type: 'ready' | 'error' | 'exit' } | { type: 'language'; language: 'en' | 'zh-CN' }

// Loopback regression suites intentionally use the offline snapshot. Public
// visitors (and ordinary local previews) start with the independent release.
export function initialGameSource(location: Pick<Location, 'hostname' | 'search'>): GameSource {
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  return loopback && new URLSearchParams(location.search).get('skyrift') === 'local' ? 'local' : 'online'
}

export function gameFrameUrl(url: string, host: string): URL {
  const frame = new URL(url, host)
  frame.searchParams.set('embedded', '1')
  return frame
}

export function readGameMessage(event: Pick<MessageEvent, 'source' | 'origin' | 'data'>, frame: MessageEventSource | null, origin: string): GameMessage | null {
  if (!frame || event.source !== frame || event.origin !== origin || event.data?.channel !== skyriftChannel) return null
  const data = event.data
  if (data.type === 'ready' || data.type === 'error' || data.type === 'exit') return { type: data.type }
  if (data.type === 'language' && (data.language === 'en' || data.language === 'zh-CN')) return { type: 'language', language: data.language }
  return null
}

// An unlinked cross-origin game cannot be reliably paused. Remove that frame
// on focus loss instead of allowing an independent game loop to keep running.
export function keepGameFrame(started: boolean, active: boolean, linked: boolean): boolean {
  return started && (active || linked)
}
