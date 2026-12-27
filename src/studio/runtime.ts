import * as THREE from 'three'
import { gsap } from 'gsap'

gsap.ticker.lagSmoothing(0)
import type { ReportBoot } from '../boot/useBoot'
import { getWallpaper } from '../identity/wallpaper'
import type { ScreenAppearance } from '../identity/wallpaper'
import { createAmbient } from './ambient'
import { alignDesktop, explorePose, inspectionPose, monitorPose, studioPose } from './camera'
import type { CameraState, Pose } from './camera'
import { createExperiences } from './experiences'
import { atlasNodes, studioCueIds, studioObjects } from './interactionTypes'
import type { AtlasNode, Finish, Hover, Inspection, InspectionId, ObjectId, StudioCueId } from './interactionTypes'
import { createKeys } from './keys'
import type { StudioLighting } from './lighting'
import { createPicker } from './picking'
import { disposeRenderResources } from './resources'
import { createStudioScene } from './scene'

import type { Effect } from '../audio/effects'
import type { AudioEngine } from '../audio/engine'

type StableState = 'studio' | 'monitor' | 'inspection'
type StudioEvents = {
  onFlyby: AudioEngine['traffic']
  onInteraction: (effect: Effect, key?: string) => void
  onState: (state: CameraState) => void
  onHover: (hover: Hover | null) => void
  onInspection: (inspection: Inspection | null) => void
  onExplore: (exploring: boolean) => void
  onLamp: (on: boolean) => void
  onFailure: () => void
  onBoot: ReportBoot
  onActivity?: () => void
}

const hoverPositions: Partial<Record<ObjectId, readonly [number, number, number]>> = {
  skyrift: [1.49, 3.26, -1.50],
  pitwall: [3.41, 1.92, -1.55],
  prism: [2.52, 1.56, 1.05],
  atlas: [-1.95, 1.48, -1.18],
  lamp: [-.45, 1.88, .55],
  keyboard: [1.12, 1.55, .92],
  artwork: [2.63, 2.89, -1.72],
  gallery: [-5.25, 2.62, -1.31],
  github: [-4.25, 1.28, -1.15],
}

const cueAnchors: Record<StudioCueId, THREE.Vector3> = {
  skyrift: new THREE.Vector3(1.49, 3.10, -1.80),
  prism: new THREE.Vector3(2.64, 1.76, .55),
  atlas: new THREE.Vector3(-2.18, 1.62, -1.69),
  github: new THREE.Vector3(-4.65, 1.48, -1.64),
  lamp: new THREE.Vector3(-.40, 2.04, .05),
  keyboard: new THREE.Vector3(1.12, 1.22, .68),
  artwork: new THREE.Vector3(2.63, 2.38, -2.28),
  gallery: new THREE.Vector3(-5.79, 2.05, -1.31),
}

