import * as THREE from 'three'
import { createKeyboard } from './keyboard'
import { getWallpaper } from '../identity/wallpaper'
import type { StudioMaterials } from './materials'
import type { Modeling } from './modeling'

export const screenSize = { width: 2.16, height: 1.215 }
export const screenCenter = new THREE.Vector3(1.02, 1.91, .137)
export const desktopHeight = 1.15

export function createWorkstation(scene: THREE.Scene, model: Modeling, m: StudioMaterials) {
  const { box, mesh, rod } = model
  const desk = new THREE.Group()
  desk.name = 'FUSION workstation'
  desk.position.x = screenCenter.x
  scene.add(desk)

  box(desk, m.wood, [4.16, .105, 1.68], [0, desktopHeight - .055, .31], .04)
  box(desk, m.deepWood, [3.95, .042, 1.49], [0, 1.032, .31], .012)
  box(desk, m.graphite, [3.55, .078, .07], [0, .91, -.26], .012)
  for (const x of [-1.75, 1.75]) {
    box(desk, m.titanium, [.10, .97, .085], [x, .527, -.23], .013)
    box(desk, m.titanium, [.10, .97, .085], [x, .527, .87], .013)
    box(desk, m.titanium, [.10, .073, 1.20], [x, .08, .32], .013)
    box(desk, m.graphite, [.141, .026, 1.24], [x, .042, .32], .009)
    box(desk, m.graphite, [.13, .06, 1.29], [x, 1.006, .29], .009)
  }

  box(desk, m.titanium, [.69, .052, .39], [0, 1.177, -.035], .024)
  box(desk, m.graphite, [.55, .014, .29], [0, 1.197, -.043], .009)
  const pillar = box(desk, m.titanium, [.164, .482, .13], [0, 1.431, -.157], .024)
  pillar.rotation.x = -.12
  box(desk, m.graphite, [.116, .28, .024], [0, 1.443, -.216], .01)
  box(desk, m.graphite, [.39, .20, .075], [0, 1.808, -.032], .02)
  box(desk, m.titanium, [2.26, 1.316, .112], [0, screenCenter.y, .070], .035)
  box(desk, m.graphite, [2.17, 1.224, .095], [0, screenCenter.y, -.01], .024)
  const monitor = box(desk, m.black, [2.225, 1.283, .028], [0, screenCenter.y, .118], .014)
  box(desk, m.graphite, [1.07, .014, .013], [0, 1.282, .133], .004)
  const powerLightMaterial = m.diffuser.clone()
  const powerLight = box(desk, powerLightMaterial, [.039, .006, .009], [1.025, 1.28, .135], .002, false)

  const texture = new THREE.CanvasTexture(getWallpaper())
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(screenSize.width, screenSize.height),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }),
  )
  screen.position.copy(screenCenter).sub(desk.position)
  desk.add(screen)

  const hand = new THREE.Group()
  hand.position.set(.10, desktopHeight, .68)
  hand.rotation.y = -.035
  desk.add(hand)
  box(hand, m.mat, [2.18, .018, .63], [0, .009, .016], .009)
  const { keyboard, keyGroups } = createKeyboard(hand, model, m)

  const mouse = new THREE.Group()
  mouse.position.set(.70, .020, -.003)
  mouse.rotation.y = -.13
  hand.add(mouse)
  box(mouse, m.rubber, [.174, .029, .258], [0, .015, 0], .014)
  box(mouse, m.graphite, [.164, .059, .25], [0, .040, -.003], .028)
  box(mouse, m.black, [.008, .009, .098], [0, .071, -.061], .003)
  const wheel = mesh(mouse, new THREE.CylinderGeometry(.014, .014, .025, 12), m.titanium, 0, .072, -.052)
  wheel.rotation.z = Math.PI / 2

  const lamp = new THREE.Group()
  lamp.name = 'anchor:lamp'
  lamp.position.set(-1.81, desktopHeight, -.01)
  desk.add(lamp)
  box(lamp, m.graphite, [.344, .049, .325], [0, .027, 0], .022)
  box(lamp, m.titanium, [.04, .017, .026], [.11, .055, .069], .007, false)
  const joint = new THREE.Vector3(-.04, .60, -.025)
  rod(lamp, m.graphite, new THREE.Vector3(-.025, .05, 0), joint, .025)
  rod(lamp, m.titanium, joint, new THREE.Vector3(.31, .82, .015), .020)
  const pin = mesh(lamp, new THREE.CylinderGeometry(.04, .04, .062, 14), m.accent, joint.x, joint.y, joint.z)
  pin.rotation.x = Math.PI / 2
  box(lamp, m.graphite, [.39, .064, .185], [.415, .804, .065], .027)
  box(lamp, m.diffuser, [.337, .009, .136], [.415, .769, .065], .004, false)

  const speaker = new THREE.Group()
  speaker.name = 'Nearfield speaker'
  speaker.position.set(-1.22, desktopHeight, -.19)
  desk.add(speaker)
  box(speaker, m.graphite, [.232, .31, .202], [0, .161, 0], .024)
  box(speaker, m.mat, [.197, .274, .008], [0, .163, .102], .004)
  for (const [y, radius] of [[.124, .073], [.236, .036]]) {
    const surround = mesh(speaker, new THREE.TorusGeometry(radius, .005, 6, 20), m.titanium, 0, y, .109, false)
    surround.scale.x = .98
    mesh(speaker, new THREE.CircleGeometry(radius - .008, 24), m.rubber, 0, y, .108, false)
  }
  box(speaker, m.accent, [.024, .008, .007], [0, .045, .107], .002, false)

  const cableRoutes: [number, number, number][][] = [
    [[.07, 1.749, -.109], [.15, 1.52, -.31], [.18, 1.158, -.34], [.28, 1.065, -.43], [.62, .97, -.39]],
    [[-1.22, 1.225, -.303], [-1.14, 1.18, -.385], [-.98, 1.156, -.42], [-.76, 1.156, -.40]],
    [[-.12, 1.23, .48], [-.10, 1.17, .39], [-.16, 1.155, .30], [-.25, 1.154, .25]],
  ]
  for (const points of cableRoutes) {
    const route = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)))
    mesh(desk, new THREE.TubeGeometry(route, 18, .009, 6), m.rubber, 0, 0, 0, false)
  }
  model.batchStatic(desk, [screen, monitor, powerLight])
  return { screen, monitor, lamp, keyboard, keyGroups, powerLight: powerLightMaterial }
}
