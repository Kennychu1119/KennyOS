import * as THREE from 'three'
import { seededRandom } from './modeling'

export function createAmbient(scene: THREE.Scene) {
  const random = seededRandom(381)
  const positions = Array.from({ length: 20 }).flatMap(() => [
    -3.65 + random() * 3.5, 1.16 + random() * 1.42, -1.95 + random() * 1.60,
  ])
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const material = new THREE.PointsMaterial({
    color: '#fff3cf', transparent: true, opacity: .20, size: .014, depthWrite: false, toneMapped: false,
  })
  const particles = new THREE.Points(geometry, material)
  particles.visible = false
  scene.add(particles)

  function update(visible: boolean, time: number) {
    particles.visible = visible
    if (visible) particles.position.set(Math.sin(time * .19) * .08, Math.sin(time * .26) * .09, 0)
  }

  function dispose() {
    geometry.dispose()
    material.dispose()
  }
  return { update, dispose }
}
