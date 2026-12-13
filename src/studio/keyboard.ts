import * as THREE from 'three'
import { keyboardDepth, keyboardLayout, keyboardWidth } from './keyboardLayout'
import type { StudioMaterials } from './materials'
import { canvasTexture } from './modeling'
import type { Modeling } from './modeling'

const columns = 10
const cell = 128
const pitchX = .071
const pitchZ = .054
const caseX = -.22

export function createKeyboard(parent: THREE.Object3D, model: Modeling, materials: StudioMaterials) {
  const keyboard = new THREE.Group()
  keyboard.name = 'anchor:keyboard'
  parent.add(keyboard)
  const layout = keyboardLayout()
  const spanX = keyboardWidth * pitchX
  const spanZ = keyboardDepth * pitchZ
  model.box(keyboard, materials.graphite, [spanX + .048, .040, spanZ + .045], [caseX, .038, -.006], .017)
  model.box(keyboard, materials.titanium, [spanX + .027, .010, spanZ + .026], [caseX, .061, -.006], .007)
  model.box(keyboard, materials.black, [spanX + .009, .005, spanZ + .009], [caseX, .068, -.006], .004)

  const rows = Math.ceil(layout.length / columns)
  const atlas = canvasTexture(columns * cell, rows * cell, ctx => {
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    for (const [index, key] of layout.entries()) {
      const x = (index % columns + .5) * cell
      const y = (Math.floor(index / columns) + .5) * cell
      const wide = key.label.length > 5
      const double = !!key.second
      ctx.fillStyle = '#f5eee1'
      ctx.font = `550 ${wide ? (key.width <= 1 ? 16 : 22) : key.label.length > 2 ? 26 : double ? 36 : 45}px "Segoe UI", Arial, sans-serif`
      ctx.fillText(key.label, x, y + (double ? -25 : 0), wide ? 95 : 110)
      if (key.second) {
        ctx.fillStyle = '#c3c6c0'
        ctx.font = '500 25px "Segoe UI", Arial, sans-serif'
        ctx.fillText(key.second, x, y + 23, 97)
      }
      if (key.code === 'KeyF' || key.code === 'KeyJ' || key.code === 'Numpad5') {
        ctx.fillStyle = '#899088'
        ctx.fillRect(x - 15, y + 39, 30, 4)
      }
    }
  })

  const capHeight = .018
  const transforms: THREE.Matrix4[] = []
  const labelTransforms: THREE.Matrix4[] = []
  const cells: number[] = []
  const flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2)
  const transform = new THREE.Object3D()
  for (const [index, key] of layout.entries()) {
    const width = key.width * pitchX - .008
    const depth = key.depth * pitchZ - .007
    const x = caseX - spanX / 2 + key.x * pitchX
    const z = -.006 - spanZ / 2 + key.z * pitchZ
    transform.position.set(x, .079, z)
    transform.scale.set(width, 1, depth)
    transform.updateMatrix()
    transforms.push(transform.matrix.clone())

    // Keep long key legends centered without stretching the glyphs to cap width.
    labelTransforms.push(new THREE.Matrix4().makeScale(Math.min(width * .93, .068), 1, depth * .92)
      .multiply(flat).setPosition(x, .079 + capHeight / 2 + .001, z))
    cells.push(index % columns / columns, (rows - 1 - Math.floor(index / columns)) / rows)
  }

  const cap = model.boxGeometry(.062, capHeight, .047, .004).clone()
  cap.scale(1 / .062, 1, 1 / .047)
  const keycaps = model.instances(keyboard, cap, materials.graphite, transforms, false)
  keycaps.name = 'Keyboard keycaps'
  const labelGeometry = new THREE.PlaneGeometry(1, 1)
  labelGeometry.setAttribute('legendCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 2))
  const labelMaterial = new THREE.MeshBasicMaterial({ map: atlas, alphaTest: .28, toneMapped: false })
  labelMaterial.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 legendCell;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
        vMapUv = vMapUv / vec2(${columns.toFixed(1)}, ${rows.toFixed(1)}) + legendCell;`,
    )
  }
  labelMaterial.customProgramCacheKey = () => 'kenny-keyboard-legends-' + rows
  const labelMesh = model.instances(keyboard, labelGeometry, labelMaterial, labelTransforms, false)
  labelMesh.name = 'Keyboard legends'
  // The cap mesh handles picking. The label mesh follows the same animation.
  labelMesh.raycast = () => {}
  model.batchStatic(keyboard)
  return { keyboard, keyGroups: [{ mesh: keycaps, legend: labelMesh, codes: layout.map(key => key.code) }] }
}
