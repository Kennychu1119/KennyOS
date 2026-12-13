import * as THREE from 'three'
import type { StudioMaterials } from './materials'
import type { Modeling } from './modeling'

export function createGitHubBeacon(scene: THREE.Scene, model: Modeling, materials: StudioMaterials) {
  const beacon = new THREE.Group()
  beacon.name = 'anchor:github'
  beacon.position.set(-4.65, 0, -1.64)
  beacon.rotation.y = .4
  scene.add(beacon)

  const shell = new THREE.MeshStandardMaterial({ color: '#424951', metalness: .72, roughness: .36 })
  const cool = new THREE.MeshStandardMaterial({
    color: '#b8d6de', metalness: .35, roughness: .3, emissive: '#9edcf4', emissiveIntensity: .24,
  })
  model.box(beacon, materials.graphite, [.73, .07, .61], [0, .035, 0], .022)
  model.box(beacon, materials.graphite, [.48, .62, .38], [0, .37, 0], .035)
  model.box(beacon, shell, [.56, .075, .46], [0, .70, 0], .019)
  model.box(beacon, cool, [.13, .014, .007], [0, .67, .232], .003, false)

  const rim = new THREE.TorusGeometry(.335, .035, 6, 8)
  for (const depth of [-.105, .105]) {
    const frame = model.mesh(beacon, rim, shell, 0, 1.075, depth)
    frame.rotation.z = Math.PI / 8
  }
  const point = (x: number, y: number, z = .13) => new THREE.Vector3(x, y, z)
  for (const x of [-.22, .22]) {
    model.rod(beacon, shell, point(x, 1.295, -.105), point(x, 1.295, .105), .023, 8)
    model.rod(beacon, shell, point(x, .853, -.105), point(x, .853, .105), .023, 8)
  }
  // Offset the fork and its endpoints in depth so the branch reads as a physical assembly.
  const root = point(-.12, .915, .035)
  const main = point(-.12, 1.235, .035)
  const junction = point(-.12, 1.03, .035)
  const fork = point(.13, 1.085, .15)
  const tip = point(.13, 1.23, .15)
  for (const [from, to] of [[root, main], [junction, fork], [fork, tip]]) {
    model.rod(beacon, materials.titanium, from, to, .019, 8)
  }
  const node = new THREE.IcosahedronGeometry(.046, 1)
  for (const { x, y, z } of [root, main, tip]) model.mesh(beacon, node, cool, x, y, z, false)

  return {
    beacon,
    setBeaconFocus: (active: boolean) => { cool.emissiveIntensity = active ? .76 : .24 },
  }
}
