import { prismOutline } from './prism'

export const wallpapers = {
  fusion: 'Fusion',
  field: 'Light Field',
  grid: 'Assembly',
} as const

export type Wallpaper = keyof typeof wallpapers
export type ResolvedTheme = 'light' | 'dark'
export type ScreenAppearance = { theme: ResolvedTheme; wallpaper: Wallpaper }

const cache = new Map<string, { canvas: HTMLCanvasElement; url?: string }>()
const fallback: ScreenAppearance = { theme: 'dark', wallpaper: 'fusion' }
type Point = readonly [number, number]
type Alloy = { face: readonly [string, string, string]; edge: string; underside: string }

function contour(ctx: CanvasRenderingContext2D, points: readonly Point[]) {
  ctx.beginPath()
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
}

function fill(ctx: CanvasRenderingContext2D, points: readonly Point[], paint: string | CanvasGradient) {
  contour(ctx, points)
  ctx.fillStyle = paint
  ctx.fill()
}

function shadeGround(ctx: CanvasRenderingContext2D, dark: boolean) {
  const base = ctx.createLinearGradient(132, 28, 1102, 745)
  base.addColorStop(0, dark ? '#293334' : '#f2efe7')
  base.addColorStop(.58, dark ? '#20292c' : '#d9ded3')
  base.addColorStop(1, dark ? '#111919' : '#a8b4a7')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 1280, 720)

  const bounce = ctx.createRadialGradient(330, 38, 12, 330, 38, 710)
  bounce.addColorStop(0, dark ? '#789f921c' : '#fff7df80')
  bounce.addColorStop(1, dark ? '#789f9200' : '#fff7df00')
  ctx.fillStyle = bounce
  ctx.fillRect(0, 0, 1280, 720)

  ctx.fillStyle = dark ? '#d5e6de1b' : '#36524a18'
  for (let y = 35; y < 720; y += 36) {
    for (let x = 34; x < 1280; x += 36) ctx.fillRect(x, y, 1, 1)
  }
}

function plate(ctx: CanvasRenderingContext2D, points: readonly Point[], alloy: Alloy, dark: boolean, thickness: Point) {
  const [dx, dy] = thickness
  const base = points.map(([x, y]): Point => [x + dx, y + dy])

  ctx.save()
  ctx.shadowColor = dark ? '#020505c7' : '#28352d62'
  ctx.shadowBlur = 38
  ctx.shadowOffsetX = 11
  ctx.shadowOffsetY = 23
  fill(ctx, base, alloy.underside)
  ctx.restore()

  const winding = Math.sign(points.reduce((area, [x, y], index) => {
    const [nx, ny] = points[(index + 1) % points.length]
    return area + x * ny - y * nx
  }, 0))
  points.forEach(([x, y], i) => {
    const next = (i + 1) % points.length
    const [nx, ny] = points[next]
    // Only the edges that face the extrusion direction can be seen.
    if (((nx - x) * dy - (ny - y) * dx) * winding >= 0) return
    const flank = ctx.createLinearGradient(x, y, x + dx, y + dy)
    flank.addColorStop(0, alloy.edge)
    flank.addColorStop(.31, alloy.underside)
    flank.addColorStop(1, dark ? '#192b2b' : '#6e8077')
    fill(ctx, [points[i], points[next], base[next], base[i]], flank)
  })

  const top = Math.min(...points.map(point => point[1]))
  const bottom = Math.max(...points.map(point => point[1]))
  const surface = ctx.createLinearGradient(516, top - 40, 1003, bottom)
  alloy.face.forEach((color, index) => surface.addColorStop([0, .54, 1][index], color))
  fill(ctx, points, surface)

  ctx.save()
  contour(ctx, points)
  ctx.clip()
  const reflection = ctx.createLinearGradient(720, top, 960, bottom)
  reflection.addColorStop(0, '#ffffff00')
  reflection.addColorStop(.34, '#f3fff021')
  reflection.addColorStop(.46, '#f3fff009')
  reflection.addColorStop(1, '#ffffff00')
  ctx.fillStyle = reflection
  ctx.fillRect(0, top, 1280, bottom - top)
  ctx.strokeStyle = dark ? '#cadbd012' : '#40594d0e'
  ctx.lineWidth = .55
  ctx.beginPath()
  for (let y = top - 40; y < bottom + 150; y += 4) {
    ctx.moveTo(330, y)
    ctx.lineTo(1280, y - 128)
  }
  ctx.stroke()
  ctx.restore()

  contour(ctx, points)
  ctx.lineWidth = 1.4
  ctx.strokeStyle = dark ? '#cadad36a' : '#f9fbecba'
  ctx.stroke()
}

