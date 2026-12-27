import { wallpapers } from '../identity/wallpaper'
import type { Wallpaper } from '../identity/wallpaper'
import { apps, isAppId } from './registry'
import type { AppId } from './registry'

export type Theme = 'system' | 'light' | 'dark'
export type Preferences = { theme: Theme; wallpaper: Wallpaper; motion: 'system' | 'reduce'; parallax: boolean; lighting: 'day' | 'night'; shortcuts: 'grid' | 'column' }
export type Area = { width: number; height: number }
export type Rect = Area & { x: number; y: number }
export type AppWindow = { id: AppId; rect: Rect; minimized: boolean; maximized: boolean }
export type DesktopState = { preferences: Preferences; windows: AppWindow[]; recent: AppId[]; lightingManual?: boolean }

export type Action =
  | { type: 'preferences'; value: Partial<Preferences> }
  | { type: 'open'; id: AppId; area: Area }
  | { type: 'focus' | 'close' | 'minimize' | 'maximize'; id: AppId }
  | { type: 'geometry'; id: AppId; rect: Rect }
  | { type: 'reset' }

export const desktopKey = 'kennyos.desktop'
export function defaultLightingByTime(now = new Date()): 'day' | 'night' {
  const hour = now.getHours()
  return hour >= 6 && hour < 18 ? 'day' : 'night'
}
const defaults: Preferences = { theme: 'system', wallpaper: 'fusion', motion: 'system', parallax: false, lighting: 'day', shortcuts: 'grid' }

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function readDesktop(): DesktopState {
  const state: DesktopState = {
    preferences: { ...defaults, lighting: defaultLightingByTime() },
    windows: [],
    recent: [],
    lightingManual: false,
  }
  try {
    const stored = record(JSON.parse(localStorage.getItem(desktopKey) ?? 'null'))
    if (stored.version !== 1) return state
    const { theme, wallpaper, motion, parallax, lighting, shortcuts } = record(stored.preferences)
    if (theme === 'system' || theme === 'light' || theme === 'dark') state.preferences.theme = theme
    if (typeof wallpaper === 'string' && Object.hasOwn(wallpapers, wallpaper)) state.preferences.wallpaper = wallpaper as Wallpaper
    if (motion === 'system' || motion === 'reduce') state.preferences.motion = motion
    if (shortcuts === 'grid' || shortcuts === 'column') state.preferences.shortcuts = shortcuts
    if (stored.lightingManual === true && (lighting === 'day' || lighting === 'night')) {
      state.preferences.lighting = lighting
      state.lightingManual = true
    }
    if (Array.isArray(stored.recent)) state.recent = [...new Set(stored.recent.filter(isAppId))].slice(0, 5)
    if (typeof parallax === 'boolean') state.preferences.parallax = parallax
    if (Array.isArray(stored.windows)) {
      const seen = new Set<AppId>()
      for (const entry of stored.windows.slice(0, 24)) {
        const { id, rect, minimized, maximized } = record(entry)
        if (!isAppId(id) || seen.has(id) || typeof minimized !== 'boolean' || typeof maximized !== 'boolean') continue
        const { x, y, width, height } = record(rect)
        if (typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number' || typeof height !== 'number'
          || ![x, y, width, height].every(n => Number.isFinite(n) && n >= 0 && n <= 8192) || width < 40 || height < 40) continue
        seen.add(id)
        state.windows.push({ id, rect: { x, y, width, height }, minimized, maximized })
      }
    }
  } catch {
    // Storage can be blocked or contain invalid JSON.
  }
  return state
}

export function saveDesktop(state: DesktopState) {
  try {
    localStorage.setItem(desktopKey, JSON.stringify({ version: 1, ...state }))
  } catch {
    // The current workspace remains usable when storage is unavailable.
  }
}

export function constrain(rect: Rect, area: Area, id: AppId): Rect {
  const min = apps[id].min
  const width = Math.min(area.width, Math.max(min[0], rect.width))
  const height = Math.min(area.height, Math.max(min[1], rect.height))
  return {
    width, height,
    x: Math.max(0, Math.min(area.width - width, rect.x)),
    y: Math.max(0, Math.min(area.height - height, rect.y)),
  }
}

function initialRect(id: AppId, area: Area, count: number) {
  const [width, height] = apps[id].size
  const offset = Math.min(count, 5) * 32
  const x = area.width * (id === 'about' ? .12 : .32) + offset
  const y = area.height * (id === 'about' ? .17 : .12) + offset * .65
  return constrain({ x: Math.round(x), y: Math.round(y), width, height }, area, id)
}

export function activeWindow(windows: AppWindow[]) {
  return windows.findLast(item => !item.minimized)
}

export function desktopReducer(state: DesktopState, action: Action): DesktopState {
  if (action.type === 'preferences') {
    const manual = action.value.lighting !== undefined ? true : state.lightingManual
    return { ...state, lightingManual: manual, preferences: { ...state.preferences, ...action.value } }
  }
  if (action.type === 'reset') return { ...state, windows: [] }
  const existing = state.windows.find(item => item.id === action.id)
  if (action.type === 'open') {
    const next = existing ? { ...existing, minimized: false } : {
      id: action.id, rect: initialRect(action.id, action.area, state.windows.length), minimized: false, maximized: action.id === 'skyrift',
    }
    return { ...state, recent: [action.id, ...state.recent.filter(id => id !== action.id)].slice(0, 5), windows: [...state.windows.filter(item => item.id !== action.id), next] }
  }
  if (!existing) return state
  if (action.type === 'close') return { ...state, windows: state.windows.filter(item => item.id !== action.id) }
  if (action.type === 'focus') {
    if (existing.minimized || state.windows.at(-1) === existing) return state
    return { ...state, windows: [...state.windows.filter(item => item !== existing), existing] }
  }
  return {
    ...state,
    windows: state.windows.map(item => item !== existing ? item : action.type === 'minimize'
      ? { ...item, minimized: true } : action.type === 'maximize'
        ? { ...item, maximized: !item.maximized } : action.type === 'geometry'
          ? { ...item, rect: action.rect } : item),
  }
}
