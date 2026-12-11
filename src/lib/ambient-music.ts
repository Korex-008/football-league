/**
 * Original, generated background music. Nothing is downloaded: a slow chord
 * progression (soft pads), gentle bell notes and a faint distant-crowd bed are
 * synthesised live with the Web Audio API.
 *
 * One shared engine lives at module level, so the music keeps playing while a
 * visitor moves between pages.
 */

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// Cmaj7 -> Am7 -> Fmaj7 -> G6, one chord every six seconds
const CHORDS: number[][] = [
  [48, 52, 55, 59],
  [45, 48, 52, 55],
  [41, 45, 48, 52],
  [43, 47, 50, 52],
];
// C major pentatonic, two octaves
const BELLS = [72, 74, 76, 79, 81, 84, 88];

const CHORD_SECONDS = 6;
const LOOKAHEAD = 1.2;

type AudioCtor = typeof AudioContext;

function getCtor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private timer: number | null = null;
  private nextChord = 0;
  private nextBell = 0;
  private chordIdx = 0;
  running = false;

  supported() {
    return getCtor() !== null;
  }

  private build() {
    const Ctor = getCtor();
    if (!Ctor) return false;
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const bus = ctx.createGain();
    const dry = ctx.createGain();
    dry.gain.value = 0.7;
    bus.connect(dry);
    dry.connect(master);

    // Long, soft reverb from a generated impulse
    const reverb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 3.5);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.6;
    bus.connect(reverb);
    reverb.connect(wet);
    wet.connect(master);

    // Faint distant-crowd bed: looped noise, band-passed, slowly breathing
    const noiseLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < noiseLen; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brownish noise
      nd[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 520;
    band.Q.value = 0.5;
    const crowd = ctx.createGain();
    crowd.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.02;
    lfo.connect(lfoDepth);
    lfoDepth.connect(crowd.gain);
    noise.connect(band);
    band.connect(crowd);
    crowd.connect(reverb);
    crowd.connect(master);
    noise.start();
    lfo.start();

    this.ctx = ctx;
    this.master = master;
    this.bus = bus;
    return true;
  }

  async start(): Promise<boolean> {
    if (!this.ctx && !this.build()) return false;
    const ctx = this.ctx!;
    const master = this.master!;
    try {
      await ctx.resume();
    } catch {
      return false;
    }
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0.9, t + 3);

    if (!this.running) {
      this.running = true;
      this.nextChord = t + 0.1;
      this.nextBell = t + 2.5;
      this.timer = window.setInterval(() => this.tick(), 120);
      this.tick();
    }
    return true;
  }

  stop() {
    if (!this.ctx || !this.master || !this.running) return;
    this.running = false;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 1.2);
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    window.setTimeout(() => {
      if (!this.running) void this.ctx?.suspend();
    }, 1500);
  }

  /** Called when the tab is hidden or shown again; only acts while music is on. */
  setHidden(hidden: boolean) {
    if (!this.ctx || !this.running) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private tick() {
    const ctx = this.ctx;
    if (!ctx || !this.running) return;
    const now = ctx.currentTime;
    while (this.nextChord < now + LOOKAHEAD) {
      this.playChord(this.nextChord, CHORDS[this.chordIdx % CHORDS.length]);
      this.chordIdx++;
      this.nextChord += CHORD_SECONDS;
    }
    while (this.nextBell < now + LOOKAHEAD) {
      if (Math.random() < 0.7) this.playBell(this.nextBell);
      this.nextBell += 0.9 + Math.random() * 1.4;
    }
  }

  private playChord(t: number, notes: number[]) {
    const ctx = this.ctx!;
    const bus = this.bus!;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(650, t);
    filter.frequency.linearRampToValueAtTime(1350, t + 3);
    filter.frequency.linearRampToValueAtTime(700, t + CHORD_SECONDS + 1);
    filter.connect(bus);

    const voices: Array<{ freq: number; type: OscillatorType; detune: number; level: number }> = [];
    for (const n of notes) {
      voices.push({ freq: midi(n), type: "sine", detune: -6, level: 0.045 });
      voices.push({ freq: midi(n), type: "triangle", detune: 6, level: 0.03 });
    }
    voices.push({ freq: midi(notes[0] - 12), type: "sine", detune: 0, level: 0.06 }); // soft root underneath

    for (const v of voices) {
      const osc = ctx.createOscillator();
      osc.type = v.type;
      osc.frequency.value = v.freq;
      osc.detune.value = v.detune;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v.level, t + 2.2);
      g.gain.setValueAtTime(v.level, t + CHORD_SECONDS - 1.2);
      g.gain.linearRampToValueAtTime(0.0001, t + CHORD_SECONDS + 1.4);
      osc.connect(g);
      g.connect(filter);
      osc.start(t);
      osc.stop(t + CHORD_SECONDS + 1.6);
    }
  }

  private playBell(t: number) {
    const ctx = this.ctx!;
    const bus = this.bus!;
    const freq = midi(BELLS[Math.floor(Math.random() * BELLS.length)]);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const overtone = ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.value = freq * 2.01;
    const og = ctx.createGain();
    og.gain.value = 0.22;
    overtone.connect(og);
    og.connect(g);
    osc.connect(g);

    let out: AudioNode = g;
    if (typeof ctx.createStereoPanner === "function") {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.random() * 1.2 - 0.6;
      g.connect(pan);
      out = pan;
    }
    out.connect(bus);
    osc.start(t);
    overtone.start(t);
    osc.stop(t + 3.2);
    overtone.stop(t + 3.2);
  }
}

export const ambientMusic = new AmbientEngine();
