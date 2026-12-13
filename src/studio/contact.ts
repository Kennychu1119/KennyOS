import * as THREE from 'three'
import { canvasTexture } from './modeling'
import type { Modeling } from './modeling'
import { desktopHeight, screenCenter } from './workstation'

type Contact = [x: number, z: number, width: number, depth: number, opacity: number]

export function createContactShadows(scene: THREE.Scene, model: Modeling) {
  function plane(width: number, depth: number, x: number, y: number, z: number, contacts: Contact[]) {
    const map = canvasTexture(512, 256, ctx => {
      for (const [atX, atZ, rx, rz, opacity] of contacts) {
        ctx.save()
        ctx.translate(((atX - x) / width + .5) * 512, ((atZ - z) / depth + .5) * 256)
        ctx.scale(rx / width * 512, rz / depth * 256)
        const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
        shade.addColorStop(0, `rgba(28,22,18,${opacity})`)
        shade.addColorStop(.58, `rgba(28,22,18,${opacity * .57})`)
        shade.addColorStop(1, 'rgba(28,22,18,0)')
        ctx.fillStyle = shade
        ctx.fillRect(-1, -1, 2, 2)
        ctx.restore()
      }
    })
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
    const layer = model.mesh(scene, new THREE.PlaneGeometry(width, depth), material, x, y, z, false)
    layer.rotation.x = -Math.PI / 2
  }

  plane(5.4, 2.55, .90, .025, .64, [
    [-.73, .32, .21, .80, .38], [2.77, .32, .21, .80, .38],
    [-1.47, 1.38, .52, .52, .30], [1.04, .52, 2.34, .88, .13],
  ])
  plane(4.02, 1.55, screenCenter.x, desktopHeight + .001, .31, [
    [1.02, -.035, .43, .23, .50], [2.64, .55, .36, .21, .52], [-.79, -.01, .25, .19, .43],
    [-.20, -.19, .19, .16, .40], [1.12, .70, 1.14, .35, .21],
  ])
}
