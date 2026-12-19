// "Four Metres of Rain" / 四米巷的雨 — original 32-bar café trio, 4/4, ♩ = 76.
// A note is a MIDI pitch; voicings omit the root played by the double bass.
// Two voicings in a row split that bar at the third beat. No samples or timers.
const beat = 60 / 76
const keys = {
  F: [52, 57, 60, 67], F6: [50, 55, 57, 60], Ehalf: [55, 58, 62, 69],
  A7: [55, 58, 61, 64], Dm: [53, 57, 60, 64], Cm: [51, 55, 58, 62],
  F7: [51, 57, 62, 67], Bb: [50, 53, 57, 60], Bbm: [49, 55, 60, 65],
  Am: [48, 52, 55, 59], D7: [54, 60, 64, 69], Gm: [53, 58, 62, 65],
  C7: [52, 58, 62, 69], Cs: [53, 58, 62, 67], Cb9: [52, 58, 61, 67],
  Fdim: [51, 57, 60, 66], Ab7: [54, 60, 65, 70], Bbm9: [49, 53, 56, 60],
  Eb7: [49, 55, 60, 65], Ab: [48, 55, 58, 63], G: [54, 59, 62, 69]
}

// Harmony, bass notes (two or four pulses), then eight swung eighths.
// Dots in the lead are written as zero: they let the previous note breathe.
const song = [
  ['F',       [41,36],       [0,72,69,67,0,64,0,67]],
  ['Ehalf A7',[40,45],       [0,0,67,70,0,69,0,61]],
  ['Dm',      [38,45],       [65,0,64,0,0,0,0,69]],
  ['Cm F7',   [36,38,41,45], [67,0,63,0,0,65,69,72]],
  ['Bb',      [34,41],       [74,0,0,72,69,0,0,65]],
  ['Bbm',     [34,41],       [0,68,73,0,72,70,0,65]],
  ['Am D7',   [33,40,38,37], [64,0,67,71,0,69,66,0]],
  ['Gm C7',   [31,38,36,40], [67,0,0,0,0,0,0,0]],

  ['F6',      [41,33,36,41], [0,72,69,67,0,69,74,0]],
  ['Fdim',    [42,36],       [75,0,72,0,0,69,66,0]],
  ['Gm',      [43,38],       [67,0,0,69,70,0,74,0]],
  ['Cs Cb9',  [36,43,36,37], [72,0,70,0,67,65,64,0]],
  ['F',       [41,36],       [65,0,67,0,69,72,76,0]],
  ['Ab7',     [32,39],       [75,0,72,70,0,68,0,65]],
  ['Gm C7',   [31,34,36,40], [0,67,70,74,72,0,0,67]],
  ['F6',      [41,36],       [69,0,0,0,0,0,0,0]],

  ['Cm F7',   [36,43,41,33], [67,70,74,75,0,72,69,0]],
  ['Bb',      [34,38,41,45], [77,0,0,72,74,0,69,0]],
  ['Bbm9 Eb7',[34,41,39,34], [0,65,70,73,0,72,67,0]],
  ['Ab',      [32,36,39,32], [75,0,79,0,0,72,0,0]],
  ['Am D7',   [33,40,38,33], [76,0,72,71,0,69,66,0]],
  ['G',       [31,35,38,42], [67,0,71,74,76,0,74,0]],
  ['Gm',      [43,41,38,37], [0,70,74,77,0,74,69,0]],
  ['C7 Cb9',  [36,38,40,36], [70,69,0,68,67,0,64,0]],

  ['F',       [41,36],       [0,72,69,67,0,0,64,67]],
  ['Ehalf A7',[40,45],       [0,70,0,69,67,0,0,61]],
  ['Dm',      [38,45],       [65,0,64,0,0,0,0,0]],
  ['Cm F7',   [36,41],       [0,63,67,70,0,69,72,75]],
  ['Bb',      [34,41],       [74,0,0,72,69,0,0,65]],
  ['Bbm',     [34,41],       [0,0,68,73,72,70,65,0]],
  ['Gm C7',   [31,34,36,40], [62,0,65,69,67,0,64,0]],
  ['F6',      [41,36],       [65,0,0,0,0,0,0,0]]
]

