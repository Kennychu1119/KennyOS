import { createEffects } from './effects.ts'
import type { Effect } from './effects.ts'
import { flybySignal } from './flyby.ts'
import type { Emitter, Position } from './flyby.ts'

type Status = 'idle' | 'loading' | 'ready' | 'unavailable'
type Snapshot = {
  enabled: boolean; musicMuted: boolean; volume: number
  status: Status; requested: boolean; playing: boolean; position: number; duration: number
}

type Mixer = ReturnType<typeof createMixer>
const defaultVolume = .42
const desktopLevel = .7
const minimumDuck = .83

function smooth(param: AudioParam, value: number, ctx: AudioContext, seconds = .08) {
  param.setTargetAtTime(value, ctx.currentTime, seconds)
}

function gain(ctx: AudioContext, level: number, output: AudioNode) {
  const bus = ctx.createGain()
  bus.gain.value = level
  bus.connect(output)
  return bus
}

function createMixer(ctx: AudioContext) {
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -1.5
  limiter.knee.value = 0
  limiter.ratio.value = 16
  limiter.attack.value = .003
  limiter.release.value = .09
  limiter.connect(ctx.destination)
  const master = gain(ctx, 1, limiter)
  const volume = gain(ctx, defaultVolume, master)
  const mix = gain(ctx, 1, volume)
  const fade = gain(ctx, 0, mix)
  const interaction = gain(ctx, .30, master)
  const system = gain(ctx, .35, master)
  const environment = gain(ctx, 0, master)
  const spatial = gain(ctx, .13, master)
  const glass = ctx.createBiquadFilter()
  glass.type = 'lowpass'
  glass.frequency.value = 640
  glass.Q.value = .58
  glass.connect(spatial)
  const highpass = ctx.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 108
  highpass.connect(glass)
  // Quiet room tone and a separate flyby voice. Both are silent outside the studio.
  const room = ctx.createOscillator()
  room.frequency.value = 112
  room.connect(environment)
  room.start()
  const effects = createEffects(ctx, interaction, system)
  const craft = new Map<string, { level: GainNode; pan: StereoPannerNode; engine: OscillatorNode; base: number; active: boolean }>()
  function flybys(emitters: readonly Emitter[], listener: Position, right: Position) {
    let strongest = 0
    for (const emitter of emitters) {
      const signal = flybySignal(emitter, listener, right)
      let voice = craft.get(emitter.id)
      if (!voice && signal.gain > .002) {
        const level = gain(ctx, 0, highpass)
        const pan = ctx.createStereoPanner()
        const engine = ctx.createOscillator()
        const base = 142 + (craft.size % 5) * 13
        engine.type = 'triangle'
        engine.frequency.value = base
        engine.connect(pan)
        pan.connect(level)
        engine.start()
        voice = { level, pan, engine, base, active: false }
        craft.set(emitter.id, voice)
      }
      if (!voice || (!voice.active && signal.gain <= .002)) continue
      voice.active = signal.gain > .002
      smooth(voice.level.gain, voice.active ? signal.gain * .66 : 0, ctx, voice.active ? .10 : .24)
      if (!voice.active) continue
      strongest = Math.max(strongest, signal.gain)
      smooth(voice.pan.pan, signal.pan, ctx, .10)
      smooth(voice.engine.frequency, voice.base * signal.pitch, ctx, .13)
    }
    return strongest
  }

  function silenceFlybys() {
    for (const voice of craft.values()) {
      if (!voice.active) continue
      voice.active = false
      smooth(voice.level.gain, 0, ctx, .24)
    }
  }

  return { volume, mix, fade, environment, glass, effects, flybys, silenceFlybys }
}

function prepareLoop(buffer: AudioBuffer) {
  // Blend the end into the head, then wrap just past the blended head.
  const frames = Math.min(Math.floor(buffer.sampleRate * .08), Math.floor(buffer.length / 4))
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < frames; i++) {
      const index = buffer.length - frames + i
      const mix = .5 - .5 * Math.cos(Math.PI * i / Math.max(1, frames - 1))
      samples[index] = samples[index] * (1 - mix) + samples[i] * mix
    }
  }
  return frames / buffer.sampleRate
}

