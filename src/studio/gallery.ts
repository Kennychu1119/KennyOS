import * as THREE from 'three'
import atlasPhoto from '../assets/studio-atlas-development.jpg'
import pitwallPhoto from '../assets/studio-pitwall-development.jpg'
import { developmentCaptions } from './interactionTypes'
import type { StudioMaterials } from './materials'
import { canvasTexture } from './modeling'
import type { Modeling } from './modeling'

export function createDevelopmentGallery(parent: THREE.Object3D, model: Modeling, materials: StudioMaterials) {
  const gallery = new THREE.Group()
  gallery.name = 'anchor:development-gallery'
  gallery.position.set(-5.86, 2.62, -1.31)
  gallery.rotation.y = Math.PI / 2
  parent.add(gallery)

  const paper = new THREE.MeshBasicMaterial({ color: '#b6ac9b' })
  const mounts = ([pitwallPhoto, atlasPhoto] as const).map((url, index) => {
    const x = index === 0 ? -.53 : .53
    const width = .84
    const height = width * 3 / 4
    model.box(gallery, materials.graphite, [.97, .82, .052], [x, 0, .035], .009, false)
    model.box(gallery, materials.chalk, [.931, .780, .012], [x, 0, .063], .004, false)

    const print = paper.clone()
    const photo = model.mesh(gallery, new THREE.PlaneGeometry(width, height), print, x, .034, .070, false)
    photo.name = index === 0 ? 'studio-pitwall-development' : 'studio-atlas-development'
    const label = canvasTexture(768, 64, ctx => {
      ctx.fillStyle = '#e9e2d4'
      ctx.fillRect(0, 0, 768, 64)
      ctx.font = '500 26px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#302a22'
      ctx.fillText(developmentCaptions[index], 384, 34)
    })
    const caption = new THREE.MeshBasicMaterial({ map: label, toneMapped: false })
    model.mesh(gallery, new THREE.PlaneGeometry(width, width / 12), caption, x, -.327, .071, false)
    return { url, print }
  })
  paper.dispose()

  async function load(onChange: () => void, signal: AbortSignal) {
    await Promise.all(mounts.map(async ({ url, print }) => {
      try {
        const image = await new THREE.ImageLoader().loadAsync(url)
        if (signal.aborted) return
        const texture = new THREE.Texture(image)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4
        texture.needsUpdate = true
        print.map = texture
        print.color.setHex(0xffffff)
        print.needsUpdate = true
        onChange()
      } catch {
        // The frame and caption remain available if a photo cannot load.
      }
    }))
  }

  return { gallery, load }
}
