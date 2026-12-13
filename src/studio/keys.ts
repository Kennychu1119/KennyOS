import * as THREE from 'three'

type KeyGroup = { mesh: THREE.InstancedMesh; legend: THREE.InstancedMesh; codes: string[] }
type Source = 'typing' | 'pointer'
type Key = { mesh: THREE.InstancedMesh; legend: THREE.InstancedMesh; index: number; rest: THREE.Matrix4; legendRest: THREE.Matrix4; depth: number; held: Set<Source> }

export function createKeys(groups: KeyGroup[]) {
  const lookup = new Map<string, Key>()
  const animated = new Set<Key>()
  const matrix = new THREE.Matrix4()
  for (const { mesh, legend, codes } of groups) {
    codes.forEach((code, index) => {
      const rest = new THREE.Matrix4()
      mesh.getMatrixAt(index, rest)
      const legendRest = new THREE.Matrix4()
      legend.getMatrixAt(index, legendRest)
      lookup.set(code, { mesh, legend, index, rest, legendRest, depth: 0, held: new Set() })
    })
  }

  function press(code: string, source: Source, held: boolean) {
    const key = lookup.get(code)
    if (!key) return false
    if (held) key.held.add(source)
    else key.held.delete(source)
    animated.add(key)
    return true
  }

  function release(source: Source) {
    for (const key of animated) key.held.delete(source)
  }

  function codeAt(hit: THREE.Intersection | undefined) {
    if (hit?.instanceId === undefined) return undefined
    return groups.find(group => group.mesh === hit.object)?.codes[hit.instanceId]
  }

  function tick(delta: number, immediate: boolean) {
    for (const key of animated) {
      const goal = key.held.size ? .013 : 0
      key.depth = immediate || Math.abs(key.depth - goal) < .0004 ? goal : THREE.MathUtils.damp(key.depth, goal, 48, delta)
      matrix.copy(key.rest)
      matrix.elements[13] -= key.depth
      key.mesh.setMatrixAt(key.index, matrix)
      key.mesh.instanceMatrix.needsUpdate = true
      matrix.copy(key.legendRest)
      matrix.elements[13] -= key.depth
      key.legend.setMatrixAt(key.index, matrix)
      key.legend.instanceMatrix.needsUpdate = true
      if (!key.depth && !goal) animated.delete(key)
    }
    return [...animated].some(key => Math.abs(key.depth - (key.held.size ? .013 : 0)) > .0001)
  }

  function restore() {
    release('typing')
    release('pointer')
    tick(0, true)
  }

  return { press, release, codeAt, tick, restore, isHeld: (code: string) => !!lookup.get(code)?.held.size }
}
