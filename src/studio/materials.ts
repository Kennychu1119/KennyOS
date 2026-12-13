import * as THREE from 'three'
import { canvasTexture, seededRandom } from './modeling'

const standard = (color: string, roughness = .7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness })

function surfaceMap(kind: 'plaster' | 'wood' | 'metal' | 'textile') {
  const random = seededRandom(339)
  return canvasTexture(512, 256, ctx => {
    const image = ctx.createImageData(512, 256)
    const rows = Array.from({ length: 256 }, () => random() - .5)
    const tones = { plaster: [222, 214, 202], wood: [114, 95, 82], metal: [214, 219, 221], textile: [167, 155, 141] }
    const [r, g, b] = tones[kind]
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const noise = random() - .5
        const row = rows[y]
        const variation = {
          plaster: noise * 11 + 4 * Math.sin(x * .015) * Math.cos(y * .022),
          wood: noise * 5 + row * 9 + 6 * Math.sin(y * .74 + 1.6 * Math.sin(x * .011 + y * .032))
            + 8 * Math.sin(y * .18 + .7 * Math.sin(x * .023)),
          metal: noise * 3 + row * 14 + 3 * Math.sin(y * .82),
          textile: noise * 15 + (x % 3 === 0 ? -5 : 2) + (y % 3 === 0 ? -5 : 2),
        }[kind]
        const i = (y * image.width + x) * 4
        image.data[i] = r + variation
        image.data[i + 1] = g + variation
        image.data[i + 2] = b + variation
        image.data[i + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  })
}

export function createMaterials() {
  const plasterMap = surfaceMap('plaster')
  const woodMap = surfaceMap('wood')
  const metalMap = surfaceMap('metal')
  const textileMap = surfaceMap('textile')

  const plaster = standard('#f7f2e9', .92)
  plaster.map = plasterMap
  const ceiling = standard('#ece7dc', .98)
  ceiling.emissive.set('#e2d6c3')
  const floor = standard('#9b948b', .87)
  floor.map = plasterMap
  const wood = standard('#f5f5f3', .66)
  wood.map = woodMap
  wood.normalScale.set(.31, .31)
  wood.aoMapIntensity = .6
  const oak = standard('#e8e4db', .74)
  oak.map = woodMap
  const titanium = standard('#bfc4c5', .34, .76)
  titanium.map = metalMap
  const graphite = standard('#323536', .44, .45)
  graphite.map = metalMap
  const fabric = standard('#a89985', .96)
  fabric.map = textileMap
  const mat = standard('#444342', .97)
  mat.map = textileMap
  const optical = new THREE.MeshPhysicalMaterial({
    color: '#79a59e', roughness: .20, metalness: .24, clearcoat: .88,
    clearcoatRoughness: .21, emissive: '#102b2c', emissiveIntensity: .24,
  })
  return {
    plaster, ceiling, floor, wood, oak, titanium, graphite, fabric, mat, optical,
    deepWood: standard('#574b42', .65),
    chalk: standard('#d8d4c8', .72),
    black: standard('#151819', .61),
    rubber: standard('#232426', .95),
    accent: standard('#b98150', .43, .42),
    diffuser: new THREE.MeshStandardMaterial({ color: '#efcfad', emissive: '#ffbe7b', emissiveIntensity: .4 }),
    panelLight: new THREE.MeshStandardMaterial({ color: '#fff1d7', emissive: '#fed2a4', emissiveIntensity: .25 }),
  }
}

export type StudioMaterials = ReturnType<typeof createMaterials>