const rate = 24000
const pitch = note => 440 * 2 ** ((note - 69) / 12)

// Strike a damped resonator. The recursion keeps the synthesis cost at
// startup low; all note instances share this small per-shop instrument bank.
function partial(data, hz, level, decay) {
  const r = Math.exp(-decay / rate)
  const w = 2 * Math.PI * hz / rate
  const a = 2 * r * Math.cos(w), b = r * r
  let previous = 0, current = level * Math.sin(w)
  for (let i = 0; i < data.length; i++) {
    data[i] += current
    const next = a * current - b * previous
    previous = current
    current = next
  }
}

function instruments(ctx) {
  let seed = 7127
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 2147483648 - 1
  const buffer = duration => ctx.createBuffer(1, Math.ceil(rate * duration), rate)
  function strings(note, bass) {
    const sample = buffer(bass ? 2.5 : 3.6)
    const f = pitch(note), data = sample.getChannelData(0)
    // Two slightly detuned piano strings and the fading felt/wood transient;
    // for the bass, expose a little more of the first and second overtone.
    const weights = bass ? [.68,.43,.23,.08,.065,.026] : [.59,.26,.115,.065,.017,.011,.006]
    weights.forEach((level, i) => {
      const hz = f * (i + 1) * (1 + i * i * (bass ? .00008 : .00016))
      const damping = (bass ? 2.7 : 1.38 + f / 1350) + i * (.76 + i * .14)
      partial(data, hz, level, damping)
      if (!bass) partial(data, hz * 1.0015, level * .52, damping + .38)
    })
    let rattle = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / rate
      rattle = .7 * rattle + .3 * random()
      data[i] = (data[i] + .064 * rattle * Math.exp(-t * 51)) * Math.min(1, t * (bass ? 72 : 130))
    }
    return {sample, note}
  }
  const piano = [51, 59, 67, 75].map(n => strings(n, false))
  const bass = strings(38, true)
  // A brush swish on the snare, not a steady white-noise bed.
  const sample = buffer(.75), wire = sample.getChannelData(0)
  let low = 0, high = 0
  for (let i = 0; i < wire.length; i++) {
    const noise = random()
    low += (noise - low) * .21
    high += (noise - high) * .82
    wire[i] = high - low
  }
  return {piano, bass, brush:{sample, note:60}}
}

