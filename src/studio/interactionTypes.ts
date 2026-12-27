export const studioObjects = {
  monitor: 'Monitor',
  pitwall: 'PITWALL',
  skyrift: 'SKYRIFT',
  prism: 'C-PRISM',
  atlas: 'Atlas Research',
  lamp: 'Desk lamp',
  keyboard: 'Keyboard',
  window: 'Panoramic window',
  artwork: 'Wall photo',
  gallery: 'Development photos',
  github: 'Open Source',
} as const

export const developmentCaptions = [
  'When I was working on PITWALL',
  'When I was building Atlas Research',
] as const

export type ObjectId = keyof typeof studioObjects
export type InspectionId = Exclude<ObjectId, 'monitor'>
export const studioCueIds = ['prism', 'atlas', 'github', 'lamp', 'keyboard', 'artwork', 'gallery', 'skyrift'] as const
export type StudioCueId = typeof studioCueIds[number]

const guideStorageKey = 'kennyos.studio.guide.v1'

export function readGuideDismissed(): boolean {
  try {
    return localStorage.getItem(guideStorageKey) === 'dismissed'
  } catch {
    return false
  }
}

export function persistGuideDismissed() {
  try {
    localStorage.setItem(guideStorageKey, 'dismissed')
  } catch {
    // Storage may be disabled in private browsing contexts.
  }
}
export type Finish = 'hybrid' | 'titanium' | 'glass'
export type Hover = { label: string; object?: ObjectId; node?: AtlasNode; x: number; y: number }

export const atlasNodes = {
  question: { name: 'Question', text: 'How could a solar race car use less energy over a race?' },
  evidence: { name: 'Evidence', text: 'Compare observations about drag, rolling resistance, and power use.' },
  connections: { name: 'Connections', text: 'Trace how speed, aero setup, and strategy affect one another.' },
  notes: { name: 'Source notes', text: 'Example notes record a test condition, a measurement, and its uncertainty.' },
  synthesis: { name: 'Synthesis', text: 'Example hypothesis: a lower cruising speed could save more energy than a small setup change.' },
} as const

export type AtlasNode = keyof typeof atlasNodes
export type AtlasBranch = 'evidence' | 'connections'
export type Inspection = {
  id: InspectionId
  exploded: boolean
  finish: Finish
  node: AtlasNode
  branches: Record<AtlasBranch, boolean>
}
