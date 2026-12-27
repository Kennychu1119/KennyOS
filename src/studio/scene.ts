import * as THREE from 'three'
import type { ReportBoot } from '../boot/useBoot'
import { createStudioAssets } from './assets'
import { createContactShadows } from './contact'
import { createExterior } from './exterior'
import { createGitHubBeacon } from './githubBeacon'
import { createSkyriftExhibit } from './skyrift'
import { createLighting } from './lighting'
import type { StudioLighting } from './lighting'
import { createMaterials } from './materials'
import { createModeling } from './modeling'
import { createStudioObjects } from './objects'
import { createRoom } from './room'
import { createWorkstation } from './workstation'

export function createStudioScene() {
  const scene = new THREE.Scene()
  const model = createModeling()
  const materials = createMaterials()
  const exterior = createExterior(scene, model)
  const { glazing, artworkFrame, gallery, loadArtwork, loadGallery } = createRoom(scene, model, materials)
  const { screen, monitor, lamp, keyboard, keyGroups, powerLight } = createWorkstation(scene, model, materials)
  const { prism, prismFallback, atlas, optics, car, carModel, carMarker } = createStudioObjects(scene, model, materials)
  const { beacon, setBeaconFocus } = createGitHubBeacon(scene, model, materials)
  const { exhibit, drone } = createSkyriftExhibit(scene, model, materials)
  createContactShadows(scene, model)
  const lighting = createLighting(scene, materials)
  const assets = createStudioAssets(prism, prismFallback, materials.wood, lighting.setEnvironment)
  let currentMode: StudioLighting = 'day'
  const artworkLifetime = new AbortController()

  function setLighting(mode: StudioLighting, hover = false, immediate = true) {
    currentMode = mode
    void assets.requestEnvironment(mode)
    const exposure = lighting.setLighting(mode, hover, immediate)
    exterior.setNight(lighting.nightMix())
    return exposure
  }

  function animateLighting(delta: number, immediate: boolean) {
    const levels = lighting.advance(delta, immediate)
    exterior.setNight(levels.nightMix)
    return levels
  }

  function loadAssets(onChange: () => void, onProgress: ReportBoot) {
    return Promise.all([
      assets.start(currentMode, onChange, onProgress),
      loadArtwork(onChange, artworkLifetime.signal),
      loadGallery(onChange, artworkLifetime.signal),
    ]).then(() => undefined)
  }

  return {
    scene, screen, monitor, glazing, powerLight, setLighting, animateLighting, moveExteriorTraffic: exterior.moveTraffic, loadAssets, cancelAssets: () => { artworkLifetime.abort(); assets.dispose() },
    roots: { monitor: [screen, monitor], lamp: [lamp], keyboard: [keyboard], prism: [prism], pitwall: [car], atlas: [atlas], window: [glazing], artwork: [artworkFrame], gallery: [gallery], github: [beacon], skyrift: [exhibit] },
    drone,
    setBeaconFocus,
    prism, atlas, optics, carModel, carMarker, keyGroups,
    toggleLamp: lighting.toggleLamp, lampOn: lighting.lampOn,
    key: lighting.key, setMonitorHover: lighting.setMonitorHover, setObjectHover: lighting.setObjectHover,
    assetTextures: () => [...exterior.textures, ...lighting.environmentTextures],
  }
}
