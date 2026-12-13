export type Effect = 'mouse' | 'key' | 'lamp' | 'window-open' | 'window-close' | 'prism-apart' | 'prism-together'
  | 'startup' | 'sleep' | 'wake' | 'shutdown'

const systemNotes = {
  startup: [392, 494, 587, 784],
  sleep: [523, 392],
  wake: [440, 587, 659],
  shutdown: [494, 370, 294],
} as const

export function createEffects(ctx: AudioContext, interaction: AudioNode, system: AudioNode) {
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .4), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 117
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    samples[i] = (seed / 4294967296) * 2 - 1
  }
  let lastPhysical = -Infinity
  let variation = 0

  function voice(input: OscillatorNode | AudioBufferSourceNode, output: AudioNode, at: number, duration: number, peak: number, attack: number) {
    const envelope = ctx.createGain()
    envelope.gain.value = .0001
    envelope.gain.setValueAtTime(.0001, at)
    envelope.gain.exponentialRampToValueAtTime(peak, at + attack)
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration)
    input.connect(envelope)
    envelope.connect(output)
    input.onended = () => { input.disconnect(); envelope.disconnect() }
    input.start(at)
    input.stop(at + duration + .005)
  }

  function tone(output: AudioNode, at: number, hz: number, endHz: number, duration: number, level: number, type: OscillatorType = 'sine') {
    const oscillator = ctx.createOscillator()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(hz, at)
    oscillator.frequency.exponentialRampToValueAtTime(endHz, at + duration)
    voice(oscillator, output, at, duration, level, Math.min(.018, duration * .20))
  }

  function contact(at: number, frequency: number, duration: number, level: number) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = frequency
    band.Q.value = .72
    band.connect(interaction)
    voice(source, band, at, duration, level, Math.min(.021, duration * .13))
    source.addEventListener('ended', () => band.disconnect())
  }

  return (effect: Effect, key = '') => {
    const now = ctx.currentTime
    if (effect === 'startup' || effect === 'sleep' || effect === 'wake' || effect === 'shutdown') {
      systemNotes[effect].forEach((hz, index) => {
        const at = now + index * (effect === 'shutdown' ? .095 : .077)
        tone(system, at, hz, hz, .21, .15)
        tone(system, at, hz * 2, hz * 2, .12, .024)
      })
      return
    }

    if (now - lastPhysical < .033) return
    lastPhysical = now
    variation = (variation + 1) % 7
    const shift = (variation - 3) * 52
    switch (effect) {
      case 'mouse':
        contact(now, 2900 + shift, .024, .33)
        tone(interaction, now, 1050, 520, .032, .14, 'triangle')
        break
      case 'key': {
        const heavy = ['Space', 'Enter', 'Backspace', 'ShiftLeft', 'ShiftRight'].includes(key)
        const material = (key.charCodeAt(key.length - 1) || 0) % 9 * 41
        contact(now, (heavy ? 1420 : 2120) + shift + material, .034, heavy ? .43 : .35)
        contact(now + .014, heavy ? 950 : 1640, .029, .14)
        tone(interaction, now, heavy ? 491 : 760, heavy ? 270 : 410, .04, .15, 'triangle')
        break
      }
      case 'lamp':
        contact(now, 1850, .043, .47)
        tone(interaction, now, 850, 440, .06, .18, 'triangle')
        break
      case 'window-open':
      case 'window-close': {
        const opening = effect === 'window-open'
        contact(now, 1350, .27, .17)
        contact(now + (opening ? .024 : .25), 2350, .047, .40)
        tone(interaction, now, opening ? 385 : 490, opening ? 490 : 340, .24, .065, 'triangle')
        break
      }
      case 'prism-apart':
      case 'prism-together': {
        const apart = effect === 'prism-apart'
        const partials = apart ? [660, 920, 1190] : [1190, 920, 660]
        partials.forEach((hz, index) => {
          const at = now + index * .065
          contact(at, 2350 + index * 330, .036, .27)
          tone(interaction, at, hz, hz * .98, .18, .15)
        })
      }
    }
  }
}
