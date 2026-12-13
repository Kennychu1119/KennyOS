import * as THREE from 'three'
import { createDevelopmentGallery } from './gallery'
import type { StudioMaterials } from './materials'
import wallPhotoUrl from '../assets/studio-wall-photo.jpg'
import { translations } from './modeling'
import type { Modeling } from './modeling'

export function createRoom(scene: THREE.Scene, model: Modeling, m: StudioMaterials) {
  const { box, boxGeometry, instances, mesh } = model
  const room = new THREE.Group()
  room.name = 'Architecture'
  scene.add(room)

  box(room, m.floor, [17, .15, 15], [0, -.076, 3.7])
  const grout = new THREE.MeshStandardMaterial({ color: '#746a5f', roughness: .95 })
  instances(room, boxGeometry(.011, .002, 11), grout,
    translations([-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4].map(x => [x, .001, 3.5])), false)
  instances(room, boxGeometry(14, .002, .011), grout,
    translations([-1.5, .3, 2.1, 3.9, 5.7].map(z => [0, .001, z])), false)

  const rug = box(room, m.fabric, [5.85, .018, 3.57], [.89, .013, .83], .008)
  rug.castShadow = false
  for (const side of [-1, 1]) {
    box(room, m.mat, [5.67, .003, .016], [.89, .024, .83 + side * 1.69], 0, false)
    box(room, m.mat, [.016, .003, 3.39], [.89 + side * 2.83, .024, .83], 0, false)
  }

  const opening = { left: -5.15, right: .92, bottom: .87, top: 3.70, z: -2.48 }
  const { left, right, bottom, top, z } = opening
  const middle = (left + right) / 2
  const width = right - left
  box(room, m.plaster, [11.1, bottom, .23], [-.45, bottom / 2, z]).castShadow = false
  box(room, m.plaster, [11.1, 1.55, .23], [-.45, top + .775, z]).castShadow = false
  box(room, m.plaster, [4.18, top - bottom, .23], [3.01, (bottom + top) / 2, z]).castShadow = false
  box(room, m.plaster, [.86, top - bottom, .23], [-5.58, (bottom + top) / 2, z]).castShadow = false
  box(room, m.plaster, [.24, 5.4, 10], [5.13, 2.7, 2.42]).castShadow = false
  box(room, m.plaster, [.23, 5.4, 10], [-5.99, 2.7, 2.42]).castShadow = false
  box(room, m.plaster, [.039, .14, 10], [-5.855, .075, 2.42], 0, false)
  box(room, m.ceiling, [11.4, .18, 7.7], [-.43, 4.41, .95]).castShadow = false
  box(room, m.plaster, [11.1, .14, .045], [-.45, .075, z + .126], 0, false)

  const tanTrim = new THREE.MeshStandardMaterial({ color: '#786955', roughness: .52, metalness: .46 })
  for (const y of [bottom, top]) box(room, tanTrim, [width + .045, .055, .15], [middle, y, z], .007)
  const mullions = [left, left + width / 3, left + width * 2 / 3, right]
  instances(room, boxGeometry(.052, top - bottom, .105, .005), tanTrim,
    translations(mullions.map(x => [x, (bottom + top) / 2, z])))
  box(room, m.oak, [width + .24, .081, .42], [middle, bottom - .025, z + .12], .013)
  const glass = new THREE.MeshBasicMaterial({ color: '#ccdee0', transparent: true, opacity: .07, depthWrite: false })
  const glazing = mesh(room, new THREE.PlaneGeometry(width - .045, top - bottom - .04), glass, middle, (top + bottom) / 2, z - .07, false)
  glazing.name = 'anchor:window'
  glazing.renderOrder = 2

  box(room, m.deepWood, [1.60, 2.94, .032], [4.18, 1.99, z + .128], .01)
  const slats = Array.from({ length: 23 }, (_, i) => [3.40 + i * .069, 1.99, z + .17] as [number, number, number])
  instances(room, boxGeometry(.045, 2.88, .049, .005), m.oak, translations(slats))
  box(room, m.deepWood, [1.65, .074, .55], [3.46, 1.43, z + .37], .013)
  box(room, m.oak, [1.68, .018, .56], [3.46, 1.477, z + .37], .008)
  box(room, m.graphite, [.13, .16, .28], [4.06, 1.35, z + .25], .008)
  box(room, m.graphite, [.13, .16, .28], [2.86, 1.35, z + .25], .008)

  const { gallery, load: loadGallery } = createDevelopmentGallery(room, model, m)
  const artworkFrame = new THREE.Group()
  artworkFrame.name = 'anchor:artwork'
  room.add(artworkFrame)
  const artWidth = .72
  const artHeight = .96
  box(artworkFrame, m.graphite, [artWidth + .20, artHeight + .17, .062], [2.63, 2.89, z + .16], .009)
  box(artworkFrame, m.chalk, [artWidth + .157, artHeight + .125, .017], [2.63, 2.89, z + .19], .007)
  const print = new THREE.MeshStandardMaterial({ roughness: .95, color: '#e9e2d4' })
  const artwork = mesh(artworkFrame, new THREE.PlaneGeometry(artWidth, artHeight), print, 2.63, 2.89, z + .201, false)
  artwork.name = 'studio-wall-photo'

  async function loadArtwork(onChange: () => void, signal: AbortSignal) {
    try {
      const image = await new THREE.ImageLoader().loadAsync(wallPhotoUrl)
      if (signal.aborted) return
      const texture = new THREE.Texture(image)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 4
      texture.needsUpdate = true
      print.map = texture
      print.needsUpdate = true
      onChange()
    } catch {
      // Leave the matte visible if the photo cannot be decoded.
    }
  }

  box(room, m.graphite, [2.21, .055, .22], [3.34, 3.78, z + .26], .011)
  box(room, m.panelLight, [2.05, .013, .095], [3.34, 3.745, z + .27], .003, false)

  const stool = new THREE.Group()
  stool.position.set(-1.47, .028, 1.47)
  stool.rotation.y = -.24
  room.add(stool)
  box(stool, m.deepWood, [.63, .06, .61], [0, .415, 0], .018)
  box(stool, m.fabric, [.72, .16, .66], [0, .51, 0], .075)
  for (const x of [-.24, .24]) {
    box(stool, m.graphite, [.053, .381, .049], [x, .20, -.22], .009)
    box(stool, m.graphite, [.053, .381, .049], [x, .20, .22], .009)
    box(stool, m.graphite, [.047, .043, .46], [x, .045, 0], .008)
  }
  model.batchStatic(room, [glazing])
  return { glazing, artworkFrame, gallery, loadArtwork, loadGallery }
}
