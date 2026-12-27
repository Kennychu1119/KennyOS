import { Mark } from '../identity/Mark'
import type { AppId } from './registry'

const strokes = {
  intelligence: 'M10.5 4H7L3.5 7.5v9L7 20h6m-4-3H8l-1.5-1.5v-7L8 7h2m6-1 1.8 4.2L22 12l-4.2 1.8L16 18l-1.8-4.2L10 12l4.2-1.8L16 6z',
  showcase: 'M3 5h14v12H3zM6 14l4-5 4 5M9 20h12V8',
  document: 'M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h5',
  pitwall: 'M3 15l4-4h4l3-4h5v4h2v4h-3m-7 0h3m-8 2a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm8 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z',
  atlas: 'M12 4l8 4v8l-8 4-8-4V8zm0 0v16M4 8l8 5 8-5M4 16l8-3 8 3',
  skyrift: 'M3 6h5l7 12h-5L3 6zm7 0h4l5 8-2 4-7-12zm6 0h5l-2.5 5L16 6z',
  lab: 'M10 4h4m-3 0v6l-5 7a2 2 0 0 0 1.7 3h8.6a2 2 0 0 0 1.7-3l-5-7V4m-4 10h6',
  files: 'M4 8h6l2 3h8v8H4zm0 0V5h7l2 3h6v3',
  terminal: 'M4 6h16v12H4zm3 3 3 3-3 3m6 0h4',
  github: 'M7 6v9m0 0v3m0-3c0-3 3-4 6-4h4m0 0V7m0 4v4M7 6h.01M7 18h.01M17 6h.01M17 16h.01',
  contact: 'M4 7h16v11H4zm0 0 8 6 8-6m-7 9h4',
  settings: 'M5 7h7m4 0h3m-5-2v4M5 12h3m4 0h7m-9-2v4m-5 3h9m4 0h1m-3-2v4',
  close: 'm7 7 10 10M17 7 7 17',
  minimize: 'M6 16h12',
  maximize: 'M7 7h10v10H7z',
  restore: 'M9 6h9v9m-3-6v9H6V9z',
  back: 'M19 12H5m6-6-6 6 6 6',
  search: 'M15 15l4 4m-2-8a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z',
  chevron: 'm6 9 6 6 6-6',
  launch: 'M8 16l8-8m-6 0h6v6',
  resize: 'M10 18l8-8m-3 8 3-3',
} as const

export function Icon({ name }: { name: AppId | keyof typeof strokes }) {
  if (name === 'about') return <Mark />
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={strokes[name]} stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
