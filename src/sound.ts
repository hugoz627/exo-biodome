export class Ambience {
  private ctx?: AudioContext
  private master?: GainNode
  private filter?: BiquadFilterNode
  private wind?: GainNode
  private nextSpore = 0
  muted = false
  volume = 0.32

  start() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      const bus = (this.master = c.createGain())
      bus.connect(c.destination)
      bus.gain.value = 0
      this.level()
      for (const frequency of [47, 48.2, 94.1]) {
        const osc = c.createOscillator(),
          gain = c.createGain()
        osc.frequency.value = frequency
        gain.gain.value = 0.072
        osc.connect(gain).connect(bus)
        osc.start()
      }
      const source = c.createBufferSource()
      source.buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
      const data = source.buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.filter = c.createBiquadFilter()
      this.filter.type = 'bandpass'
      this.wind = c.createGain()
      this.wind.gain.value = 0
      source.connect(this.filter).connect(this.wind).connect(bus)
      source.loop = true
      source.start()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }
  level() {
    if (this.ctx)
      this.master?.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.038)
  }
  update(weather: number) {
    const c = this.ctx
    if (!c || !this.filter || !this.wind || c.state !== 'running') return
    const t = c.currentTime
    this.filter.frequency.setTargetAtTime(
      (weather === 1 ? 630 : 210) + Math.sin(t * 0.74) * 110,
      t,
      0.28,
    )
    this.wind.gain.setTargetAtTime(weather === 1 ? 0.72 : 0.14, t, 0.43)
    if (weather === 2 && t > this.nextSpore) {
      this.nextSpore = t + Math.random() * 0.34 + 0.08
      this.play('spore', Math.random() * 2 - 1)
    }
  }
  play(kind: 'scan' | 'pulse' | 'switch' | 'spore', pan = 0) {
    if (!this.ctx || !this.master || this.muted) return
    const c = this.ctx,
      t = c.currentTime
    const osc = c.createOscillator(),
      gain = c.createGain(),
      space = c.createStereoPanner()
    const [a, b, len, amp] = {
      scan: [353, 1350, 0.56, 0.13],
      pulse: [207, 34, 1.68, 0.48],
      switch: [730, 540, 0.14, 0.065],
      spore: [2000 + Math.random() * 750, 1056, 0.29, 0.036],
    }[kind]
    osc.frequency.setValueAtTime(a, t)
    osc.frequency.exponentialRampToValueAtTime(b, t + len)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(amp, t + 0.028)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    space.pan.value = pan
    osc.connect(gain).connect(space).connect(this.master)
    osc.start()
    osc.stop(t + len)
  }
}
