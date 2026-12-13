import { createContext, useContext } from 'react'
import type { AudioEngine } from './engine'

export const AudioContext = createContext<AudioEngine | null>(null)

export function useAudio() {
  const audio = useContext(AudioContext)
  if (!audio) throw new Error('KennyOS audio provider is missing')
  return audio
}
