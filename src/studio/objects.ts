import * as THREE from 'three'
import type { StudioMaterials } from './materials'
import { canvasTexture } from './modeling'
import type { Modeling } from './modeling'
import { createPrismModel } from './prismModel'
import { createRaceModel } from './raceModel'
import { desktopHeight, screenCenter } from './workstation'

export const studioAnchors = {
  pitwall: 'anchor:pitwall',
  prism: 'anchor:c-prism',
  atlas: 'anchor:atlas-research',
} as const

export function createStudioObjects(scene: THREE.Scene, model: Modeling, m: StudioMaterials) {
  const { box, mesh, instances } = model
  const prism = new THREE.Group()
  prism.name = studioAnchors.prism
  prism.position.set(screenCenter.x + 1.62, desktopHeight, .55)
  prism.rotation.y = .25
  scene.add(prism)
  const prismFallback = createPrismModel()
  prism.add(prismFallback)

  const atlas = new THREE.Group()
  atlas.name = studioAnchors.atlas
  atlas.position.set(-2.18, 0, -1.69)
  scene.add(atlas)
  box(atlas, m.deepWood, [.55, .065, .47], [0, .04, 0], .018)
  box(atlas, m.plaster, [.40, .82, .325], [0, .476, 0], .016)
  box(atlas, m.oak, [.53, .057, .44], [0, .91, 0], .012)
  box(atlas, m.graphite, [.32, .039, .29], [0, .961, 0], .012)
  mesh(atlas, new THREE.CylinderGeometry(.036, .054, .15, 12), m.titanium, 0, 1.046, 0)
  const core = mesh(atlas, new THREE.IcosahedronGeometry(.141, 0), m.optical, 0, 1.235, 0)
  core.rotation.set(.18, .28, .47)
  core.position.y = -.001
  const optics = new THREE.Group()
  optics.position.y = 1.236
  atlas.add(optics)
  optics.add(core)
  const orbitGeometry = new THREE.TorusGeometry(.235, .010, 6, 44)
  const angles = [[.21, -.28, .34], [1.12, .49, -.61], [-.73, -.65, .19]]
  const atlasTransform = new THREE.Object3D()
  instances(optics, orbitGeometry, m.titanium, angles.map(([x, y, z]) => {
    atlasTransform.rotation.set(x, y, z)
    atlasTransform.updateMatrix()
    return atlasTransform.matrix.clone()
  }), false)
  const nodes = new THREE.IcosahedronGeometry(.024, 0)
  for (const [x, y, z] of [[-.23, 1.248, .04], [.031, 1.435, -.11], [.164, 1.105, .105]]) {
    mesh(optics, nodes, m.accent, x, y - 1.236, z, false)
  }

  const car = new THREE.Group()
  car.name = studioAnchors.pitwall
  car.position.set(3.41, 1.53, -2.045)
  car.rotation.y = -.16
  scene.add(car)
  const carModel = createRaceModel(car, model, m)

  const markerTexture = canvasTexture(384, 156, ctx => {
    ctx.fillStyle = '#18211c'
    ctx.strokeStyle = '#c9dd9b'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(7, 7, 370, 84, 25)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#f4f1e7'
    ctx.font = '600 38px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('My New Product', 192, 49)
    ctx.strokeStyle = '#172019'
    ctx.lineWidth = 15
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(192, 102)
    ctx.lineTo(192, 141)
    ctx.moveTo(175, 124)
    ctx.lineTo(192, 141)
    ctx.lineTo(209, 124)
    ctx.stroke()
    ctx.strokeStyle = '#d9ebad'
    ctx.lineWidth = 8
    ctx.stroke()
  })
  const carMarker = new THREE.Mesh(new THREE.PlaneGeometry(1.30, .528), new THREE.MeshBasicMaterial({
    map: markerTexture, alphaTest: .35, transparent: true, depthWrite: false, toneMapped: false,
  }))
  carMarker.name = 'My New Product'
  carMarker.position.set(0, .53, .17)
  carMarker.visible = false
  car.add(carMarker)

  return { prism, prismFallback, atlas, optics, car, carModel, carMarker }
}
