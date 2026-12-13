import * as THREE from 'three'
import { createAirTraffic } from './airTraffic'
import { canvasTexture, seededRandom } from './modeling'
import type { Modeling } from './modeling'

const daylight = { top: '#789ab9', mid: '#a6b9ce', horizon: '#e9d7cf', haze: '#ffe7cf93', bounce: '#dbe6ff72', cloud: '#f8f3ed4f' }
const evening = { top: '#080f2c', mid: '#222042', horizon: '#63335d', haze: '#f05b9a87', bounce: '#446bfb9e', cloud: '#ac8bd231' }

function skyMap(palette: typeof daylight) {
  return canvasTexture(512, 256, ctx => {
    const sky = ctx.createLinearGradient(0, 57, 0, 179)
    sky.addColorStop(0, palette.top)
    sky.addColorStop(.57, palette.mid)
    sky.addColorStop(1, palette.horizon)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 512, 256)

    function veil(x: number, y: number, width: number, height: number, color: string) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(width, height)
      const tint = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      tint.addColorStop(0, color)
      tint.addColorStop(1, '#ffffff00')
      ctx.fillStyle = tint
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }

    veil(181, 142, 177, 49, palette.haze)
    veil(338, 132, 138, 51, palette.bounce)
    const random = seededRandom(1123)
    for (let i = 0; i < 19; i++) veil(random() * 512, 82 + random() * 83, 53 + random() * 80, 2 + random() * 9, palette.cloud)
  })
}

const bands = [
  { depth: -31, width: 83, height: 25, centerY: .05, seed: 21, count: 50, roof: 167, spread: 87, detail: .50,
    day: ['#9caabc', '#c5bbca'], night: ['#373b67', '#744c7c'] },
  { depth: -19, width: 60, height: 18, centerY: -.18, seed: 63, count: 41, roof: 180, spread: 94, detail: .74,
    day: ['#738aa0', '#a5adbf'], night: ['#252952', '#594566'] },
  { depth: -10, width: 42, height: 12, centerY: -.78, seed: 92, count: 31, roof: 188, spread: 92, detail: .94,
    day: ['#4c657d', '#7d8d9f'], night: ['#121a35', '#2c3551'] },
] as const

const facadeWidth = 1024
const facadeHeight = 512
const accents = ['#64e5ff', '#9d82ff', '#ff65b9', '#ffbf7a', '#7ab6ff'] as const
const signs = ['AERO', 'TIDE', 'NOVA', 'NODE'] as const

type Crown = 'blade' | 'terraced' | 'gate'
function drawCrown(ctx: CanvasRenderingContext2D, type: Crown, x: number, y: number, width: number) {
  if (type === 'gate') {
    ctx.fillRect(x - 2, y - 21, width * .27, 22)
    ctx.fillRect(x + width * .77, y - 29, width * .29, 30)
    ctx.fillRect(x, y - 17, width, 4)
  } else if (type === 'terraced') {
    ctx.fillRect(x, y - 8, width * .83, 9)
    ctx.fillRect(x + width * .15, y - 15, width * .53, 8)
    ctx.fillRect(x + width * .27, y - 22, width * .25, 8)
  } else {
    ctx.beginPath()
    ctx.moveTo(x, y + 1)
    ctx.lineTo(x + width * .19, y - 17)
    ctx.lineTo(x + width * .82, y - 7)
    ctx.lineTo(x + width, y + 1)
    ctx.closePath()
    ctx.fill()
  }
}