function drawLightField(ctx: CanvasRenderingContext2D, dark: boolean) {
  const alloys: Alloy[] = dark
    ? [
        { face: ['#4c5d62', '#384a4e', '#253638'], edge: '#7c9697', underside: '#334c4c' },
        { face: ['#64817b', '#486761', '#304a48'], edge: '#96b4a8', underside: '#486966' },
        { face: ['#a0b7aa', '#6e8c83', '#46645e'], edge: '#b9cabe', underside: '#577970' },
      ]
    : [
        { face: ['#c3cdc4', '#a0b1a8', '#82978e'], edge: '#dfede3', underside: '#869b91' },
        { face: ['#e3ebdf', '#c4d1c5', '#a4b9ab'], edge: '#f3f8e9', underside: '#96ab9d' },
        { face: ['#faf6e9', '#e0e7d8', '#b4c8b9'], edge: '#fff9e9', underside: '#a3b8aa' },
      ]
  const face: Point[] = [[474, 441], [476, 432], [799, 139], [815, 136], [1170, 236],
    [1174, 243], [845, 558], [833, 560]]
  alloys.forEach((alloy, index) => {
    const outline = face.map(([x, y]): Point => [x - index * 12 + 22, y - 56 + index * 69])
    plate(ctx, outline, alloy, dark, [5, 15])
  })
}

function makeWallpaper({ theme, wallpaper }: ScreenAppearance) {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const dark = theme === 'dark'
  shadeGround(ctx, dark)

  if (wallpaper === 'field') {
    drawLightField(ctx, dark)
    return canvas
  }

  const size = wallpaper === 'grid' ? 15 : 20
  const outline = prismOutline.map(([x, y]): Point => {
    const a = (x - 15) * size
    const b = (y - 16) * size
    return [733 + a * .96 + b * .23, 325 - a * .19 + b * .87]
  })

  if (wallpaper === 'grid') {
    ctx.strokeStyle = dark ? '#a4b5a52d' : '#4c5d4e28'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const y of [118, 207, 296, 385, 474, 563]) {
      ctx.moveTo(168, y)
      ctx.lineTo(1107, y)
    }
    for (const x of [260, 402, 544, 686, 828, 970]) {
      ctx.moveTo(x, 80)
      ctx.lineTo(x, 634)
    }
    ctx.stroke()
    const edges = outline.map(([x, y]): Point => [x + 52, y + 55])
    fill(ctx, edges, dark ? '#37443a66' : '#87918035')
    ctx.strokeStyle = dark ? '#869e89a8' : '#65766485'
    ctx.stroke()
    fill(ctx, outline, dark ? '#1c242070' : '#f0eee5a8')
    ctx.strokeStyle = dark ? '#b7cbbb' : '#536658'
    ctx.stroke()
    return canvas
  }

  const alloy: Alloy = dark
    ? { face: ['#bbc9c4', '#728b83', '#4d6a63'], edge: '#a1b6ab', underside: '#4e6e61' }
    : { face: ['#faf6e8', '#d5ded1', '#aebfb0'], edge: '#f0f2e4', underside: '#95aba0' }
  plate(ctx, outline, alloy, dark, [36, 46])
  const keyline = outline.map(([x, y]): Point => [733 + (x - 733) * .967, 325 + (y - 325) * .967])
  contour(ctx, keyline)
  ctx.lineWidth = .8
  ctx.strokeStyle = dark ? '#f1fff249' : '#ffffff7c'
  ctx.stroke()
  return canvas
}

function entry(appearance: ScreenAppearance) {
  const key = appearance.theme + '/' + appearance.wallpaper
  let item = cache.get(key)
  if (!item) {
    item = { canvas: makeWallpaper(appearance) }
    cache.set(key, item)
  }
  return item
}

export function getWallpaper(appearance: ScreenAppearance = fallback) {
  return entry(appearance).canvas
}

export function getWallpaperUrl(appearance: ScreenAppearance) {
  const item = entry(appearance)
  return item.url ??= item.canvas.toDataURL()
}
