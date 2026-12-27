import * as THREE from 'three'
import { prismPartNames } from './prismModel'
import type { AtlasNode, Finish, Inspection, InspectionId } from './interactionTypes'

const partOffsets = [
  new THREE.Vector3(0, -.07, .085),
  new THREE.Vector3(-.24, .02, 0),
  new THREE.Vector3(.17, .16, .12),
  new THREE.Vector3(.19, -.13, -.095),
]
const carOffset = new THREE.Vector3(.10, .19, .57)
const nodeCoordinates: Record<AtlasNode, [number, number, number]> = {
  question: [.02, 1.63, .32],
  evidence: [-.39, 1.86, .32],
  connections: [.40, 1.86, .31],
  notes: [-.67, 2.08, .31],
  synthesis: [.70, 2.07, .30],
}
const parentNode = { evidence: 'question', connections: 'question', notes: 'evidence', synthesis: 'connections' } as const

function createConstellation(atlas: THREE.Group) {
  const group = new THREE.Group()
  group.name = 'Atlas local constellation'
  group.visible = false
  atlas.add(group)
  const geometry = new THREE.IcosahedronGeometry(.042, 1)
  const ordinary = new THREE.MeshBasicMaterial({ color: '#4e9493' })
  const selected = new THREE.MeshBasicMaterial({ color: '#e7a954' })
  const nodes = new Map<AtlasNode, THREE.Mesh>()
  for (const [id, point] of Object.entries(nodeCoordinates)) {
    const mesh = new THREE.Mesh(geometry, ordinary)
    mesh.position.set(...point)
    mesh.userData.atlasNode = id
    mesh.name = `atlas-node:${id}`
    group.add(mesh)
    nodes.set(id as AtlasNode, mesh)
  }
  const coords = new Float32Array(24)
  const links = new THREE.BufferGeometry()
  links.setAttribute('position', new THREE.BufferAttribute(coords, 3))
  const edges = new THREE.LineSegments(links, new THREE.LineBasicMaterial({ color: '#317474', transparent: true, opacity: .8 }))
  edges.frustumCulled = false
  group.add(edges)

  function show(state: Inspection | null) {
    group.visible = state?.id === 'atlas'
    if (!group.visible || !state) return
    let length = 0
    for (const [id, node] of nodes) {
      node.visible = (id !== 'notes' || state.branches.evidence) && (id !== 'synthesis' || state.branches.connections)
      node.material = state.node === id ? selected : ordinary
      node.scale.setScalar(state.node === id ? 1.23 : 1)
      if (!node.visible || id === 'question') continue
      coords.set(nodeCoordinates[parentNode[id]], length)
      coords.set(nodeCoordinates[id], length + 3)
      length += 6
    }
    links.setDrawRange(0, length / 3)
    links.attributes.position.needsUpdate = true
  }

  function dispose() {
    atlas.remove(group)
    links.dispose()
    edges.material.dispose()
    geometry.dispose()
    ordinary.dispose()
    selected.dispose()
  }
  return { show, dispose }
}

const step = (value: number, goal: number, delta: number, immediate: boolean, speed = 11) =>
  immediate || Math.abs(value - goal) < .001 ? goal : THREE.MathUtils.damp(value, goal, speed, delta)

