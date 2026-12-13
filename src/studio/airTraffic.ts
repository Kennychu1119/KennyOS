import * as THREE from 'three'
import type { Emitter } from '../audio/flyby'
import { canvasTexture } from './modeling'

type Section = readonly [x: number, bottom: number, top: number, halfWidth: number]
type Route = {
  name: string
  from: readonly [number, number, number]
  to: readonly [number, number, number]
  duration: number
  repeat: number
  phase: number
  scale: readonly [number, number, number]
  tint: string
  lift: number
}

// Flight paths cross at separate altitudes and depths, from local shuttles to distant freighters.
const routes: Route[] = [
  { name: 'distant air shuttle', from: [-23, 3.65, -14.5], to: [15, 4.95, -14], duration: 17, repeat: 20, phase: 7.4, scale: [1, 1, 1], tint: '#6fe3ff', lift: .13 },
  { name: 'local passenger shuttle', from: [8.5, 2.55, -6.3], to: [-13, 2.98, -5.8], duration: 10.8, repeat: 15, phase: 4.3, scale: [.92, .9, .93], tint: '#ffbb84', lift: .16 },
  { name: 'descending cargo carrier', from: [-21, 4.9, -12], to: [10, 2.50, -7.2], duration: 16.7, repeat: 28, phase: 6.8, scale: [1.43, 1.18, 1.19], tint: '#ffa6e0', lift: .30 },
  { name: 'upper express', from: [32, 7.8, -27], to: [-36, 6.8, -26], duration: 23, repeat: 26, phase: 11, scale: [.85, .79, .88], tint: '#99c4ff', lift: .19 },
  { name: 'far eastbound express', from: [-40, 9.25, -29.3], to: [28, 8.50, -25.7], duration: 19.5, repeat: 24, phase: 9.2, scale: [.60, .63, .66], tint: '#b3fffb', lift: .18 },
  { name: 'tower service craft', from: [-25, 1.85, -11.5], to: [8, 3.95, -12.9], duration: 15, repeat: 21, phase: 10.2, scale: [.60, .74, .78], tint: '#ffc289', lift: .11 },
  { name: 'cross-city shuttle', from: [19, 2.65, -9.1], to: [-17, 3.55, -11.4], duration: 15.2, repeat: 21, phase: 2.7, scale: [.71, .68, .76], tint: '#a7efff', lift: -.16 },
]

function buildShuttle() {
  const positions: number[] = []
  const colors: number[] = []

  function part(sections: readonly Section[], alloy: readonly string[], offset = 0) {
    const rings = sections.map(([x, bottom, top, width]) => {
      const bevel = (top - bottom) * .29
      return [
        [x, bottom, offset - width * .67], [x, bottom, offset + width * .67],
        [x, bottom + bevel, offset + width], [x, top - bevel, offset + width],
        [x, top, offset + width * .67], [x, top, offset - width * .67],
        [x, top - bevel, offset - width], [x, bottom + bevel, offset - width],
      ]
    })
    const shades = alloy.map(value => new THREE.Color(value))
    function triangle(a: number[], b: number[], c: number[], shade: THREE.Color) {
      positions.push(...a, ...b, ...c)
      for (let i = 0; i < 3; i++) colors.push(shade.r, shade.g, shade.b)
    }
    for (let i = 1; i < rings.length; i++) {
      const back = rings[i - 1]
      const front = rings[i]
      for (let side = 0; side < 8; side++) {
        const next = (side + 1) % 8
        const shade = shades[side]
        triangle(back[side], back[next], front[side], shade)
        triangle(front[side], back[next], front[next], shade)
      }
    }
    const tail = rings[0]
    const nose = rings[rings.length - 1]
    for (let side = 1; side < 7; side++) {
      triangle(tail[0], tail[side + 1], tail[side], shades[0])
      triangle(nose[0], nose[side], nose[side + 1], shades[3])
    }
  }

  const hull = ['#232e46', '#414c66', '#69728c', '#9b9eb4', '#bcc3d6', '#949bb1', '#535e78', '#33394f']
  const cockpit = ['#171f32', '#293951', '#354c6e', '#55709b', '#7396b3', '#4d678a', '#283c59', '#232c43']
  const pods = ['#25314a', '#414966', '#77788c', '#b99182', '#9a8c9c', '#97838a', '#5e5473', '#353850']
  part([[-.58, -.099, .093, .139], [-.31, -.13, .13, .234], [.32, -.099, .11, .190], [.64, -.037, .062, .075]], hull)
  part([[-.31, .087, .128, .12], [-.19, .105, .184, .142], [.15, .092, .168, .115], [.44, .064, .102, .069]], cockpit)
  for (const side of [-1, 1]) {
    part([[-.61, -.12, .017, .070], [-.48, -.142, .061, .093], [.10, -.087, .030, .076], [.31, -.046, .004, .022]], pods, side * .236)
    part([[-.58, -.10, -.03, .046], [-.41, -.104, -.027, .069], [.05, -.073, -.015, .049]], hull, side * .162)
  }
  const body = new THREE.BufferGeometry()
  body.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return body
}

