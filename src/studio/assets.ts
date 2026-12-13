import * as THREE from 'three'
import type { ReportBoot } from '../boot/useBoot'
import { studioAssets } from './assetManifest'
import type { StudioAsset } from './assetManifest'
import type { StudioLighting } from './lighting'
import { prismPartNames } from './prismModel'
import { disposeRenderResources } from './resources'

const rootURL = `${import.meta.env.BASE_URL}studio-assets/`

async function readAsset(asset: StudioAsset, signal: AbortSignal) {
  const response = await fetch(rootURL + asset.file, { signal })
  if (!response.ok || !response.body) throw new Error(`Unable to read ${asset.file}`)
  const reader = response.body.getReader()
  try {
    if (Number(response.headers.get('Content-Length')) > asset.maxBytes) throw new Error('Asset exceeds its byte budget')
    const bytes = new Uint8Array(asset.maxBytes)
    let length = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.length > bytes.length) throw new Error('Asset exceeds its byte budget')
      bytes.set(value, length)
      length += value.length
    }
    return bytes.buffer.slice(0, length)
  } finally {
    await reader.cancel()
    reader.releaseLock()
  }
}

function verifyGlb(buffer: ArrayBuffer) {
  if (buffer.byteLength < 20) throw new Error('Incomplete GLB header')
  const header = new DataView(buffer)
  const jsonBytes = header.getUint32(12, true)
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2
    || header.getUint32(8, true) !== buffer.byteLength || header.getUint32(16, true) !== 0x4e4f534a
    || jsonBytes > buffer.byteLength - 20) throw new Error('Expected a GLB v2 file')
  const { buffers = [], images = [] } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonBytes)))
  if ([...buffers, ...images].some(entry => entry.uri !== undefined)) throw new Error('Expected a self-contained GLB')
}

function fitsPrismAnchor(root: THREE.Object3D) {
  const bounds = new THREE.Box3().setFromObject(root)
  const size = bounds.getSize(new THREE.Vector3())
  return size.x >= .50 && size.x <= .61 && size.y >= .60 && size.y <= .71 && size.z <= .32
    && Math.abs(bounds.min.y) <= .02
    && prismPartNames.every(part => root.getObjectByName(part))
}

async function decodeMap(bytes: ArrayBuffer, color: boolean) {
  const url = URL.createObjectURL(new Blob([bytes]))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (image.naturalWidth > 1024 || image.naturalHeight > 1024) throw new Error('Material maps must fit within 1K')
    const texture = new THREE.Texture(image)
    texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace
    texture.anisotropy = 4
    texture.needsUpdate = true
    return texture
  } finally {
    URL.revokeObjectURL(url)
  }
}

const woodMaps = [
  [studioAssets.walnutColor, 'map', true],
  [studioAssets.walnutRoughness, 'roughnessMap', false],
  [studioAssets.walnutNormal, 'normalMap', false],
  [studioAssets.walnutAO, 'aoMap', false],
] as const

export function createStudioAssets(
  anchor: THREE.Group, fallback: THREE.Group, walnut: THREE.MeshStandardMaterial,
  setEnvironment: (mode: StudioLighting, texture: THREE.DataTexture) => void,
) {
  const controller = new AbortController()
  const pendingEnvironments = new Map<StudioLighting, Promise<void>>()
  let started: Promise<void> | undefined
  let notify: (() => void) | undefined
  let report: ReportBoot | undefined

  function optional(asset: StudioAsset, apply: (bytes: ArrayBuffer) => Promise<void>) {
    if (!asset.enabled || controller.signal.aborted) return Promise.resolve(false)
    return readAsset(asset, controller.signal).then(apply).then(() => !controller.signal.aborted).catch(error => {
      if (controller.signal.aborted) return false
      if (import.meta.env.DEV) console.info('Studio fallback active for', asset.file, error instanceof Error ? error.message : error)
      return false
    })
  }

  function requestEnvironment(mode: StudioLighting) {
    if (!notify) return Promise.resolve()
    const existing = pendingEnvironments.get(mode)
    if (existing) return existing
    const asset = mode === 'day' ? studioAssets.dayHDR : studioAssets.nightHDR
    const task = optional(asset, async bytes => {
      const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js')
      if (controller.signal.aborted) return
      const { data, width, height } = new HDRLoader().parse(bytes)
      if (!width || !height || width > 2048 || height > 1024) throw new Error('Environment map exceeds 2K')
      const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType)
      texture.mapping = THREE.EquirectangularReflectionMapping
      texture.colorSpace = THREE.LinearSRGBColorSpace
      texture.magFilter = THREE.LinearFilter
      texture.minFilter = THREE.LinearFilter
      texture.flipY = true
      texture.needsUpdate = true
      setEnvironment(mode, texture)
      notify?.()
    }).then(loaded => {
      if (controller.signal.aborted || !asset.enabled) return
      report?.('environment', loaded ? 'HDR environment applied.' : 'HDR environment unavailable. Studio lighting remains active.', loaded ? 'success' : 'warning')
    })
    pendingEnvironments.set(mode, task)
    return task
  }

  function start(mode: StudioLighting, onChange: () => void, onProgress: ReportBoot) {
    if (started) return started
    notify = onChange
    report = onProgress
    report('model', 'Optional C-PRISM GLB is loading. Procedural model is available.')
    report('materials', 'Optional material textures are loading. Base materials are available.')
    const prism = optional(studioAssets.prism, async bytes => {
      verifyGlb(bytes)
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      if (controller.signal.aborted) return
      const { scene } = await new GLTFLoader().parseAsync(bytes, rootURL)
      if (controller.signal.aborted || !fitsPrismAnchor(scene)) {
        disposeRenderResources(scene)
        if (!controller.signal.aborted) throw new Error('C-PRISM asset does not fit the anchor contract')
        return
      }
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = !object.material.transparent
          object.receiveShadow = true
        }
      })
      fallback.visible = false
      anchor.add(scene)
      notify?.()
    }).then(loaded => {
      if (controller.signal.aborted) return
      onProgress('model', loaded ? 'Optional C-PRISM GLB applied.' : 'C-PRISM GLB unavailable. Procedural model retained.', loaded ? 'success' : 'warning')
    })
    const enabledMaps = woodMaps.filter(([asset]) => asset.enabled)
    const materials = enabledMaps.map(([asset, property, color]) => optional(asset, async bytes => {
      if (controller.signal.aborted) return
      const texture = await decodeMap(bytes, color)
      if (controller.signal.aborted) {
        texture.dispose()
        return
      }
      walnut[property] = texture
      walnut.needsUpdate = true
      notify?.()
    }))
    const materialReport = Promise.all(materials).then(results => {
      if (controller.signal.aborted) return
      const unavailable = enabledMaps.filter((_, index) => !results[index]).map(([asset]) => asset.file)
      if (unavailable.length) onProgress('materials', `Material maps unavailable: ${unavailable.join(', ')}. Base material channels retained.`, 'warning')
      else onProgress('materials', `${results.length} optional material maps applied.`, 'success')
    })
    started = Promise.all([prism, materialReport, requestEnvironment(mode)]).then(() => undefined)
    return started
  }

  function dispose() {
    controller.abort()
    notify = undefined
    report = undefined
  }
  return { start, requestEnvironment, dispose }
}
