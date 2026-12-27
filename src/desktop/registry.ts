import { site } from '../site'

export const desktopContent = {
  owner: 'Kenny',
  about: 'A personal workstation for projects, experiments, and things in progress.',
  links: site.links,
}

type Application = {
  name: string
  kind: 'about' | 'settings' | 'project' | 'utility' | 'directory'
  category: string
  description: string
  size: readonly [number, number]
  min: readonly [number, number]
}

export const apps = {
  intelligence: { name: 'KennyOS Intelligence', kind: 'utility', category: 'Workspace', description: 'Conversational AI powered by OpenAI models.', size: [780, 543], min: [315, 280] },
  showcase: { name: 'KennyOS Showcase', kind: 'utility', category: 'Portfolio', description: 'An introduction to Kenny and his projects.', size: [594, 410], min: [310, 245] },
  about: { name: 'About', kind: 'about', category: 'System', description: 'The story behind the workstation.', size: [470, 350], min: [330, 250] },
  pitwall: { name: 'PITWALL', kind: 'project', category: 'Project', description: 'A Formula racing strategy simulator built around tire, pace and pit-stop decisions.', size: [555, 456], min: [310, 215] },
  atlas: { name: 'Atlas Research', kind: 'project', category: 'Project', description: 'An interactive research workspace that connects questions, evidence and ideas.', size: [555, 456], min: [310, 215] },
  skyrift: { name: 'SKYRIFT', kind: 'project', category: 'Game', description: 'A high-mobility browser FPS with wall runs, grappling and drone combat.', size: [900, 620], min: [420, 420] },
  lab: { name: 'Lab', kind: 'utility', category: 'Workspace', description: 'A space for experiments and work in progress.', size: [485, 357], min: [300, 210] },
  files: { name: 'Files', kind: 'utility', category: 'Utility', description: 'Read notes published to the KennyOS workspace.', size: [555, 360], min: [300, 212] },
  terminal: { name: 'Terminal', kind: 'utility', category: 'Utility', description: 'Open applications using workspace commands.', size: [473, 305], min: [310, 210] },
  github: { name: 'GitHub', kind: 'directory', category: 'Directory', description: 'A place to link public source projects.', size: [396, 263], min: [300, 210] },
  contact: { name: 'Contact', kind: 'directory', category: 'Directory', description: 'A place for published contact channels.', size: [396, 263], min: [300, 210] },
  settings: { name: 'Settings', kind: 'settings', category: 'System', description: 'Customize the desktop and the studio.', size: [477, 498], min: [324, 295] },
} as const satisfies Record<string, Application>

export type AppId = keyof typeof apps
export const appIds = Object.keys(apps) as AppId[]

export function isAppId(value: unknown): value is AppId {
  return typeof value === 'string' && Object.hasOwn(apps, value)
}

function isLinkApp(id: AppId): id is keyof typeof site.links {
  return Object.hasOwn(site.links, id)
}

export function appLink(id: AppId) {
  return isLinkApp(id) ? desktopContent.links[id] : undefined
}
