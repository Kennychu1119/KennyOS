export type Position = { x: number; y: number; z: number }
export type Emitter = { id: string; position: Position; velocity: Position; envelope: number }
export type Flyby = { gain: number; pan: number; pitch: number }

export function flybySignal(emitter: Emitter, listener: Position, right: Position): Flyby {
  const x = emitter.position.x - listener.x
  const y = emitter.position.y - listener.y
  const z = emitter.position.z - listener.z
  const distance = Math.max(.1, Math.hypot(x, y, z))
  const radialSpeed = (x * emitter.velocity.x + y * emitter.velocity.y + z * emitter.velocity.z) / distance
  // The scene uses compact, authored flight paths. Slightly magnify the change in pitch.
  return {
    gain: emitter.envelope * Math.min(1, 130 / (distance * distance)) * Math.max(0, 1 - (distance / 38) ** 2),
    pan: Math.max(-.83, Math.min(.83, (x * right.x + y * right.y + z * right.z) / distance * 1.35)),
    pitch: Math.max(.954, Math.min(1.046, 1 - radialSpeed / 68)),
  }
}
