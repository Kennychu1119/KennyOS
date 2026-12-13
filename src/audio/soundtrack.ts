export const soundtrack = {
  title: 'Kids',
  artist: 'Kyle Dixon & Michael Stein',
  album: 'Stranger Things, Volume One',
} as const

export const soundtrackRoute = '/audio/kids.mp3'

export function soundtrackPath(configured: string | undefined) {
  if (!configured) return soundtrackRoute
  if (!configured.startsWith('/') || configured.startsWith('//') || /[\\\s]/.test(configured)) return undefined
  return configured
}
