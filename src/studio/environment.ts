import * as THREE from 'three'
import type { StudioLighting } from './lighting'

export function createEnvironment(mode: StudioLighting) {
  const width = 256
  const height = 128
  const values = new Uint16Array(width * height * 4)
  const night = mode === 'night'

  function panel(u: number, v: number, x: number, y: number, w: number, h: number) {
    const horizontal = Math.abs(u - x)
    const dx = Math.min(horizontal, 1 - horizontal) / w
    return Math.exp(-(dx ** 4 + ((v - y) / h) ** 4))
  }

  for (let y = 0; y < height; y++) {
    const v = (y + .5) / height
    const sky = .36 + .64 * (1 - v)
    for (let x = 0; x < width; x++) {
      const u = (x + .5) / width
      const window = panel(u, v, .73, .42, .122, .109) * (night ? .72 : 3.8)
      const softbox = panel(u, v, .25, .34, .091, .101) * (night ? .42 : 1.55)
      const warm = panel(u, v, .51, .55, .041, .092) * (night ? 1.65 : .38)
      const diffuse = (night ? .115 : .36) * sky
      const offset = (y * width + x) * 4
      values[offset] = THREE.DataUtils.toHalfFloat(diffuse + .89 * window + softbox + warm)
      values[offset + 1] = THREE.DataUtils.toHalfFloat(diffuse + .94 * window + .97 * softbox + .77 * warm)
      values[offset + 2] = THREE.DataUtils.toHalfFloat(diffuse + window + .89 * softbox + .58 * warm)
      values[offset + 3] = THREE.DataUtils.toHalfFloat(1)
    }
  }
  const texture = new THREE.DataTexture(values, width, height, THREE.RGBAFormat, THREE.HalfFloatType)
  texture.name = `FUSION ${mode} light rig`
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.LinearSRGBColorSpace
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.flipY = true
  texture.needsUpdate = true
  return texture
}