function exhaustMap() {
  return canvasTexture(96, 24, ctx => {
    const flame = ctx.createRadialGradient(78, 12, 0, 76, 12, 18)
    flame.addColorStop(0, '#ffffffcc')
    flame.addColorStop(.23, '#ffffff5a')
    flame.addColorStop(1, '#ffffff00')
    ctx.fillStyle = flame
    ctx.fillRect(0, 0, 96, 24)

    const wake = ctx.createLinearGradient(2, 0, 87, 0)
    wake.addColorStop(0, '#ffffff00')
    wake.addColorStop(.58, '#ffffff29')
    wake.addColorStop(.9, '#ffffffb3')
    wake.addColorStop(1, '#ffffff00')
    ctx.fillStyle = wake
    ctx.beginPath()
    ctx.moveTo(2, 12)
    ctx.lineTo(76, 9)
    ctx.lineTo(87, 12)
    ctx.lineTo(76, 15)
    ctx.closePath()
    ctx.fill()
  })
}

export function createAirTraffic(city: THREE.Group, night: { value: number }) {
  const map = exhaustMap()
  const metal = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false })
  const glow = new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
    blending: THREE.AdditiveBlending, forceSinglePass: true,
  })
  const bodies = new THREE.InstancedMesh(buildShuttle(), metal, routes.length)
  const wakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.03, .255).translate(-.90, -.042, .045), glow, routes.length)
  const cabinLights = new THREE.InstancedMesh(
    new THREE.BoxGeometry(.11, .020, .34).translate(.44, .003, 0),
    new THREE.MeshBasicMaterial({ color: '#d0f5ff', fog: false, toneMapped: false }), routes.length,
  )
  bodies.name = 'Exterior / shuttle fleet'
  wakes.name = 'Exterior / engine wakes'
  cabinLights.name = 'Exterior / shuttle navigation lights'
  for (const batch of [bodies, cabinLights, wakes]) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    batch.frustumCulled = false
    batch.visible = false
    city.add(batch)
  }

  const pilots = routes.map(route => {
    const pilot = new THREE.Object3D()
    pilot.name = 'Exterior / ' + route.name
    pilot.visible = false
    pilot.scale.set(...route.scale)
    city.add(pilot)
    const emitter: Emitter = { id: route.name, position: pilot.position, velocity: new THREE.Vector3(), envelope: 0 }
    return { route, pilot, emitter }
  })
  const tint = new THREE.Color()
  let clock = 0
  const emitters = pilots.map(({ emitter }) => emitter)

  function tick(elapsed: number, allowed: boolean) {
    if (!allowed) {
      bodies.visible = cabinLights.visible = wakes.visible = false
      for (const { pilot, emitter } of pilots) { pilot.visible = false; emitter.envelope = 0 }
      return emitters
    }

    clock += elapsed
    let count = 0
    for (const { route, pilot, emitter } of pilots) {
      const age = (clock + route.phase) % route.repeat
      const along = age / route.duration
      pilot.visible = along < 1
      emitter.envelope = THREE.MathUtils.smoothstep(age, 0, 1.35) * THREE.MathUtils.smoothstep(route.duration - age, 0, 1.35)
      if (!pilot.visible) continue

      const [x, y, z] = route.from
      const [endX, endY, endZ] = route.to
      const dx = endX - x
      const dz = endZ - z
      const rise = Math.sin(Math.PI * along) * route.lift
      pilot.position.set(x + dx * along, y + (endY - y) * along + rise, z + dz * along)
      const climb = endY - y + Math.PI * Math.cos(Math.PI * along) * route.lift
      emitter.velocity.x = dx / route.duration
      emitter.velocity.y = climb / route.duration
      emitter.velocity.z = dz / route.duration
      pilot.rotation.set(.08 * Math.sin(along * Math.PI * 2), -Math.atan2(dz, dx), Math.atan2(climb, Math.hypot(dx, dz)), 'YZX')
      pilot.updateMatrix()
      bodies.setMatrixAt(count, pilot.matrix)
      cabinLights.setMatrixAt(count, pilot.matrix)
      wakes.setMatrixAt(count, pilot.matrix)
      wakes.setColorAt(count, tint.set(route.tint))
      count++
    }

    metal.color.setScalar(1 - night.value * .46)
    glow.opacity = .22 + night.value * .71
    for (const batch of [bodies, cabinLights, wakes]) {
      batch.count = count
      batch.visible = count > 0
      batch.instanceMatrix.needsUpdate = true
    }
    if (wakes.instanceColor) wakes.instanceColor.needsUpdate = true
    return emitters
  }

  return { tick, map }
}
