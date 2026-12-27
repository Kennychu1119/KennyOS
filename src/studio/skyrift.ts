import * as THREE from 'three'
import { canvasTexture } from './modeling'
import type { Modeling } from './modeling'
import type { StudioMaterials } from './materials'

// Scale study of SKYRIFT's droneModel(). Keep the in-game dimensions in local
// space, with stationary blades instead of the game's translucent motion discs.
export function createSkyriftExhibit(scene: THREE.Scene, model: Modeling, m: StudioMaterials) {
  const { mesh, box, rod, batchStatic } = model
  const exhibit = new THREE.Group()
  exhibit.name = 'anchor:skyrift'
  exhibit.position.set(1.49, 2.78, -1.99)
  scene.add(exhibit)
  box(exhibit, m.graphite, [1.06, .095, .75], [0, 0, 0], .014)
  box(exhibit, m.titanium, [1.04, .012, .73], [0, .048, 0], .005)
  box(exhibit, m.black, [.99, .014, .68], [0, .061, 0], .005)
  const label = canvasTexture(1024, 80, ctx => {
    ctx.fillStyle = '#1b1e20'
    ctx.fillRect(0, 0, 1024, 80)
    ctx.fillStyle = '#e2b66c'
    ctx.translate(24, 20)
    ctx.fill(new Path2D('M0 2H13L31 38H18ZM19 2H32L44 26L37.5 39ZM38 2H51L57 14L50.5 27Z'))
    ctx.fillStyle = '#f8f4ea'
    ctx.font = 'italic 900 47px system-ui'
    ctx.fillText('SKYRIFT', 81, 37)
    ctx.font = '600 25px monospace'
    ctx.textAlign = 'right'
    ctx.fillText('DRONE    /    07', 973, 30)
  })
  mesh(exhibit, new THREE.PlaneGeometry(1, .078), new THREE.MeshBasicMaterial({
    map: label, toneMapped: false,
  }), 0, 0, .376, false)

  const drone = new THREE.Group()
  drone.name = 'SKYRIFT / Cloudport 07'
  drone.scale.setScalar(.263)
  drone.position.set(0, .222, 0)
  drone.rotation.y = .12
  exhibit.add(drone)
  const olive = new THREE.MeshStandardMaterial({ color: 0x55574a, metalness: .35, roughness: .46 })
  const lens = new THREE.MeshBasicMaterial({ color: 0xff3217, toneMapped: false })
  const core = new THREE.MeshBasicMaterial({ color: 0xfff2c4, toneMapped: false })
  const cylinder = (material: THREE.Material, x: number, y: number, z: number,
    top: number, bottom: number, height: number, forward = false) => {
    const part = mesh(drone, new THREE.CylinderGeometry(top, bottom, height, 20), material, x, y, z, false)
    if (forward) part.rotation.x = Math.PI / 2
  }
  const shell = (material: THREE.Material, size: [number, number, number], at: [number, number, number], radius = 0) =>
    box(drone, material, size, at, radius, false)
  shell(olive, [1.12, .58, .88], [0, .125, 0], .094)
  shell(m.graphite, [.9, .18, .68], [0, .39, -.04], .071)
  shell(m.black, [.83, .27, .68], [0, -.196, -.02], .065)
  shell(m.rubber, [.84, .42, .18], [0, .043, .39], .045)
  cylinder(m.graphite, 0, .035, .506, .232, .232, .155, true)
  cylinder(m.black, 0, .035, .591, .177, .177, .09, true)
  cylinder(lens, 0, .035, .642, .111, .111, .027, true)
  cylinder(core, 0, .035, .663, .043, .043, .027, true)
  const V = THREE.Vector3
  for (const side of [-1, 1]) {
    shell(olive, [.13, .30, .157], [side * .43, .129, .421], .022)
    cylinder(m.graphite, side * .288, -.307, .19, .082, .082, .73, true)
    cylinder(m.black, side * .288, -.307, .53, .092, .092, .09, true)
    for (let i = 0; i < 4; i++) shell(m.titanium, [.105, .019, .032], [side * .317, .188 - i * .047, .485])
    rod(drone, m.black, new V(side * .438, .32, -.33), new V(side * .54, .72, -.5), .021)
    rod(drone, m.graphite, new V(side * .434, -.18, 0), new V(side * .61, -.561, 0), .032)
    shell(m.black, [.053, .045, .66], [side * .61, -.561, 0], .012)
    for (const end of [-1, 1]) {
      const x = 1.137 * side, z = .647 * end
      rod(drone, m.graphite, new V(.415 * side, .16, end * .16), new V(x, .23, z), .076)
      rod(drone, m.rubber, new V(.485 * side, -.065, end * .18), new V(x, .19, z), .041)
      cylinder(m.black, x, .208, z, .165, .104, .253)
      cylinder(olive, x, .348, z, .129, .129, .054)
      cylinder(m.graphite, x, .403, z, .055, .102, .083)
      shell(lens, [.083, .04, .039], [x, .19, z + .133])
      shell(m.black, [1.1, .016, .067], [x, .394, z], .007).rotation.y = side * end * .54
    }
  }
  // The studio shadow map stays static while turning the miniature.
  drone.children.forEach(part => { part.castShadow = part.receiveShadow = false })
  batchStatic(drone)
  return { exhibit, drone }
}
