import { useEffect, useState } from 'react'

export type PowerAction = 'sleep' | 'restart' | 'shutdown'
type DisplayState = 'running' | 'sleeping' | 'shutting-down' | 'powered-off' | 'restarting'

export function usePower(booting: boolean, reduced: boolean, replay: () => void) {
  const [display, setDisplay] = useState<DisplayState>('running')
  const state = booting ? 'booting' : display
  const lit = display === 'running'

  useEffect(() => {
    if (display !== 'shutting-down' && display !== 'restarting') return
    const timer = window.setTimeout(() => {
      if (display === 'restarting') replay()
      setDisplay(display === 'restarting' ? 'running' : 'powered-off')
    }, reduced ? 0 : 250)
    return () => window.clearTimeout(timer)
  }, [display, reduced, replay])

  function request(action: PowerAction) {
    if (booting) return
    setDisplay(current => current !== 'running' ? current
      : action === 'sleep' ? 'sleeping' : action === 'shutdown' ? 'shutting-down' : 'restarting')
  }

  function recover() {
    if (state === 'powered-off') replay()
    if (state === 'powered-off' || state === 'sleeping') setDisplay('running')
  }

  return { state, lit, request, recover }
}
