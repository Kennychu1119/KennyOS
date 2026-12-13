import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AudioContext } from './context'
import { createAudioEngine } from './engine'
import { soundtrackPath } from './soundtrack'

export function AudioProvider({ children }: { children: ReactNode }) {
  const [audio] = useState(() => createAudioEngine(soundtrackPath(import.meta.env.VITE_KENNYOS_SOUNDTRACK_URL)))

  useEffect(() => {
    const visibility = () => audio.visibility(document.hidden)
    function clicked(event: MouseEvent) {
      const control = event.target instanceof Element && event.target.closest('button, a[href], summary')
      if (control && !control.hasAttribute('data-sound')) audio.cue('mouse')
    }
    visibility()
    document.addEventListener('visibilitychange', visibility)
    document.addEventListener('click', clicked)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      document.removeEventListener('click', clicked)
      audio.dispose()
    }
  }, [audio])

  return <AudioContext.Provider value={audio}>{children}</AudioContext.Provider>
}
