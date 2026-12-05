// Procedural WebAudio Deep-Space Gravitational Soundscape
// Generates an organic Hans-Zimmer-inspired dark harmonic drone + sub-bass rumble
// that reacts in real time to black hole mass, Kerr spin, and horizon proximity.

export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.subOsc = null;
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneOsc3 = null;
    this.filter = null;
    this.noiseGain = null;
  }

  toggle() {
    if (!this.ctx) {
      this._init();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.34 : 0.0, now, 0.35);
    return this.enabled;
  }

  _init() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Warm dark lowpass filter for cinematic space acoustics
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 2.4;
    filter.connect(master);
    this.filter = filter;

    // 1. Sub-bass gravitational pulse (36 Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 36;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    subOsc.connect(subGain);
    subGain.connect(master);
    subOsc.start();
    this.subOsc = subOsc;

    // 2. Dark detuned cathedral organ-like harmonic triad (D1 / A1 / D2)
    const makeDrone = (freq, type, gainVal) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    };

    this.droneOsc1 = makeDrone(55.0, 'sawtooth', 0.16);
    this.droneOsc2 = makeDrone(82.41, 'triangle', 0.14);
    this.droneOsc3 = makeDrone(110.25, 'sawtooth', 0.09);

    // 3. Slow LFO breathing modulation on filter cutoff
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 48;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // 4. Filtered relativistic plasma wind (brownian/pinkish noise)
    const bufferSize = ctx.sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = output[i];
      output[i] *= 2.4;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 260;
    noiseFilter.Q.value = 1.1;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.12;
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(master);
    noise.start();
    this.noiseGain = noiseGain;
  }

  update(state, camDist) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Heavier mass -> deeper gravitational resonance pitch
    const massPitch = 1.0 / Math.pow(Math.max(0.4, state.mass), 0.35);
    const rs = 2.0 * state.mass;
    const proximity = Math.max(0, Math.min(1, 1.0 - (camDist - rs * 2.4) / 28.0));

    this.subOsc.frequency.setTargetAtTime(32 * massPitch + proximity * 12, now, 0.25);
    this.droneOsc1.frequency.setTargetAtTime(55.0 * massPitch, now, 0.25);
    this.droneOsc2.frequency.setTargetAtTime(82.41 * massPitch * (1.0 + 0.03 * state.spin), now, 0.25);
    this.droneOsc3.frequency.setTargetAtTime(110.2 * massPitch * (1.0 + 0.05 * proximity), now, 0.25);

    // Filter opens slightly with hotter accretion disk, jets, and close proximity
    const cutoff = 125 + proximity * 260 + state.diskDensity * 75 + state.jetIntensity * 90;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.25);

    const windVol = 0.05 + state.diskDensity * 0.07 + state.jetIntensity * 0.09 + proximity * 0.08;
    this.noiseGain.gain.setTargetAtTime(Math.min(0.32, windVol), now, 0.25);
  }
}