export function createExperiences(
  { prism, carModel, drone, atlas, optics }: { prism: THREE.Group; carModel: THREE.Group; drone: THREE.Group; atlas: THREE.Group; optics: THREE.Group },
  publish: (value: Inspection | null) => void,
  dirtyShadow: () => void,
) {
  const graph = createConstellation(atlas)
  const prismPosition = prism.position.clone()
  const carPosition = carModel.position.clone()
  const prismYaw = prism.rotation.y
  const carYaw = carModel.rotation.y
  const droneYaw = drone.rotation.y
  const dronePosition = drone.position.clone()
  const opticsRotation = optics.quaternion.clone()
  const originals = new Map<THREE.Mesh, { material: THREE.Material | THREE.Material[]; castShadow: boolean }>()
  const parts = new Map<THREE.Object3D, { position: THREE.Vector3; offset: THREE.Vector3 }>()
  const titanium = new THREE.MeshStandardMaterial({ color: '#c3c8c5', metalness: .86, roughness: .31 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#d5f0ed', transparent: true, opacity: .48, depthWrite: false, metalness: .10, roughness: .13, clearcoat: .94,
  })
  let state: Inspection | null = null
  let leaving = false
  let presence = 0
  let expansion = 0
  let angle = 0
  let desired = 0
  let velocity = 0
  let dragging = false
  let ambientAngle = 0

  function updateState() {
    graph.show(leaving ? null : state)
    publish(state ? { ...state, branches: { ...state.branches } } : null)
  }

  function syncPrism() {
    if (state?.id !== 'prism') return
    let added = false
    prism.traverse(node => {
      const partIndex = prismPartNames.findIndex(name => name === node.name)
      if (partIndex >= 0 && !parts.has(node)) {
        parts.set(node, { position: node.position.clone(), offset: partOffsets[partIndex] })
      }
      if (node instanceof THREE.Mesh && !originals.has(node)) {
        originals.set(node, { material: node.material, castShadow: node.castShadow })
        node.castShadow = false
        added = true
      }
    })
    if (added) {
      applyFinish()
      dirtyShadow()
    }
  }

  function applyFinish() {
    for (const [mesh, original] of originals) {
      const plinth = mesh.parent?.name === prismPartNames[0]
      mesh.material = plinth || state?.finish === 'hybrid'
        ? original.material : state?.finish === 'glass' ? glass : titanium
    }
  }

  function begin(id: InspectionId) {
    state = { id, exploded: false, finish: 'hybrid', node: 'question', branches: { evidence: false, connections: false } }
    if (id === 'prism') syncPrism()
    if (id === 'pitwall') {
      carModel.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        originals.set(node, { material: node.material, castShadow: node.castShadow })
        node.castShadow = false
      })
      dirtyShadow()
    }
    updateState()
  }

  function releaseRotation(immediate: boolean) {
    dragging = false
    if (immediate) velocity = 0
  }

  function drag(dx: number, seconds: number) {
    dragging = true
    const movement = dx * .012
    desired += movement
    velocity = THREE.MathUtils.clamp(movement / Math.max(.012, seconds), -7, 7)
  }

  function rotate(direction: number) {
    velocity = 0
    desired += direction * Math.PI / 6
  }

  function finish(value: Finish) {
    if (state?.id !== 'prism') return
    state.finish = value
    applyFinish()
    updateState()
  }

  function toggleExplosion() {
    if (state?.id !== 'prism') return
    state.exploded = !state.exploded
    updateState()
    return state.exploded
  }

  function selectAtlas(id: AtlasNode) {
    if (state?.id !== 'atlas') return
    const branch = id === 'evidence' || id === 'connections' ? id : null
    if (branch) state.branches[branch] = !state.branches[branch]
    state.node = id
    updateState()
  }

  function reset() {
    velocity = 0
    desired = angle - Math.atan2(Math.sin(angle), Math.cos(angle))
    if (state?.id === 'prism') {
      state.exploded = false
      finish('hybrid')
    }
  }

  function leave() {
    leaving = true
    releaseRotation(true)
    reset()
    graph.show(null)
  }

  function restore() {
    const hadObject = originals.size > 0
    for (const [mesh, original] of originals) {
      mesh.material = original.material
      mesh.castShadow = original.castShadow
    }
    originals.clear()
    for (const [part, data] of parts) part.position.copy(data.position)
    parts.clear()
    prism.position.copy(prismPosition)
    prism.rotation.y = prismYaw
    carModel.position.copy(carPosition)
    carModel.rotation.y = carYaw
    drone.position.copy(dronePosition)
    drone.rotation.y = droneYaw
    optics.quaternion.copy(opticsRotation)
    state = null
    presence = expansion = angle = desired = velocity = 0
    leaving = dragging = false
    if (hadObject) dirtyShadow()
    updateState()
  }

  function tick(delta: number, immediate: boolean, ambient: boolean, time: number) {
    if (ambient) ambientAngle = time * .12
    else if (immediate) ambientAngle = 0
    const orbit = state?.id === 'atlas' && !leaving && ambient ? time * .42 : ambientAngle
    optics.quaternion.copy(opticsRotation)
    optics.rotateY(orbit)

    if (!state) return false
    if (!dragging && !immediate && Math.abs(velocity) > .012) {
      desired += velocity * delta
      velocity *= Math.exp(-5.4 * delta)
    } else if (!dragging) velocity = 0
    angle = step(angle, desired, delta, immediate || dragging, 19)
    const goal = leaving ? 0 : 1
    const expandGoal = Number(state.exploded && !leaving)
    presence = step(presence, goal, delta, immediate)
    expansion = step(expansion, expandGoal, delta, immediate)

    if (state.id === 'prism') {
      syncPrism()
      prism.position.y = prismPosition.y + (.152 + (ambient ? Math.sin(time * 1.9) * .023 : 0)) * presence
      prism.rotation.y = prismYaw + angle
      for (const [part, data] of parts) part.position.copy(data.position).addScaledVector(data.offset, expansion)
    } else if (state.id === 'atlas') {
      optics.rotateZ(.16 * presence)
    } else if (state.id === 'skyrift') {
      drone.rotation.y = droneYaw + angle
      drone.position.y = dronePosition.y + .065 * presence
      drone.position.z = dronePosition.z + .13 * presence
    } else if (state.id === 'pitwall') {
      carModel.position.copy(carPosition).addScaledVector(carOffset, presence)
      carModel.rotation.y = carYaw + angle
    }
    return presence !== goal || expansion !== expandGoal || angle !== desired || (!dragging && velocity !== 0)
  }

  function dispose() {
    restore()
    titanium.dispose()
    glass.dispose()
    graph.dispose()
  }
  return { begin, leave, restore, tick, syncPrism, drag, releaseRotation, rotate, finish, toggleExplosion, selectAtlas, reset, dispose }
}
