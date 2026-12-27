import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flybySignal } from '../src/audio/flyby.ts'
import { createAudioEngine } from '../src/audio/engine.ts'
import { soundtrackRoute, soundtrackPath } from '../src/audio/soundtrack.ts'

class Parameter {
  value = 0
  targets = []
  ramps = []
  setTargetAtTime(value) { this.targets.push(value) }
  exponentialRampToValueAtTime(value, time) { this.ramps.push([value, time]) }
  cancelScheduledValues() {}
  setValueAtTime(value) { this.value = value }
  linearRampToValueAtTime(value, time) { this.ramps.push([value, time]) }
}

class Node {
  gain = new Parameter()
  frequency = new Parameter()
  pan = new Parameter()
  Q = new Parameter()
  threshold = new Parameter()
  knee = new Parameter()
  ratio = new Parameter()
  attack = new Parameter()
  release = new Parameter()
  addEventListener() {}
  connect() {}
  disconnect() {}
  start(...args) { this.started = args }
  stop() { this.stopped = true }
}

class Context {
  state = 'suspended'
  currentTime = 0
  destination = new Node()
  sampleRate = 1000
  oscillators = []
  filters = []
  gains = []
  tracks = []
  samples = Float32Array.from({ length: 2000 }, (_, index) => index / 2000)
  createGain() { const node = new Node(); this.gains.push(node); return node }
  createOscillator() { const node = new Node(); this.oscillators.push(node); return node }
  createDynamicsCompressor() { return new Node() }
  createBuffer(_channels, length) { const pcm = new Float32Array(length); return { getChannelData: () => pcm } }
  createStereoPanner() { return new Node() }
  createBiquadFilter() { const node = new Node(); this.filters.push(node); return node }
  createBufferSource() { const node = new Node(); this.tracks.push(node); return node }
  async decodeAudioData() {
    return {
      duration: 2, numberOfChannels: 1, sampleRate: 1000, length: this.samples.length,
      getChannelData: () => this.samples,
    }
  }
  async resume() { this.state = 'running' }
  async suspend() { this.state = 'suspended' }
  async close() { this.state = 'closed' }
}

const settle = () => new Promise(resolve => setImmediate(resolve))

test('release soundtrack is bundled and overrides stay same-origin', () => {
  assert.equal(soundtrackPath(undefined), soundtrackRoute)
  for (const path of ['//other.example/music.mp3', 'https://other.example/music.mp3', '/\\other.example/music.mp3']) {
    assert.equal(soundtrackPath(path), undefined)
  }
  assert.equal(soundtrackPath('/audio/kids.mp3'), '/audio/kids.mp3')
})

const listener = { x: 0, y: 2, z: 0 }
const right = { x: 1, y: 0, z: 0 }
const craft = (id, x, envelope = 1) => ({
  id, position: { x, y: 3, z: -7 }, velocity: { x: 2, y: 0, z: 0 }, envelope,
})

test('flyby signals track camera bearing, distance, radial velocity and route fading', () => {
  const left = flybySignal(craft('A', -4), listener, right)
  const rightward = flybySignal(craft('A', 4), listener, right)
  assert.ok(left.pan < 0 && left.pitch > 1)
  assert.ok(rightward.pan > 0 && rightward.pitch < 1)
  assert.ok(flybySignal(craft('A', 20), listener, right).gain < rightward.gain)
  assert.equal(flybySignal(craft('A', 4, 0), listener, right).gain, 0)
})

test('one voice per craft, glass filter and deduplicated physical presses', async t => {
  const context = new Context()
  const audio = createAudioEngine(undefined, () => context)
  t.after(() => audio.dispose())
  audio.toggleSound()
  await settle()
  const glass = context.filters[0]
  assert.equal(glass.frequency.targets.at(-1), 640)
  audio.window(true)
  assert.equal(glass.frequency.targets.at(-1), 2300)
  audio.scene(false, true)
  audio.traffic([craft('left', -6), craft('right', 4)], listener, right)
  const count = context.oscillators.length
  assert.equal(count, 3)
  audio.traffic([craft('left', -5), craft('right', 5)], listener, right)
  assert.equal(context.oscillators.length, count)
  audio.traffic()
  assert.equal(context.gains.at(-1).gain.targets.at(-1), 0)

  audio.cue('key', 'Space')
  audio.cue('key', 'Space')
  assert.equal(context.oscillators.length, count + 1)
  context.currentTime = .1
  audio.cue('key', 'KeyJ')
  assert.equal(context.oscillators.length, count + 2)
  assert.notEqual(context.oscillators.at(-1).frequency.value, context.oscillators.at(-2).frequency.value)
  audio.cue('wake')
  assert.equal(context.oscillators.length, count + 8)
})

