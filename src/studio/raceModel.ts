import * as THREE from 'three'
import { canvasTexture } from './modeling'
import type { Modeling } from './modeling'
import type { StudioMaterials } from './materials'

// Each station describes the floor, shoulder and crown of one section of bodywork.
type Section = readonly [x: number, floor: number, crown: number, halfWidth: number]

function loft(sections: readonly Section[]) {
  const points: number[] = []
  const indices: number[] = []
  const sides = 8
  for (const [index, [x, floor, crown, width]] of sections.entries()) {
    const shoulder = floor + (crown - floor) * .46
    const ring = [[floor, -.66], [shoulder, -1], [crown, -.46], [crown, .46],
      [shoulder, 1], [floor, .66], [floor - .005, .26], [floor - .005, -.26]]
    for (const [y, z] of ring) points.push(x, y, z * width)
    if (index === 0) continue
    for (let j = 0; j < sides; j++) {
      const a = (index - 1) * sides + j
      const b = (index - 1) * sides + (j + 1) % sides
      indices.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  const tail = (sections.length - 1) * sides
  for (let j = 1; j < sides - 1; j++) indices.push(0, j + 1, j, tail, tail + j, tail + j + 1)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function createRaceModel(car: THREE.Group, model: Modeling, m: StudioMaterials) {
  const { box, mesh, instances, rod } = model
  const shell = new THREE.MeshPhysicalMaterial({
    color: '#262d2a', roughness: .34, metalness: .24, clearcoat: .56, clearcoatRoughness: .18,
  })
  const carbon = new THREE.MeshStandardMaterial({ color: '#191e1d', roughness: .53, metalness: .24 })
  const lime = new THREE.MeshStandardMaterial({ color: '#bdd74c', roughness: .45, metalness: .12 })
  const rim = new THREE.MeshStandardMaterial({ color: '#454d4b', roughness: .29, metalness: .65 })

  box(car, m.graphite, [1.29, .045, .40], [0, -.018, 0], .016)
  const label = canvasTexture(256, 48, ctx => {
    ctx.fillStyle = '#303733'
    ctx.fillRect(0, 0, 256, 48)
    ctx.fillStyle = '#c7df64'
    ctx.fillRect(0, 0, 10, 48)
    ctx.fillStyle = '#edf0e1'
    ctx.font = '600 20px monospace'
    ctx.fillText('PITWALL / STUDY', 23, 31)
  })
  mesh(car, new THREE.PlaneGeometry(.37, .038),
    new THREE.MeshStandardMaterial({ map: label, roughness: .78 }), .025, -.015, .201, false)

  const race = new THREE.Group()
  race.name = 'PITWALL aerodynamic study'
  car.add(race)
  mesh(race, loft([
    [-.53, .087, .105, .019], [-.44, .086, .133, .035], [-.32, .081, .158, .047],
    [-.19, .075, .170, .064], [-.083, .076, .187, .082], [.047, .073, .208, .083],
    [.17, .063, .224, .066], [.30, .063, .175, .047], [.435, .072, .124, .023],
  ]), shell, 0, 0, 0)
  box(race, carbon, [.90, .014, .286], [-.015, .067, 0], .006)
  box(race, carbon, [.17, .026, .20], [.40, .078, 0], .007)
  box(race, carbon, [.168, .013, .393], [-.49, .063, 0], .006)
  const upperFlap = box(race, lime, [.067, .013, .373], [-.472, .083, 0], .004)
  upperFlap.rotation.z = -.12

  for (const sign of [-1, 1]) {
    const z = sign * .103
    mesh(race, loft([
      [-.22, .072, .094, .010], [-.133, .075, .139, .053],
      [-.026, .075, .150, .058], [.088, .072, .136, .050], [.247, .068, .100, .016],
    ]), shell, 0, 0, z)
    const blade = box(race, lime, [.13, .006, .018], [-.070, .143, z + sign * .026], .002)
    blade.rotation.y = sign * .17
    box(race, carbon, [.024, .025, .053], [-.134, .115, z], .004)
    box(race, carbon, [.111, .037, .010], [-.507, .075, sign * .193], .003)
    box(race, carbon, [.119, .079, .012], [.452, .213, sign * .181], .004)
    box(race, lime, [.075, .011, .013], [.447, .237, sign * .182], .002)
  }

  box(race, carbon, [.114, .012, .365], [.443, .234, 0], .004).rotation.z = .11
  box(race, lime, [.040, .009, .348], [.472, .244, 0], .002)
  box(race, carbon, [.043, .109, .048], [.443, .167, 0], .004)
  box(race, lime, [.104, .004, .028], [-.356, .151, 0], .001).rotation.z = .18
  const cockpit = mesh(race, new THREE.SphereGeometry(.061, 14, 8), carbon, -.040, .179, 0)
  cockpit.scale.set(1.40, .28, .70)
  const halo = mesh(race, new THREE.TorusGeometry(.053, .005, 6, 24, 5.2), rim, -.036, .203, 0)
  halo.rotation.x = Math.PI / 2
  halo.scale.x = 1.33
  rod(race, rim, new THREE.Vector3(-.106, .170, 0), new THREE.Vector3(-.104, .203, 0), .004, 6)

  const tire = new THREE.CylinderGeometry(.085, .085, .063, 28)
  const sidewall = new THREE.TorusGeometry(.071, .005, 6, 24)
  const hub = new THREE.CylinderGeometry(.045, .045, .066, 20)
  const transform = new THREE.Object3D()
  const wheels: THREE.Matrix4[] = []
  const tireEdges: THREE.Matrix4[] = []
  for (const x of [-.329, .311]) {
    for (const z of [-.161, .161]) {
      const side = Math.sign(z)
      transform.rotation.set(Math.PI / 2, 0, 0)
      transform.position.set(x, .086, z)
      transform.updateMatrix()
      wheels.push(transform.matrix.clone())
      transform.rotation.set(0, 0, 0)
      transform.position.z += side * .031
      transform.updateMatrix()
      tireEdges.push(transform.matrix.clone())
      const upright = new THREE.Vector3(x, .09, z - side * .021)
      for (const [offset, y] of [[-.065, .119], [.058, .118], [.04, .070]]) {
        rod(race, carbon, new THREE.Vector3(x + offset, y, side * .045), upright, .0045, 6)
      }
    }
  }
  instances(race, tire, m.rubber, wheels)
  instances(race, sidewall, m.rubber, tireEdges)
  instances(race, hub, rim, wheels, false)
  model.batchStatic(race)
  return race
}
