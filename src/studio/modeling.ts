import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function createModeling() {
  const boxes = new Map<string, THREE.BufferGeometry>()
  function boxGeometry(w: number, h: number, d: number, radius = 0) {
    const key = [w, h, d, radius].join('/')
    let geometry = boxes.get(key)
    if (!geometry) {
      geometry = radius ? new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < .085 ? 1 : 2, radius) : new THREE.BoxGeometry(w, h, d)
      boxes.set(key, geometry)
    }
    return geometry
  }

  function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, shadows = true) {
    const object = new THREE.Mesh(geometry, material)
    object.position.set(x, y, z)
    object.castShadow = shadows
    object.receiveShadow = shadows
    parent.add(object)
    return object
  }

  function box(parent: THREE.Object3D, material: THREE.Material, size: [number, number, number], at: [number, number, number], radius = 0, shadows = true) {
    return mesh(parent, boxGeometry(...size, radius), material, ...at, shadows)
  }

  function instances(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[], shadows = true) {
    const object = new THREE.InstancedMesh(geometry, material, matrices.length)
    matrices.forEach((matrix, index) => object.setMatrixAt(index, matrix))
    object.castShadow = shadows
    object.receiveShadow = shadows
    parent.add(object)
    return object
  }

  function rod(parent: THREE.Object3D, material: THREE.Material, start: THREE.Vector3, end: THREE.Vector3, radius: number, segments = 10) {
    const middle = start.clone().lerp(end, .5)
    const object = mesh(parent, new THREE.CylinderGeometry(radius, radius, start.distanceTo(end), segments), material, middle.x, middle.y, middle.z)
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize())
    return object
  }

  function batchStatic(parent: THREE.Object3D, keep: readonly THREE.Object3D[] = []) {
    const batches = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>()
    for (const child of parent.children) {
      if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh || Array.isArray(child.material) || keep.includes(child)) continue
      const key = [child.material.id, child.castShadow, child.receiveShadow].join('/')
      const batch = batches.get(key) ?? []
      batch.push(child)
      batches.set(key, batch)
    }
    for (const parts of batches.values()) {
      if (parts.length < 2) continue
      const transformed = parts.map(part => {
        part.updateMatrix()
        const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
        return geometry.applyMatrix4(part.matrix)
      })
      const merged = mergeGeometries(transformed)
      transformed.forEach(geometry => geometry.dispose())
      if (!merged) continue
      const first = parts[0]
      const object = mesh(parent, merged, first.material, 0, 0, 0, first.castShadow)
      object.receiveShadow = first.receiveShadow
      parent.remove(...parts)
    }
  }

  return { box, boxGeometry, mesh, instances, rod, batchStatic }
}

export type Modeling = ReturnType<typeof createModeling>

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function translations(points: [number, number, number][]) {
  return points.map(point => new THREE.Matrix4().makeTranslation(...point))
}