test('consent, arrival, uninterrupted lifecycle, independent mix, hidden tab and controls', async t => {
  let requests = 0
  t.mock.method(globalThis, 'fetch', async () => {
    requests++
    return new Response(new Uint8Array([1]), { headers: { 'Content-Type': 'audio/mpeg' } })
  })
  const context = new Context()
  let creations = 0
  const audio = createAudioEngine(soundtrackRoute, () => { creations++; return context })
  t.after(() => audio.dispose())
  assert.equal(creations, 0)
  assert.equal(requests, 0)

  audio.toggleSound()
  await settle()
  assert.equal(requests, 1)
  assert.equal(context.tracks.length, 0, 'Decoded recording waits for arrival')
  audio.arrive()
  audio.arrive()
  assert.equal(context.tracks.length, 1)
  assert.deepEqual(context.gains[3].gain.ramps, [[1, 2.5]])
  const first = context.tracks[0]
  assert.equal(first.loop, true)
  assert.equal(first.loopStart, .08)
  assert.equal(first.loopEnd, 2)
  assert.ok(Math.abs(context.samples.at(-1) - context.samples[79]) < 1e-7, 'Crossfade joins to the head')
  audio.scene(false, true)
  audio.traffic([craft('near', -4), craft('other', 9)], listener, right)
  assert.ok(context.gains[2].gain.targets.at(-1) < 1)
  audio.scene(true, false)
  assert.equal(context.gains[2].gain.targets.at(-1), .7)
  audio.game(true)
  assert.ok(Math.abs(context.gains[2].gain.targets.at(-1) - .7 * .38) < 1e-9)
  assert.equal(context.tracks.length, 1, 'Game ducking preserves the current source')
  audio.game(false)
  assert.equal(context.gains[2].gain.targets.at(-1), .7)
  audio.scene(false, false)
  audio.arrive()
  assert.equal(context.tracks.length, 1, 'Scene changes and virtual power do not restart playback')
  assert.equal(first.stopped, undefined)

  context.currentTime = 1
  audio.visibility(true)
  assert.equal(audio.snapshot().position, 1)
  assert.equal(audio.snapshot().playing, false)
  assert.equal(first.stopped, true)
  audio.visibility(false)
  await settle()
  assert.equal(requests, 1)
  assert.deepEqual(context.tracks[1].started, [1, 1])

  audio.toggleSound()
  assert.equal(context.gains[1].gain.targets.at(-1), 0)
  assert.equal(context.gains[0].gain.value, 1)
  const beforeCue = context.oscillators.length
  audio.cue('mouse')
  assert.ok(context.oscillators.length > beforeCue, 'Click sounds still play while music is muted')
  audio.toggleSound()
  audio.setVolume(.32)
  assert.equal(context.gains[1].gain.targets.at(-1), .32)
  audio.toggleSound()
  assert.equal(context.gains[1].gain.targets.at(-1), 0)
  assert.equal(context.gains[0].gain.value, 1, 'Other channels remain enabled')
  audio.pause()
  audio.seek(.6)
  assert.equal(audio.snapshot().position, .6)
  assert.equal(context.tracks.filter(track => track.loop).length, 2, 'Seeking while paused stays paused')
  audio.play()
  await settle()
  assert.deepEqual(context.tracks.filter(track => track.loop)[2].started, [1, .6])
  assert.equal(creations, 1)
})

test('no file, an HTML fallback or a failed decode creates no playback', async t => {
  const context = new Context()
  const audio = createAudioEngine(soundtrackRoute, () => context)
  t.after(() => audio.dispose())
  audio.arrive()
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 404 }))
  audio.play()
  await settle()
  assert.equal(audio.snapshot().status, 'unavailable')
  fetch.mock.mockImplementation(async () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }))
  audio.play()
  await settle()
  assert.equal(audio.snapshot().status, 'unavailable')
  fetch.mock.mockImplementation(async () => new Response('broken', { headers: { 'Content-Type': 'audio/mpeg' } }))
  t.mock.method(context, 'decodeAudioData', async () => { throw new Error('Invalid audio') })
  audio.play()
  await settle()
  assert.equal(audio.snapshot().requested, false)
  assert.equal(context.tracks.length, 0)
})

test('preload caches soundtrack bytes without decoding or creating an audio context before consent', async t => {
  let requests = 0
  let contexts = 0
  let offlineContexts = 0
  const offlineDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'OfflineAudioContext')
  Object.defineProperty(globalThis, 'OfflineAudioContext', {
    configurable: true,
    value: class {
      constructor() { offlineContexts++ }
    },
  })
  t.after(() => {
    if (offlineDescriptor) Object.defineProperty(globalThis, 'OfflineAudioContext', offlineDescriptor)
    else delete globalThis.OfflineAudioContext
  })
  t.mock.method(globalThis, 'fetch', async () => {
    requests++
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'audio/mpeg' } })
  })
  const context = new Context()
  const decode = t.mock.method(context, 'decodeAudioData')
  const audio = createAudioEngine(soundtrackRoute, () => { contexts++; return context })
  t.after(() => audio.dispose())
  await audio.preload()
  assert.equal(requests, 1)
  assert.equal(contexts, 0)
  assert.equal(offlineContexts, 0)
  assert.equal(decode.mock.callCount(), 0)
  assert.equal(audio.snapshot().status, 'ready')
  audio.arrive()
  assert.equal(contexts, 0)
  audio.play()
  await settle()
  assert.equal(requests, 1)
  assert.equal(contexts, 1)
  assert.equal(offlineContexts, 0)
  assert.equal(decode.mock.callCount(), 1)
  assert.equal(audio.snapshot().playing, true)
  assert.equal(context.tracks.length, 1)
})
