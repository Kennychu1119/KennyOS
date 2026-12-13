import * as THREE from 'three'
import { createEnvironment } from './environment'
import type { StudioMaterials } from './materials'

export type StudioLighting = 'day' | 'night'

const presets = {
  day: { ambient: .86, sun: 2.38, bounce: 1.04, lamp: 14, gallery: 1.35, environment: .62, exposure: .94 },
  night: { ambient: .40, sun: .24, bounce: .37, lamp: 19, gallery: 11.8, environment: .54, exposure: 1.03 },
} as const

export function createLighting(scene: THREE.Scene, m: StudioMaterials) {
  const maps = new Map<StudioLighting, THREE.DataTexture>()
  const environmentTextures = new Set<THREE.Texture>()
  scene.environmentRotation.y = -.36
  const ambient = new THREE.HemisphereLight()
  const key = new THREE.DirectionalLight()
  key.position.set(-5.0, 6.2, -3.4)
  key.target.position.set(.83, .85, .51)
  key.castShadow = true
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, { left: -5.9, right: 5.9, top: 5.5, bottom: -4.8, near: .5, far: 16 })
  key.shadow.normalBias = .018
  key.shadow.bias = -.0002
  key.shadow.radius = 4
  const bounce = new THREE.DirectionalLight()
  bounce.position.set(3.70, 4.5, 5)
  bounce.target.position.set(.75, 1.30, 0)
  const lamp = new THREE.SpotLight('#ffe0b6', 0, 3.3, 1.04, .90, 2)
  lamp.position.set(-.31, 1.913, .071)
  lamp.target.position.set(.02, 1.13, .24)
  const gallery = new THREE.SpotLight('#ffd19e', 0, 5.5, .70, .80, 2)
  gallery.position.set(3.35, 3.62, -1.97)
  gallery.target.position.set(3.16, 2.06, -2.30)
  const rim = new THREE.PointLight('#88b9cc', 0, 4.0, 2)
  rim.position.set(1.54, 2.16, -.59)
  const hoverLight = new THREE.PointLight('#ffe8c4', 0, 2.2, 2)
  scene.add(ambient, key, key.target, bounce, bounce.target, lamp, lamp.target, gallery, gallery.target, rim, hoverLight)
  let mode: StudioLighting = 'day'
  let hoverGoal = 0

  function setMonitorHover(hover: boolean) {
    rim.intensity = (mode === 'day' ? .45 : 1.6) + (hover ? 2.7 : 0)
  }

  function setObjectHover(at: readonly [number, number, number] | null, immediate = false) {
    if (at) {
      hoverLight.position.set(at[0], at[1], at[2])
      hoverGoal = mode === 'day' ? 1.35 : 1.75
    } else {
      hoverGoal = 0
    }
    if (immediate) hoverLight.intensity = hoverGoal
  }

  let lampOn = false
  let nightMix = 0
  let lampMix = 0
  const day = presets.day
  const night = presets.night
  const colors = [
    [ambient.color, '#e9edf2', '#8aabc9'],
    [ambient.groundColor, '#9e8c78', '#504a43'],
    [key.color, '#ffead4', '#94bad8'],
    [bounce.color, '#eaeef9', '#b0c6ee'],
  ].map(([target, from, to]) => ({
    target: target as THREE.Color, from: new THREE.Color(from), to: new THREE.Color(to),
  }))
  const dayBackground = new THREE.Color('#92887a')
  const nightBackground = new THREE.Color('#171b22')
  const background = new THREE.Color()
  scene.background = background

  function applyLevels() {
    const mix = (from: number, to: number) => THREE.MathUtils.lerp(from, to, nightMix)
    for (const color of colors) color.target.lerpColors(color.from, color.to, nightMix)
    background.lerpColors(dayBackground, nightBackground, nightMix)
    scene.environmentIntensity = mix(day.environment, night.environment)
    key.shadow.intensity = mix(.57, .48)
    m.ceiling.emissiveIntensity = mix(.13, .019)
    ambient.intensity = mix(day.ambient, night.ambient)
    key.intensity = mix(day.sun, night.sun)
    bounce.intensity = mix(day.bounce, night.bounce)
    lamp.intensity = mix(day.lamp, night.lamp) * lampMix
    gallery.intensity = mix(day.gallery, night.gallery)
    m.diffuser.emissiveIntensity = .025 + mix(1.1, 1.65) * lampMix
    m.panelLight.emissiveIntensity = mix(.19, 1.75)
    return { exposure: mix(day.exposure, night.exposure), nightMix }
  }

  function advance(delta: number, immediate: boolean) {
    const goal = mode === 'night' ? 1 : 0
    const lampGoal = Number(lampOn)
    const step = (value: number, next: number) =>
      immediate || Math.abs(value - next) < .002 ? next : THREE.MathUtils.damp(value, next, 9, delta)
    const changed = nightMix !== goal || lampMix !== lampGoal || hoverLight.intensity !== hoverGoal
    if (changed) {
      nightMix = step(nightMix, goal)
      lampMix = step(lampMix, lampGoal)
      hoverLight.intensity = immediate || Math.abs(hoverLight.intensity - hoverGoal) < .01
        ? hoverGoal : THREE.MathUtils.damp(hoverLight.intensity, hoverGoal, 14, delta)
    }
    return { ...applyLevels(), active: nightMix !== goal || lampMix !== lampGoal || hoverLight.intensity !== hoverGoal }
  }

  function setLighting(next: StudioLighting, hover = false, immediate = true) {
    if (next !== mode) lampOn = next === 'night'
    mode = next
    let texture = maps.get(mode)
    if (!texture) {
      texture = createEnvironment(mode)
      maps.set(mode, texture)
      environmentTextures.add(texture)
    }
    scene.environment = texture
    setMonitorHover(hover)
    return advance(0, immediate).exposure
  }

  function toggleLamp() {
    lampOn = !lampOn
    return lampOn
  }

  function setEnvironment(preset: StudioLighting, texture: THREE.DataTexture) {
    const previous = maps.get(preset)
    if (previous) {
      environmentTextures.delete(previous)
      previous.dispose()
    }
    maps.set(preset, texture)
    environmentTextures.add(texture)
    if (mode === preset) scene.environment = texture
  }

  return { key, setLighting, setMonitorHover, setObjectHover, setEnvironment, environmentTextures, advance, toggleLamp, lampOn: () => lampOn, nightMix: () => nightMix }
}
