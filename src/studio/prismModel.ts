import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { prismLower, prismUpper } from '../identity/prism.ts'
import type { PrismPoint } from '../identity/prism.ts'

export const prismPartNames = [
  'prism-plinth', 'prism-titanium-spine', 'prism-upper-assembly', 'prism-lower-assembly',
] as const

const unit = .023
const shoulder: PrismPoint[] = [[4, 11], [10, 14], [10, 20], [4, 23]]
const upperRail: PrismPoint[] = [[4, 11], [12, 4], [26, 5], [26, 6.4], [12.5, 5.5], [5.1, 12.1]]
const lowerRail: PrismPoint[] = [[4, 23], [12, 29], [26, 27], [26, 25.6], [12.6, 27.5], [5.3, 21.9]]

function cutPart(points: readonly PrismPoint[], material: THREE.Material, depth: number, bevel: number) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2((x - 15) * unit, (29 - y) * unit)))
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1,
  })
  return new THREE.Mesh(geometry, material)
}

export function createPrismModel() {
  const root = new THREE.Group()
  root.name = 'C-PRISM'
  const titanium = new THREE.MeshPhysicalMaterial({
    name: 'Satin titanium', color: '#b9bbb9', metalness: .87, roughness: .30,
    anisotropy: .55, anisotropyRotation: Math.PI / 2, clearcoat: .20,
  })
  const polished = new THREE.MeshStandardMaterial({
    name: 'CNC edge highlights', color: '#cad1cc', metalness: .88, roughness: .16,
  })
  const plinth = new THREE.MeshStandardMaterial({
    name: 'Graphite plinth', color: '#363636', metalness: .42, roughness: .43,
  })
  const glass = new THREE.MeshPhysicalMaterial({
    name: 'Clear optical plate', color: '#daeae5', metalness: .05, roughness: .085,
    clearcoat: 1, clearcoatRoughness: .055, transparent: true, opacity: .27, depthWrite: false,
  })

  const base = new THREE.Group()
  base.name = prismPartNames[0]
  const bottom = new THREE.Mesh(new RoundedBoxGeometry(.56, .044, .279, 1, .014), plinth)
  bottom.position.y = .022
  const deck = new THREE.Mesh(new RoundedBoxGeometry(.485, .012, .207, 1, .004), titanium)
  deck.position.y = .048
  const foot = new THREE.Mesh(new RoundedBoxGeometry(.067, .064, .092, 1, .006), titanium)
  foot.position.set(-.092, .084, -.015)
  base.add(bottom, deck, foot)
  root.add(base)

  const spine = cutPart(shoulder, titanium, .079, .0035)
  spine.name = prismPartNames[1]
  spine.position.set(0, .079, -.043)
  root.add(spine)

  for (const [index, [plate, rail]] of [[prismUpper, upperRail], [prismLower, lowerRail]].entries()) {
    const assembly = new THREE.Group()
    assembly.name = prismPartNames[index + 2]
    // Put the assembly pivots on the spine joints for future separate motion.
    const jointHeight = index === 0 ? .449 : .254
    assembly.position.set(-.138, jointHeight, 0)
    const glassPlate = cutPart(plate, glass, .056, .006)
    glassPlate.name = index === 0 ? 'upper-optical-glass' : 'lower-optical-glass'
    glassPlate.position.set(.138, .079 - jointHeight, -.029)
    const frame = cutPart(rail, polished, .072, .0025)
    frame.position.set(.138, .079 - jointHeight, -.038)
    frame.name = index === 0 ? 'upper-titanium-edge' : 'lower-titanium-edge'
    assembly.add(glassPlate, frame)
    root.add(assembly)
  }

  root.traverse(child => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = !child.material.transparent
      child.receiveShadow = true
    }
  })
  return root
}