export function mountStudio(
  host: HTMLElement,
  desktop: HTMLElement,
  { onState, onHover, onInspection, onExplore, onLamp, onFailure, onBoot, onFlyby, onInteraction, onActivity }: StudioEvents,
  initialLighting: StudioLighting,
  initialLamp?: boolean,
  initialAppearance?: ScreenAppearance,
  compact = false,
  cuesHost?: HTMLElement | null,
) {
  const renderer = (() => {
    try { return new THREE.WebGLRenderer({ antialias: !compact, powerPreference: compact ? 'low-power' : 'high-performance' }) } catch (error) {
      onBoot('renderer', 'WebGL renderer could not be created.', 'error')
      throw error
    }
  })()
  onBoot('renderer', 'WebGL renderer created.', 'success')
  const studio = (() => {
    try { return createStudioScene() } catch (error) {
      renderer.dispose()
      renderer.forceContextLoss()
      throw error
    }
  })()
  onBoot('scene', 'Base scene built with procedural geometry and materials.', 'success')
  onBoot('model', 'Optional C-PRISM GLB queued.')
  onBoot('materials', 'Optional material maps queued.')
  onBoot('environment', 'Built-in studio lighting is active.')
  const { scene, screen, glazing, powerLight, key, setLighting, setMonitorHover, setObjectHover, loadAssets, cancelAssets, assetTextures } = studio
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  if (compact) key.shadow.mapSize.set(768, 768)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = setLighting(initialLighting)
  if (initialLamp !== undefined && initialLamp !== studio.lampOn()) {
    studio.toggleLamp()
    studio.animateLighting(0, true)
  }
  onLamp(studio.lampOn())

  const cameraRight = new THREE.Vector3()
  let windowOpen = false
  const camera = new THREE.PerspectiveCamera(40, 1, .05, 65)
  const position = new THREE.Vector3()
  const target = new THREE.Vector3()
  const pointer = new THREE.Vector2()
  const drift = new THREE.Vector2()
  const neutral = new THREE.Vector2()
  const orbit = new THREE.Vector2()
  const orbitGoal = new THREE.Vector2()
  const picker = createPicker(scene, studio.roots)
  const keys = createKeys(studio.keyGroups)
  const experiences = createExperiences(studio, onInspection, () => { renderer.shadowMap.needsUpdate = true })
  const ambient = createAmbient(scene)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const slowScreen = matchMedia('(update: slow)')
  let exteriorReduced = false
  let gameActive = false
  const lowQuality = import.meta.env.VITE_STUDIO_QUALITY === 'low' || navigator.hardwareConcurrency <= 4
  let state: CameraState = 'arriving'
  let inspected: InspectionId | null = null
  let exploring = false
  let tween: gsap.core.Tween | undefined
  let frame = 0
  let assetTimer = 0
  let ambientTimer = 0
  let keyTimer = 0
  let assetsStarted = false
  let arrivalStarted = false
  let displayLit = true
  let displaySleeping = false
  let previousTime = 0
  let ambientTime = 0
  let hover: Hover | null = null
  let pointerOver = false
  let needsPick = false
  let pointerX = 0
  let pointerY = 0
  let width = 1
  let height = 1
  let suppressClick = false
  let lastPointerType = ''
  let gesture: { id: number; pointerType: string; originX: number; originY: number; x: number; y: number; time: number; dragged: boolean; key?: string } | null = null
  const cueProjection = new THREE.Vector3()
  const cueCache = new Map<StudioCueId, string>()
  const cueNodes = new Map<StudioCueId, HTMLElement>()
  if (cuesHost) {
    for (const id of studioCueIds) {
      const node = cuesHost.querySelector<HTMLElement>(`[data-cue="${id}"]`)
      if (node) cueNodes.set(id, node)
    }
  }

  function canTurn() {
    return state === 'inspection' && (inspected === 'prism' || inspected === 'pitwall' || inspected === 'skyrift')
  }

  function updateCues() {
    if (!cueNodes.size) return
    const show = state === 'studio' && arrivalStarted
    const isNarrow = compact || width <= 700
    const topSafe = isNarrow ? 106 : 74
    const bottomSafe = height - (isNarrow ? 156 : 108)
    const sideSafe = 22
    for (const [id, node] of cueNodes) {
      if (!show) {
        if (cueCache.get(id) !== 'hidden') {
          cueCache.set(id, 'hidden')
          node.dataset.visible = 'false'
        }
        continue
      }
      cueProjection.copy(cueAnchors[id]).project(camera)
      const x = (cueProjection.x + 1) * width / 2
      const y = (1 - cueProjection.y) * height / 2
      const visible = cueProjection.z >= -1 && cueProjection.z <= 1
        && x >= sideSafe && x <= width - sideSafe
        && y >= topSafe && y <= bottomSafe
      if (!visible) {
        if (cueCache.get(id) !== 'hidden') {
          cueCache.set(id, 'hidden')
          node.dataset.visible = 'false'
        }
        continue
      }
      const key = `${Math.round(x * 2)},${Math.round(y * 2)}`
      if (cueCache.get(id) !== key) {
        cueCache.set(id, key)
        node.dataset.visible = 'true'
        node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      }
    }
  }

  function cursor() {
    canvas.style.cursor = gesture?.dragged ? 'grabbing' : hover ? 'pointer' : exploring || canTurn() || state === 'studio' ? 'grab' : ''
  }

  function setHover(value: Hover | null) {
    if (value?.object !== hover?.object) {
      setMonitorHover(value?.object === 'monitor')
      setObjectHover(value?.object ? (hoverPositions[value.object] ?? null) : null, motion.matches)
    }
    if (value?.label !== hover?.label || value?.x !== hover?.x || value?.y !== hover?.y) onHover(value)
    hover = value
    cursor()
  }

  function updateCamera() {
    camera.position.copy(position)
    if (state === 'studio' && !exploring && orbitGoal.lengthSq() === 0) {
      camera.position.x += drift.x * .17
      camera.position.y += drift.y * .10
    }
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }

  function invalidate() {
    if (!frame && !document.hidden && !(gameActive && state === 'monitor')) frame = requestAnimationFrame(draw)
  }

  function canHover() {
    return state === 'studio' || (state === 'inspection' && (inspected === 'atlas' || inspected === 'keyboard'))
  }

  function updateHover() {
    if (!pointerOver || !canHover() || gesture?.dragged) return setHover(null)
    if (state === 'studio') {
      const object = picker.pick(pointer, camera)
      const label = object === 'lamp' ? `Desk lamp · ${studio.lampOn() ? 'turn off' : 'turn on'}` : object && studioObjects[object]
      setHover(label && object ? { label, object, x: pointerX, y: pointerY } : null)
      return
    }
    const hit = picker.closest(pointer, camera)
    const node = inspected === 'atlas' ? hit?.object.userData.atlasNode as AtlasNode | undefined : undefined
    const code = inspected === 'keyboard' ? keys.codeAt(hit) : undefined
    const label = node ? atlasNodes[node].name : code?.replace(/^(Key|Digit)/, '')
    setHover(label ? { label, node, x: pointerX, y: pointerY } : null)
  }

  function draw(now = performance.now()) {
    frame = 0
    if (document.hidden) return
    const elapsed = previousTime ? THREE.MathUtils.clamp((now - previousTime) / 1000, 0, .11) : 1 / 60
    const delta = Math.min(elapsed, .05)
    previousTime = now
    const reduced = motion.matches
    const allowAmbient = displayLit && !reduced && !compact && !lowQuality && !slowScreen.matches && width >= 850
    const movingAir = allowAmbient && (state === 'studio' || (state === 'inspection' && (inspected === 'atlas' || inspected === 'prism')))
    const exteriorMotion = displayLit && !reduced && !exteriorReduced && !slowScreen.matches
      && import.meta.env.VITE_STUDIO_QUALITY !== 'low'
      && (state === 'studio' || (state === 'inspection' && inspected === 'window'))
    if (movingAir) ambientTime += elapsed
    ambient.update(movingAir && state === 'studio', ambientTime)
    screen.material.color.setScalar(!displayLit ? .007 : movingAir && state === 'studio' ? .985 + .015 * Math.cos(ambientTime * 1.5) : 1)

    if (state === 'studio') {
      const desired = pointerOver && !reduced && !exploring && orbitGoal.lengthSq() === 0 ? pointer : neutral
      drift.lerp(desired, reduced ? 1 : .17)
      if (drift.distanceToSquared(desired) > .00002) {
        needsPick = true
        invalidate()
      } else drift.copy(desired)
      if (!orbit.equals(orbitGoal)) {
        orbit.lerp(orbitGoal, reduced ? 1 : 1 - Math.exp(-16 * elapsed))
        if (orbit.distanceToSquared(orbitGoal) < .0000001) orbit.copy(orbitGoal)
        else invalidate()
        place(destination('studio'))
        needsPick = true
      }
    }

    const lighting = studio.animateLighting(delta, reduced)
    const emitters = studio.moveExteriorTraffic(elapsed, exteriorMotion)
    const glassGoal = windowOpen ? 0 : (state === 'studio' && hover?.object === 'window' ? .14 : .07)
    glazing.material.opacity = reduced || Math.abs(glassGoal - glazing.material.opacity) < .002
      ? glassGoal : THREE.MathUtils.damp(glazing.material.opacity, glassGoal, 14, delta)
    if (glazing.material.opacity !== glassGoal) invalidate()
    renderer.toneMappingExposure = lighting.exposure
    const motionActive = experiences.tick(delta, reduced, movingAir, ambientTime)
    if (lighting.active || motionActive) invalidate()
    if (keys.tick(delta, reduced)) invalidate()
    updateCamera()
    if (exteriorMotion) {
      cameraRight.setFromMatrixColumn(camera.matrixWorld, 0)
      onFlyby(emitters, camera.position, cameraRight)
    } else onFlyby()
    studio.carMarker.visible = state === 'studio'
    if (studio.carMarker.visible) studio.carMarker.lookAt(camera.position)
    if (needsPick) {
      scene.updateMatrixWorld(true)
      updateHover()
      needsPick = false
    }
    studio.setBeaconFocus(hover?.object === 'github' || inspected === 'github')
    updateCues()
    renderer.render(scene, camera)
    if ((movingAir || exteriorMotion) && !ambientTimer && !frame) {
      const interval = exteriorMotion ? (compact || width < 850 ? 42 : 26) : 76
      ambientTimer = window.setTimeout(() => {
        ambientTimer = 0
        invalidate()
      }, interval)
    }

    if (!assetsStarted && !assetTimer) {
      assetTimer = window.setTimeout(() => {
        assetTimer = 0
        assetsStarted = true
        void loadAssets(() => {
          experiences.syncPrism()
          renderer.shadowMap.needsUpdate = true
          needsPick = true
          invalidate()
        }, onBoot)
      }, 160)
    }
  }

  function place(pose: Pose) {
    position.copy(pose.position)
    target.copy(pose.target)
  }

  function destination(final: StableState) {
    if (final === 'monitor') return monitorPose(camera, height)
    if (final === 'inspection' && inspected) return inspectionPose(inspected, camera.aspect)
    return explorePose(camera.aspect, orbit.x, orbit.y)
  }

  function finish(final: StableState) {
    tween = undefined
    state = final
    if (final === 'studio' && inspected) {
      experiences.restore()
      keys.restore()
      inspected = null
    }
    place(destination(final))
    updateCamera()
    if (final === 'monitor') alignDesktop(desktop, camera, width, height)
    if (frame) cancelAnimationFrame(frame)
    needsPick = true
    draw()
    onState(final)
  }

  function cancelGesture() {
    if (gesture && canvas.hasPointerCapture(gesture.id)) canvas.releasePointerCapture(gesture.id)
    gesture = null
    window.clearTimeout(keyTimer)
    keys.release('pointer')
    experiences.releaseRotation(true)
  }

  function transition(next: CameraState, final: StableState, duration: number) {
    tween?.kill()
    updateCamera()
    position.copy(camera.position)
    drift.set(0, 0)
    cancelGesture()
    window.clearTimeout(ambientTimer)
    ambientTimer = 0
    state = next
    setHover(null)
    onState(next)
    if (motion.matches) {
      finish(final)
      return
    }
    const startPosition = position.clone()
    const startTarget = target.clone()
    const progress = { value: 0 }
    tween = gsap.to(progress, {
      value: 1,
      duration,
      ease: 'sine.inOut',
      paused: document.hidden,
      onUpdate: () => {
        const end = destination(final)
        position.lerpVectors(startPosition, end.position, progress.value)
        target.lerpVectors(startTarget, end.target, progress.value)
        invalidate()
      },
      onComplete: () => finish(final),
    })
    invalidate()
  }

  function setExplore(enabled: boolean) {
    exploring = enabled
    onExplore(enabled)
    if (!enabled) orbitGoal.set(0, 0)
    needsPick = true
    cursor()
    invalidate()
  }

  function closeExplore() {
    if (!exploring && orbitGoal.lengthSq() === 0 && orbit.lengthSq() === 0) return
    setExplore(false)
    orbit.set(0, 0)
  }

  function open() {
    if (!arrivalStarted || (state !== 'studio' && state !== 'arriving')) return
    closeExplore()
    transition('approaching', 'monitor', 1.06)
  }

  function activate(id: ObjectId) {
    if (id === 'monitor') return open()
    if (state !== 'studio') return
    closeExplore()
    inspected = id
    experiences.begin(id)
    transition('to-inspection', 'inspection', .92)
  }

  function back() {
    if (state === 'studio' && (exploring || orbitGoal.lengthSq() > 0)) return setExplore(false)
    if (state === 'to-inspection' || state === 'inspection') {
      keys.release('typing')
      experiences.leave()
      transition('returning', 'studio', .86)
    } else if (state === 'approaching' || state === 'monitor') transition('returning', 'studio', .86)
  }

  function setGameActive(active: boolean) {
    if (gameActive === active) return
    gameActive = active
    if (active && state === 'monitor') {
      window.clearTimeout(ambientTimer)
      ambientTimer = 0
      if (frame) cancelAnimationFrame(frame)
      frame = previousTime = 0
      onFlyby()
    } else invalidate()
  }

  function setDisplayPower(lit: boolean, sleeping: boolean) {
    if (displayLit === lit && displaySleeping === sleeping) return
    displayLit = lit
    displaySleeping = sleeping
    powerLight.color.set(lit ? '#efcfad' : sleeping ? '#698676' : '#191d1b')
    powerLight.emissive.set(sleeping ? '#96c7ad' : '#ffbe7b')
    powerLight.emissiveIntensity = lit ? .4 : sleeping ? .27 : 0
    window.clearTimeout(ambientTimer)
    ambientTimer = 0
    invalidate()
  }

  function setScreenAppearance(appearance: ScreenAppearance) {
    const map = screen.material.map
    const image = getWallpaper(appearance)
    if (!map || map.image === image) return
    map.image = image
    map.needsUpdate = true
    invalidate()
  }

  function changeLighting(mode: StudioLighting) {
    setLighting(mode, hover?.object === 'monitor', motion.matches)
    onLamp(studio.lampOn())
    needsPick = true
    invalidate()
  }

  function setWindowOpen(open: boolean) {
    windowOpen = open
    invalidate()
  }

  function toggleLamp() {
    onActivity?.()
    onInteraction('lamp')
    onLamp(studio.toggleLamp())
    needsPick = true
    invalidate()
  }

  function toggleExplore() {
    if (state === 'studio') {
      onActivity?.()
      setExplore(!exploring)
    }
  }

  function moveExplore(yaw: number, pitch: number, fromDrag = false) {
    if ((!exploring && !fromDrag) || state !== 'studio') return
    const portraitExplore = (compact || width <= 700) && width < height
    orbitGoal.x = THREE.MathUtils.clamp(orbitGoal.x + yaw, portraitExplore ? -.26 : -.13, portraitExplore ? .20 : .13)
    orbitGoal.y = THREE.MathUtils.clamp(orbitGoal.y + pitch, -.38, .38)
    invalidate()
  }

  function touchRadius() {
    return { x: (2 * 18) / Math.max(1, width), y: (2 * 18) / Math.max(1, height) }
  }

  function resize() {
    width = Math.max(1, host.clientWidth)
    height = Math.max(1, host.clientHeight)
    camera.aspect = width / height
    // Keep a useful horizontal field of view when the phone is upright.
    const portraitFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) / camera.aspect))
    camera.fov = THREE.MathUtils.clamp(portraitFov, 40, 76)
    camera.updateProjectionMatrix()
    const budgetRatio = Math.sqrt(3600000 / (width * height))
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact || width <= 700 ? 1.25 : 1.65, budgetRatio))
    renderer.setSize(width, height, false)
    if (state === 'studio' || state === 'monitor' || state === 'inspection') place(destination(state))
    if (state === 'monitor') {
      updateCamera()
      alignDesktop(desktop, camera, width, height)
    }
    needsPick = true
    // Canvas buffers are reset by resize; redraw one static monitor frame without resuming the background loop.
    if (gameActive && state === 'monitor') draw()
    else invalidate()
  }

  function readPointer(event: MouseEvent) {
    const bounds = canvas.getBoundingClientRect()
    pointerX = event.clientX - bounds.left
    pointerY = event.clientY - bounds.top
    pointer.set(2 * pointerX / bounds.width - 1, 1 - 2 * pointerY / bounds.height)
  }

  function press(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0) return
    suppressClick = false
    lastPointerType = event.pointerType
    if (state !== 'studio' && !canTurn() && !(state === 'inspection' && inspected === 'keyboard')) return
    window.clearTimeout(keyTimer)
    keys.release('pointer')
    readPointer(event)
    const radius = touchRadius()
    const keyboardHit = inspected === 'keyboard'
      ? (event.pointerType === 'touch'
        ? picker.closestTouch(pointer, camera, radius.x, radius.y, hit => !!keys.codeAt(hit))
        : picker.closest(pointer, camera))
      : undefined
    const code = inspected === 'keyboard' ? keys.codeAt(keyboardHit) : undefined
    if (code) {
      if (!keys.isHeld(code)) onInteraction('key', code)
      keys.press(code, 'pointer', true)
    }
    gesture = { id: event.pointerId, pointerType: event.pointerType, originX: event.clientX, originY: event.clientY, x: event.clientX, y: event.clientY, time: event.timeStamp, dragged: false, key: code }
    canvas.setPointerCapture(event.pointerId)
    invalidate()
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary || (!canHover() && !gesture)) return
    readPointer(event)
    pointerOver = event.pointerType !== 'touch'
    needsPick = true
    if (gesture?.id === event.pointerId && !gesture.key && (state === 'studio' || canTurn())) {
      const dx = event.clientX - gesture.x
      const dy = event.clientY - gesture.y
      const threshold = gesture.pointerType === 'touch' ? 8 : 5
      if (!gesture.dragged && Math.hypot(event.clientX - gesture.originX, event.clientY - gesture.originY) > threshold) {
        gesture.dragged = true
        if (state === 'studio') onActivity?.()
      }
      if (gesture.dragged) {
        if (state === 'studio') moveExplore(-dx * (compact || width <= 700 ? .0026 : .0023), dy * .0040, true)
        else experiences.drag(dx, (event.timeStamp - gesture.time) / 1000)
      }
      gesture.x = event.clientX
      gesture.y = event.clientY
      gesture.time = event.timeStamp
    }
    invalidate()
  }

  function release(event: PointerEvent) {
    if (gesture?.id !== event.pointerId) return
    const wasCanceled = event.type !== 'pointerup'
    suppressClick = gesture.dragged || wasCanceled
    experiences.releaseRotation(wasCanceled || motion.matches || event.timeStamp - gesture.time > 110)
    if (gesture.key) {
      keyTimer = window.setTimeout(() => {
        keys.release('pointer')
        invalidate()
      }, wasCanceled ? 0 : 58)
    }
    gesture = null
    needsPick = true
    cursor()
    invalidate()
  }

  function leave() {
    pointerOver = false
    setHover(null)
    if (state === 'studio' || state === 'inspection') invalidate()
  }

  function click(event: MouseEvent) {
    const pointerType = lastPointerType
    lastPointerType = ''
    if (suppressClick) {
      suppressClick = false
      return
    }
    readPointer(event)
    scene.updateMatrixWorld(true)
    const radius = touchRadius()
    if (state === 'studio') {
      const id = pointerType === 'touch'
        ? picker.pickTouch(pointer, camera, radius.x, radius.y)
        : picker.pick(pointer, camera)
      if (!id) return
      if (id === 'lamp') toggleLamp()
      else { onInteraction('mouse'); activate(id) }
    } else if (state === 'inspection' && inspected === 'atlas') {
      const hit = pointerType === 'touch'
        ? picker.closestTouch(pointer, camera, radius.x, radius.y, item => !!item.object.userData.atlasNode)
        : picker.closest(pointer, camera)
      const id = hit?.object.userData.atlasNode as AtlasNode | undefined
      if (id) {
        onInteraction('mouse')
        selectAtlas(id)
      }
    }
  }

  function keyInput(code: string, held: boolean) {
    if (state !== 'inspection' || inspected !== 'keyboard' || code === 'Tab' || code === 'Escape') return false
    const fresh = held && !keys.isHeld(code)
    const found = keys.press(code, 'typing', held)
    if (found && fresh) onInteraction('key', code)
    if (found) invalidate()
    return found
  }

  function releaseKeys() {
    keys.release('typing')
    invalidate()
  }

  function rotate(direction: number) {
    if (canTurn()) experiences.rotate(direction)
    invalidate()
  }

  function chooseFinish(finish: Finish) {
    if (state === 'inspection') experiences.finish(finish)
    invalidate()
  }

  function toggleExplosion() {
    if (state === 'inspection') {
      const apart = experiences.toggleExplosion()
      if (apart !== undefined) onInteraction(apart ? 'prism-apart' : 'prism-together')
    }
    invalidate()
  }

  function selectAtlas(node: AtlasNode) {
    if (state === 'inspection') experiences.selectAtlas(node)
    needsPick = true
    invalidate()
  }

  function resetObject() {
    if (state === 'inspection') experiences.reset()
    invalidate()
  }

  function visibility() {
    if (document.hidden) {
      tween?.pause()
      cancelGesture()
      keys.release('typing')
      window.clearTimeout(ambientTimer)
      ambientTimer = 0
      if (frame) cancelAnimationFrame(frame)
      frame = previousTime = 0
    } else {
      tween?.resume()
      invalidate()
    }
  }

  function setExteriorReducedMotion(reduced: boolean) {
    if (exteriorReduced === reduced) return
    exteriorReduced = reduced
    invalidate()
  }

  function motionChange() {
    if (motion.matches || slowScreen.matches) {
      window.clearTimeout(ambientTimer)
      ambientTimer = 0
    }
    if (motion.matches && tween) tween.progress(1)
    invalidate()
  }

  function contextLost(event: Event) {
    event.preventDefault()
    onFailure()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(host)
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', visibility)
  motion.addEventListener('change', motionChange)
  slowScreen.addEventListener('change', motionChange)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('lostpointercapture', release)
  canvas.addEventListener('click', click)
  canvas.addEventListener('webglcontextlost', contextLost)

  const probeEnabled = import.meta.env.DEV && new URLSearchParams(window.location.search).has('studio-test')
  if (probeEnabled) {
    Reflect.set(window, '__kennyStudio', { scene, camera, renderer, picker, studio, orbit })
  }

  resize()
  if (initialAppearance) setScreenAppearance(initialAppearance)
  renderer.shadowMap.needsUpdate = true
  try {
    const aperture = monitorPose(camera, height)
    place(aperture)
    updateCamera()
    alignDesktop(desktop, camera, width, height)
    onBoot('projection', 'Monitor aperture projected into the desktop layer.', 'success')
    onBoot('interactions', 'Studio interaction registry mounted.', 'success')
    const initial = studioPose(camera.aspect)
    initial.position.add(new THREE.Vector3(-.48, .36, 1.05))
    place(initial)
    updateCamera()
    renderer.render(scene, camera)
    onBoot('frame', 'First studio frame rendered.', 'success')
  } catch (error) {
    dispose()
    throw error
  }

  function startArrival(reduced: boolean) {
    if (arrivalStarted) return
    arrivalStarted = true
    if (reduced) finish('studio')
    else transition('arriving', 'studio', 1.25)
  }

  function dispose() {
    window.clearTimeout(assetTimer)
    window.clearTimeout(ambientTimer)
    if (probeEnabled) Reflect.deleteProperty(window, '__kennyStudio')
    onFlyby()
    cancelAssets()
    cancelGesture()
    tween?.kill()
    if (frame) cancelAnimationFrame(frame)
    observer.disconnect()
    window.removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', visibility)
    motion.removeEventListener('change', motionChange)
    slowScreen.removeEventListener('change', motionChange)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerleave', leave)
    canvas.removeEventListener('pointerdown', press)
    canvas.removeEventListener('pointerup', release)
    canvas.removeEventListener('pointercancel', release)
    canvas.removeEventListener('lostpointercapture', release)
    canvas.removeEventListener('click', click)
    canvas.removeEventListener('webglcontextlost', contextLost)
    experiences.dispose()
    ambient.dispose()
    disposeRenderResources(scene, assetTextures())
    key.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  return {
    startArrival, open, back, changeLighting, setScreenAppearance, setDisplayPower, setGameActive, setExteriorReducedMotion, dispose, activate, toggleLamp, setWindowOpen, toggleExplore, moveExplore, rotate,
    chooseFinish, toggleExplosion, selectAtlas, resetObject, keyInput, releaseKeys,
  }
}