function skylineMap(band: typeof bands[number], night: boolean) {
  return canvasTexture(facadeWidth, facadeHeight, ctx => {
    const random = seededRandom(band.seed)
    const facade = night ? band.night : band.day
    const pitch = facadeWidth / band.count
    const blocks: { x: number; width: number; roof: number }[] = []

    for (let i = 0; i < band.count; i++) {
      const x = Math.round(i * pitch + pitch * (.08 + random() * .17))
      const landmark = i % 8 === 2 || i % 13 === 7
      const width = Math.max(9, Math.round(pitch * ((landmark ? .77 : .46) + random() * .43)))
      const side = Math.max(2, Math.round(width * .23))
      const crown: Crown = i % 5 === 3 ? 'gate' : i % 3 === 2 ? 'terraced' : 'blade'
      const roof = Math.round(band.roof + band.spread * random() - (landmark ? (i % 2 === 0 ? 94 : 69) : 0))
      const setback = landmark ? 9 + Math.round(random() * 17) : Math.round(random() * 7)
      const core = Math.max(5, width - side * 2)
      const towerColor = accents[Math.floor(random() * accents.length)]
      const height = facadeHeight - roof
      const streetLevel = roof + setback
      blocks.push({ x, width, roof: streetLevel })

      const stone = ctx.createLinearGradient(x, roof, x + 34, facadeHeight)
      stone.addColorStop(0, facade[0])
      stone.addColorStop(.55, facade[0])
      stone.addColorStop(1, facade[1])
      ctx.fillStyle = stone
      ctx.fillRect(x, streetLevel, width, height)
      ctx.fillRect(x + side, roof, core, setback + 1)
      if (landmark) drawCrown(ctx, crown, x + side, roof, core)
      ctx.fillStyle = night ? '#98b5ec39' : '#dae5ed73'
      ctx.fillRect(x, streetLevel, 1.2, height)
      ctx.fillRect(x + side, roof, core, 1.4)
      ctx.fillStyle = night ? '#0e132966' : '#344e6480'
      ctx.fillRect(x + width - side + 1, streetLevel + 1, side - 1, height)

      const columnGap = width > 22 ? 4 : 3
      const floorGap = band.detail > .7 ? 6 : 8
      for (let y = streetLevel + 7; y < Math.min(facadeHeight - 2, roof + 214); y += floorGap) {
        for (let column = 3; column < width - side; column += columnGap) {
          const lit = random()
          if (lit < .40) continue
          ctx.globalAlpha = (night ? (lit > .91 ? .93 : .48) : .21) * band.detail
          ctx.fillStyle = night ? (lit > .81 ? '#ffce9d' : '#9daeee') : (lit > .82 ? '#f9e6d9' : '#3e566f')
          ctx.fillRect(x + column, y, columnGap - 1.35, 1.8)
        }
      }
      ctx.globalAlpha = 1

      if (!landmark) continue
      const spine = x + side
      const mast = crown === 'gate' ? 36 : i % 3 === 1 ? 28 : 22
      const antenna = spine + core * (crown === 'gate' ? .92 : .46)
      ctx.fillStyle = facade[0]
      ctx.fillRect(antenna, roof - mast, 1.2, mast)
      ctx.fillRect(x + 2, streetLevel + 20, width - 4, 12)
      if (!night) continue

      ctx.save()
      ctx.beginPath()
      ctx.rect(x, streetLevel, width, height)
      ctx.clip()
      ctx.globalAlpha = .69 + .31 * band.detail
      ctx.shadowColor = towerColor
      ctx.shadowBlur = 9
      ctx.fillStyle = towerColor
      ctx.fillRect(spine - 2, streetLevel + 2, 1.8, Math.min(height * .59, 143))
      ctx.fillRect(x + 2, streetLevel + 4, width - 5, 2.1)
      ctx.fillRect(x + 3, streetLevel + 34, width - side - 2, 1.8)
      if (i % 2 === 0) ctx.fillRect(x + width - 3, streetLevel + 11, 1.2, 86)
      if (band.detail > .7 && i % 3 !== 0) {
        ctx.font = 'bold 7px monospace'
        ctx.fillText(signs[(i + band.seed) % signs.length], x + 3, streetLevel + 29, width - 6)
      }
      ctx.restore()
      ctx.fillStyle = towerColor
      ctx.fillRect(antenna - .6, roof - mast - .6, 2.6, 2.5)
      if (crown === 'gate') {
        ctx.fillRect(spine + 1, roof - 17, core - 2, 1.5)
        ctx.fillRect(spine + core * .80, roof - 28, core * .23, 1.5)
      }
    }

    // Bridges pick up the trim color in daylight and read as continuous light strips at night.
    for (let i = 4; i < blocks.length - 1; i += 5) {
      const left = blocks[i]
      const right = blocks[i + 1]
      const x = left.x + left.width - 2
      const gap = right.x - x + 2
      if (gap < 4) continue
      const y = Math.max(left.roof, right.roof) + 21 + i % 3 * 4
      ctx.fillStyle = facade[0]
      ctx.fillRect(x, y, gap, 6)
      ctx.fillStyle = night ? (i % 2 === 0 ? '#8fd3ee' : '#da8fbe') : facade[1]
      ctx.fillRect(x, y + 1, gap, night ? 1.65 : 1)
    }
  })
}

function pairedSurface(day: THREE.Texture, night: THREE.Texture, mix: { value: number }, cutout = false) {
  const material = new THREE.MeshBasicMaterial({
    map: day, alphaTest: cutout ? .42 : 0, fog: false, toneMapped: false,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.cityNight = mix
    shader.uniforms.nightMap = { value: night }
    shader.fragmentShader = 'uniform sampler2D nightMap;\nuniform float cityNight;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor *= mix(texture2D(map, vMapUv), texture2D(nightMap, vMapUv), cityNight);',
    )
  }
  return material
}

export function createExterior(scene: THREE.Scene, model: Modeling) {
  const planes = new THREE.Group()
  planes.name = 'Panorama / layered future city'
  scene.add(planes)
  const night = { value: 0 }
  const daySky = skyMap(daylight)
  const nightSky = skyMap(evening)
  const textures: THREE.Texture[] = [daySky, nightSky]
  model.mesh(planes, new THREE.PlaneGeometry(104, 42), pairedSurface(daySky, nightSky, night), -9, 4.2, -37, false)

  for (const band of bands) {
    const dayMap = skylineMap(band, false)
    const nightMap = skylineMap(band, true)
    textures.push(dayMap, nightMap)
    model.mesh(planes, new THREE.PlaneGeometry(band.width, band.height), pairedSurface(dayMap, nightMap, night, true),
      -7.5, band.centerY, band.depth, false)
  }

  const traffic = createAirTraffic(planes, night)
  textures.push(traffic.map)
  return {
    setNight: (amount: number) => { night.value = amount },
    moveTraffic: traffic.tick,
    textures,
  }
}