export function createAudioEngine(url: string | undefined, createContext = () => new AudioContext()) {
  const initial: Snapshot = {
    enabled: false, musicMuted: false, volume: defaultVolume,
    status: url ? 'idle' : 'unavailable', requested: false, playing: false, position: 0, duration: 0,
  }
  let current = initial
  let ctx: AudioContext | undefined
  let mixer: Mixer | undefined
  let source: AudioBufferSourceNode | undefined
  let track: AudioBuffer | undefined
  let preloadedBytes: ArrayBuffer | undefined
  let preloading: Promise<void> | undefined
  let loading: AbortController | undefined
  let progress: ReturnType<typeof setInterval> | undefined
  let startedAt = 0
  let offset = 0
  let wrapAt = 0
  let hidden = false
  let arrived = false
  let firstPlay = true
  let desktop = false
  let room = false
  let flyby = 0
  let windowOpen = false
  const listeners = new Set<() => void>()

  function update(patch: Partial<Snapshot>) {
    current = { ...current, ...patch }
    for (const listener of listeners) listener()
  }

  function position() {
    const elapsed = source && ctx ? ctx.currentTime - startedAt : 0
    const time = offset + elapsed
    const duration = track?.duration ?? 0
    return duration && time >= duration ? wrapAt + (time - duration) % (duration - wrapAt) : time
  }

  function stop() {
    if (!source) return
    offset = position()
    source.stop()
    source.disconnect()
    source = undefined
    clearInterval(progress)
    update({ position: offset, playing: false })
  }

  function reconcile() {
    if (!arrived || hidden || !current.requested || !track || ctx?.state !== 'running' || !mixer) {
      stop()
      return
    }
    if (source) return
    const player = ctx.createBufferSource()
    player.buffer = track
    player.loop = true
    player.loopStart = wrapAt
    player.loopEnd = track.duration
    player.connect(mixer.fade)
    const now = ctx.currentTime
    mixer.fade.gain.cancelScheduledValues(now)
    mixer.fade.gain.setValueAtTime(0, now)
    mixer.fade.gain.linearRampToValueAtTime(1, now + (firstPlay ? 2.5 : .16))
    firstPlay = false
    startedAt = now
    source = player
    player.start(now, offset)
    progress = setInterval(() => update({ position: position() }), 250)
    update({ playing: true, position: offset })
  }

  function fieldLevels() {
    if (!ctx || !mixer) return
    smooth(mixer.mix.gain, (desktop ? desktopLevel : 1) * (1 - flyby * (1 - minimumDuck)), ctx, .15)

  }

  function levels() {
    if (!ctx || !mixer) return
    smooth(mixer.volume.gain, current.musicMuted ? 0 : current.volume, ctx)
    smooth(mixer.environment.gain, room ? .009 : 0, ctx, .20)
    smooth(mixer.glass.frequency, windowOpen ? 2300 : 640, ctx, .20)
    fieldLevels()
  }

  function preload() {
    if (track || preloadedBytes || !url) return Promise.resolve()
    if (preloading) return preloading
    const request = new AbortController()
    loading = request
    update({ status: 'loading' })
    preloading = (async () => {
      try {
        const response = await fetch(url, { signal: request.signal })
        if (!response.ok || !response.headers.get('Content-Type')?.toLowerCase().startsWith('audio/')) {
          throw new Error('Soundtrack is unavailable')
        }
        const bytes = await response.arrayBuffer()
        if (request.signal.aborted) return
        preloadedBytes = bytes
        // Decode ahead of the user gesture when OfflineAudioContext is available so playback starts immediately on tap.
        if (typeof OfflineAudioContext !== 'undefined') {
          try {
            const decoder = new OfflineAudioContext(2, 1, 44_100)
            const buffer = await decoder.decodeAudioData(bytes.slice(0))
            if (request.signal.aborted) return
            wrapAt = prepareLoop(buffer)
            track = buffer
            preloadedBytes = undefined
            update({ status: 'ready', duration: buffer.duration })
            reconcile()
            return
          } catch {
            // Fall back to decoding with the live AudioContext upon unlock.
          }
        }
        update({ status: 'ready' })
      } catch {
        if (!request.signal.aborted) update({ status: 'unavailable', requested: false })
      } finally {
        if (loading === request) loading = undefined
        preloading = undefined
      }
    })()
    return preloading
  }

  async function load(audio: AudioContext) {
    if (track || !url) return
    if (preloading) await preloading
    if (track) { reconcile(); return }
    if (loading) return
    const request = new AbortController()
    loading = request
    update({ status: 'loading' })
    try {
      let bytes = preloadedBytes
      preloadedBytes = undefined
      if (!bytes) {
        const response = await fetch(url, { signal: request.signal })
        if (!response.ok || !response.headers.get('Content-Type')?.toLowerCase().startsWith('audio/')) {
          throw new Error('Soundtrack is unavailable')
        }
        bytes = await response.arrayBuffer()
      }
      const buffer = await audio.decodeAudioData(bytes)
      if (request.signal.aborted) return
      wrapAt = prepareLoop(buffer)
      track = buffer
      update({ status: 'ready', duration: buffer.duration })
      reconcile()
    } catch {
      if (!request.signal.aborted) update({ status: 'unavailable', requested: false })
    } finally {
      if (loading === request) loading = undefined
    }
  }

  function unlock() {
    try {
      const audio = ctx ?? createContext()
      if (!ctx) {
        mixer = createMixer(audio)
        ctx = audio
      }
      // Call resume directly in the consent event so mobile browsers can unlock it.
      const resume = audio.state === 'running' ? Promise.resolve() : audio.resume()
      return resume.then(() => {
        if (ctx !== audio) return
        if (hidden) { void audio.suspend().catch(() => {}); return }
        levels()
        if (audio.state !== 'running') {
          update({ requested: false })
          return
        }
        if (current.requested) void load(audio)
        reconcile()
      }).catch(() => { if (ctx === audio) update({ requested: false }) })
    } catch {
      update({ status: 'unavailable', requested: false })
    }
  }

  function play() {
    update({ enabled: true, requested: !!url })
    void unlock()
  }

  function toggleSound() {
    if (!current.enabled || !ctx) {
      play()
    } else {
      update({ musicMuted: !current.musicMuted })
      levels()
      if (!current.musicMuted && ctx.state !== 'running') void unlock()
    }
  }

  function cue(effect: Effect, key?: string) {
    if (ctx?.state === 'running' && !hidden) mixer?.effects(effect, key)
  }

  function stopOrResumeVisibility(isHidden: boolean) {
    hidden = isHidden
    if (hidden) {
      mixer?.silenceFlybys()
      flyby = 0
      fieldLevels()
      stop()
      void ctx?.suspend().catch(() => {})
      return
    }
    if (ctx) void unlock()
  }

  return {
    snapshot: () => current,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    toggleSound, play, preload, cue,
    pause() { update({ requested: false }); stop() },
    setVolume(value: number) {
      if (!Number.isFinite(value)) return
      update({ volume: Math.max(0, Math.min(1, value)) })
      levels()
    },
    seek(value: number) {
      if (!track || !Number.isFinite(value)) return
      stop()
      offset = Math.max(0, Math.min(track.duration - .001, value))
      update({ position: offset })
      reconcile()
    },
    arrive() { arrived = true; reconcile() },
    scene(inDesktop: boolean, inRoom: boolean) {
      if (desktop === inDesktop && room === inRoom) return
      desktop = inDesktop
      room = inRoom
      if (!room) {
        flyby = 0
        mixer?.silenceFlybys()
      }
      levels()
    },
    traffic(emitters?: readonly Emitter[], listener?: Position, right?: Position) {
      if (!room || hidden || !mixer || ctx?.state !== 'running') return
      const previous = flyby
      if (emitters && listener && right) flyby = mixer.flybys(emitters, listener, right)
      else { mixer.silenceFlybys(); flyby = 0 }
      if (Math.abs(previous - flyby) > .0005 || (!flyby && previous)) fieldLevels()
    },
    window(open: boolean) {
      windowOpen = open
      levels()
    },
    visibility: stopOrResumeVisibility,
    dispose() {
      loading?.abort()
      loading = undefined
      preloadedBytes = undefined
      preloading = undefined
      stop()
      void ctx?.close().catch(() => {})
      ctx = mixer = track = undefined
      current = initial
      firstPlay = true
      arrived = false
      offset = 0
      wrapAt = 0
      listeners.clear()
    },
  }
}

export type AudioEngine = ReturnType<typeof createAudioEngine>
