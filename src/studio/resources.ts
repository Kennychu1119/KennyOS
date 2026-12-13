import * as THREE from 'three'

export function disposeRenderResources(root: THREE.Object3D, extraTextures: Iterable<THREE.Texture> = []) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set(extraTextures)
  root.traverse(object => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry)
      const used = Array.isArray(object.material) ? object.material : [object.material]
      used.forEach(material => materials.add(material))
    }
    if (object instanceof THREE.InstancedMesh) object.dispose()
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) textures.add(value)
    }
    material.dispose()
  }
  for (const texture of textures) texture.dispose()
}
