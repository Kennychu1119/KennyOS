import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { screenCenter, screenSize } from './workstation'

import type { InspectionId } from './interactionTypes'

export type CameraState = 'arriving' | 'studio' | 'approaching' | 'monitor' | 'to-inspection' | 'inspection' | 'returning'
export type Pose = { position: Vector3; target: Vector3 }

export function studioPose(aspect: number): Pose {
  const compact = MathUtils.clamp((1.55 - aspect) / .64, 0, 1)
  const portrait = MathUtils.clamp((.75 - aspect) / .3, 0, 1)
  return {
    position: new Vector3(4.22 - 1.89 * compact, 2.90, 6.86 + .99 * compact),
    target: new Vector3(.49 + .22 * compact, 1.61 + .10 * compact - .52 * portrait, -.46),
  }
}

const inspectionFraming: Record<InspectionId, { from: [number, number, number]; at: [number, number, number] }> = {
  prism: { from: [3.58, 1.89, 2.20], at: [2.64, 1.65, .55] },
  pitwall: { from: [4.17, 2.26, .36], at: [3.41, 1.85, -1.45] },
  skyrift: { from: [1.04, 3.55, -.40], at: [1.49, 3.00, -1.83] },
  atlas: { from: [-2.46, 1.94, .70], at: [-2.18, 1.65, -1.50] },
  lamp: { from: [-1.47, 1.92, 1.78], at: [-.69, 1.60, .02] },
  keyboard: { from: [1.04, 2.27, 1.48], at: [.91, 1.23, .68] },
  window: { from: [-2.34, 2.20, -.06], at: [-2.18, 2.23, -2.48] },
  gallery: { from: [-3.99, 2.62, -1.31], at: [-5.79, 2.57, -1.31] },
  artwork: { from: [2.63, 2.77, -.24], at: [2.63, 2.77, -2.279] },
  github: { from: [-3.82, 1.58, .20], at: [-4.65, .87, -1.64] },
}

export function inspectionPose(id: InspectionId, aspect: number): Pose {
  const framing = inspectionFraming[id]
  const target = new Vector3(...framing.at)
  const position = new Vector3(...framing.from)
  const portrait = MathUtils.clamp((.75 - aspect) / .3, 0, 1)
  const scale = id === 'gallery' ? Math.max(1, 1.02 / aspect) : id === 'artwork' ? Math.max(1, .78 / aspect) : 1 + .25 * MathUtils.clamp((1.45 - aspect) / .64, 0, 1)
  const portraitScale = portrait > 0 && id !== 'gallery' && id !== 'artwork'
    ? Math.min(1.56, Math.max(scale, .70 / aspect))
    : scale
  const framingScale = id === 'keyboard' ? Math.max(scale, .65 / aspect)
    : id === 'skyrift' ? MathUtils.clamp(1.04 / aspect, 1, 1.27) : portraitScale
  if (portrait > 0 && id !== 'gallery' && id !== 'artwork') {
    target.y -= (id === 'keyboard' ? .14 : .18) * portrait
  }
  position.sub(target).multiplyScalar(framingScale).add(target)
  return { position, target }
}

export function explorePose(aspect: number, yaw: number, pitch: number): Pose {
  const pose = studioPose(aspect)
  const arm = pose.position.sub(pose.target)
  const distance = Math.hypot(arm.x, arm.z)
  const overviewYaw = Math.atan2(arm.x, arm.z)
  // Keep the camera inside the studio walls at every aspect ratio.
  const rightWallYaw = Math.asin(MathUtils.clamp((4.72 - pose.target.x) / distance, -1, 1))
  const leftWallYaw = Math.asin(MathUtils.clamp((-5.72 - pose.target.x) / distance, -1, 1))
  const angle = MathUtils.clamp(overviewYaw + yaw, leftWallYaw, rightWallYaw)
  arm.set(Math.sin(angle) * distance, arm.y + pitch, Math.cos(angle) * distance)
  pose.position.add(pose.target)
  return pose
}

export function monitorPose(camera: PerspectiveCamera, height: number): Pose {
  const halfFov = Math.tan(MathUtils.degToRad(camera.fov / 2))
  const distance = Math.max(
    screenSize.height / (MathUtils.clamp(1 - 102 / height, .35, .78) * 2 * halfFov),
    screenSize.width / (.86 * 2 * halfFov * camera.aspect),
  )
  return {
    position: screenCenter.clone().add(new Vector3(0, 0, distance)),
    target: screenCenter.clone(),
  }
}

export function alignDesktop(layer: HTMLElement, camera: PerspectiveCamera, width: number, height: number) {
  const topLeft = screenCenter.clone().add(new Vector3(-screenSize.width / 2, screenSize.height / 2, 0)).project(camera)
  const bottomRight = screenCenter.clone().add(new Vector3(screenSize.width / 2, -screenSize.height / 2, 0)).project(camera)
  Object.assign(layer.style, {
    left: `${(topLeft.x + 1) * width / 2}px`,
    top: `${(1 - topLeft.y) * height / 2}px`,
    width: `${(bottomRight.x - topLeft.x) * width / 2}px`,
    height: `${(topLeft.y - bottomRight.y) * height / 2}px`,
  })
}