function trio(ctx) {
  const mix = ctx.createGain()
  mix.gain.value = 0
  mix.connect(ctx.destination)
  const bank = instruments(ctx), live = new Set()
  // Small, soft early reflections from the two wood walls.
  const room = ctx.createGain()
  room.connect(mix)
  for (const [pan, seconds, level] of [[-.61,.032,.14],[.68,.058,.10],[.15,.105,.055]]) {
    const delay = ctx.createDelay(.2), bounce = ctx.createGain()
    delay.delayTime.value = seconds
    bounce.gain.value = level
    room.connect(delay).connect(bounce)
    if (ctx.createStereoPanner) {
      const side = ctx.createStereoPanner()
      side.pan.value = pan
      bounce.connect(side).connect(mix)
    } else bounce.connect(mix)
  }

  function hit(instrument, note, at, length, level, attack = .005) {
    const s = ctx.createBufferSource(), env = ctx.createGain()
    s.buffer = instrument.sample
    s.playbackRate.value = 2 ** ((note - instrument.note) / 12)
    // A buffer may start a sample before its fractional automation time.
    // Default unity gain there would turn the first brush into a pop.
    env.gain.value = 0
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(level, at + attack)
    if (instrument !== bank.brush) env.gain.setValueAtTime(level, at + length)
    env.gain.exponentialRampToValueAtTime(.00001, at + length + (instrument === bank.brush ? .04 : .17))
    s.connect(env).connect(room)
    live.add(s)
    s.onended = () => {
      live.delete(s)
      s.disconnect()
      env.disconnect()
    }
    s.start(at)
    s.stop(at + length + .18)
  }

  function bar(i, at) {
    const [harmony, roots, melody] = song[i]
    const chords = harmony.split(' ')
    const swing = j => (Math.floor(j / 2) + (j % 2 ? .613 : 0)) * beat
    const piano = (n, ...args) => hit(bank.piano[Math.min(3, Math.round((n - 51) / 8))], n, ...args)
    const style = i % 4
    const accents = [[0, 5], [1, 4], [0, 3, 6], [0, 4, 7]][style]
    const touch = i < 8 ? .88 : i < 16 ? .95 : i < 24 ? 1 : .84
    accents.forEach((j, k) => {
      if (i === 31 && k) return
      const chord = keys[chords[j < 4 || chords.length === 1 ? 0 : 1]]
      const length = k === 0 && j === 0 ? 1.45 : .53
      chord.forEach((n, voice) => {
        if (n === melody[j]) return
        piano(n, at + swing(j) + .018 + voice * .009, length, (k ? .027 : .033) * touch)
      })
    })
    roots.forEach((n, j) => hit(bank.bass, n, at + j * beat * 4 / roots.length, roots.length === 2 ? 1.21 : .61, j % 2 ? .104 : .122))
    melody.forEach((n, j) => {
      if (!n) return
      const next = melody.findIndex((v, k) => k > j && v)
      const sustain = Math.min(1.85, swing(next < 0 ? 8 : next) - swing(j) + .07)
      piano(n, at + swing(j) + (j % 2 ? .012 : .025), sustain, (j % 2 ? .061 : .082) * touch)
    })
    for (let k = 0; k < 4; k++) {
      const t = at + k * beat
      hit(bank.brush, 60 + (i + k) % 4, t, .54, .008 * touch, .14)
      if (k % 2) hit(bank.brush, 64, t + .009, .155, .028 * touch, .009)
    }
  }

  let active = false, nextAt = 0, nextBar = 0
  function listen(heard) {
    const now = ctx.currentTime
    if (active !== heard) {
      active = heard
      mix.gain.setTargetAtTime(heard ? .82 : 0, now, heard ? .18 : .095)
    }
    // Use the audio clock for note timing. The shop update is our only pump.
    // A long inactive tab or a visit to the shop next door never causes catch-up.
    if (heard && nextAt <= now + 1.5) {
      nextAt = Math.max(now + .035, nextAt)
      bar(nextBar, nextAt)
      nextAt += beat * 4
      nextBar = (nextBar + 1) % song.length
    }
  }
  function dispose() {
    mix.disconnect()
    room.disconnect()
    for (const source of live) {
      source.stop()
      source.disconnect()
    }
    live.clear()
  }
  return {listen, dispose}
}

// Start automatically on entry. Explicit silence wins over subsequent
// orders or seating; separating preference from presence retains it on reentry.
export function createJazz() {
  let ctx, session, inside = false, paused = false, finished = false
  function release() {
    session?.dispose()
    session = null
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {})
    ctx = null
  }
  function start() {
    if (finished || paused) return false
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!Audio) return false
    try {
      if (!ctx || ctx.state === 'closed') {
        release()
        ctx = new Audio()
        session = trio(ctx)
      }
      if (ctx.state !== 'running') {
        const current = ctx
        ctx.resume().catch(() => { if (ctx === current) release() })
      }
      session.listen(inside)
      return true
    } catch {
      release()
      return false
    }
  }
  function toggle() {
    if (finished) return false
    if (session && !paused) {
      paused = true
      session.listen(false)
      return false
    }
    paused = false
    return start()
  }
  function update(frame) {
    const heard = !!frame.inside && !frame.muted
    const entering = heard && !inside
    inside = heard
    if (entering && !paused) start()
    session?.listen(inside && !paused)
  }
  function dispose() {
    finished = true
    release()
  }
  return {start, toggle, update, dispose, get playing() { return !!session && !paused }}
}
