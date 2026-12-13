import * as THREE from 'three'
import type { ObjectId } from './interactionTypes'

function visible(object: THREE.Object3D) {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false
  }
  return true
}

const touchOffsets: ReadonlyArray<readonly [number, number]> = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7],
]

export function createPicker(scene: THREE.Scene, roots: Record<ObjectId, THREE.Object3D[]>) {
  const ray = new THREE.Raycaster()
  const sample = new THREE.Vector2()
  const objects = new Map<THREE.Object3D, ObjectId>()
  for (const [id, nodes] of Object.entries(roots)) {
    for (const node of nodes) objects.set(node, id as ObjectId)
  }

  function hits(pointer: THREE.Vector2, camera: THREE.Camera) {
    ray.setFromCamera(pointer, camera)
    return ray.intersectObjects(scene.children, true).filter(hit => hit.object instanceof THREE.Mesh && visible(hit.object))
  }

  function pick(pointer: THREE.Vector2, camera: THREE.Camera) {
    for (const hit of hits(pointer, camera)) {
      for (let node: THREE.Object3D | null = hit.object; node; node = node.parent) {
        const id = objects.get(node)
        if (id) return id
      }
      const at = hit.object as THREE.Mesh
      const material = Array.isArray(at.material) ? at.material[hit.face?.materialIndex ?? 0] : at.material
      if (!material?.transparent) return null
    }
    return null
  }

  function pickTouch(pointer: THREE.Vector2, camera: THREE.Camera, radiusX: number, radiusY: number) {
    const direct = pick(pointer, camera)
    if (direct) return direct
    for (const scale of [.55, 1]) {
      for (const [ox, oy] of touchOffsets) {
        sample.set(pointer.x + ox * radiusX * scale, pointer.y + oy * radiusY * scale)
        const hit = pick(sample, camera)
        if (hit) return hit
      }
    }
    return null
  }

  function closest(pointer: THREE.Vector2, camera: THREE.Camera) {
    return hits(pointer, camera).find(hit => {
      const mesh = hit.object as THREE.Mesh
      const material = Array.isArray(mesh.material) ? mesh.material[hit.face?.materialIndex ?? 0] : mesh.material
      return !material?.transparent || mesh.userData.atlasNode
    })
  }

  function closestTouch(pointer: THREE.Vector2, camera: THREE.Camera, radiusX: number, radiusY: number, match: (hit: THREE.Intersection) => boolean) {
    const direct = closest(pointer, camera)
    if (direct && match(direct)) return direct
    for (const scale of [.55, 1]) {
      for (const [ox, oy] of touchOffsets) {
        sample.set(pointer.x + ox * radiusX * scale, pointer.y + oy * radiusY * scale)
        const hit = closest(sample, camera)
        if (hit && match(hit)) return hit
      }
    }
    return direct
  }

  return { pick, pickTouch, closest, closestTouch }
}
