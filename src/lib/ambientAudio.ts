export type AmbientMode = 'off' | 'rain' | 'warm' | 'ocean';

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  private lfo: OscillatorNode | null = null;
  private mode: AmbientMode = 'off';

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMode(mode: AmbientMode, volume: number): void {
    this.mode = mode;
    if (mode === 'off') {
      this.stop();
      return;
    }
    const ctx = this.ensureContext();
    this.stopNodesOnly();

    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);

    // Build smooth filtered noise buffers suited to each texture
    if (mode === 'warm' || mode === 'ocean') {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.6;
      }
    } else {
      // Soft pink-ish rain texture
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        output[i] = (b0 + b1 + b2 + white * 0.02) * 1.4;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.value = mode === 'rain' ? 950 : mode === 'ocean' ? 380 : 260;
    filter.Q.value = mode === 'rain' ? 0.65 : 0.7;

    const gain = ctx.createGain();
    const targetGain = Math.max(0.001, Math.min(0.45, volume * 0.35));
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(targetGain, ctx.currentTime + 0.9);

    if (mode === 'ocean') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.lfo = lfo;
    }

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.source = source;
    this.filter = filter;
    this.gain = gain;
  }

  public setVolume(volume: number): void {
    if (!this.ctx || !this.gain || this.mode === 'off') return;
    const targetGain = Math.max(0.0001, Math.min(0.45, volume * 0.35));
    this.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
  }

  public playGentleChime(frequency = 396): void {
    try {
      const ctx = this.ensureContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.9);
    } catch {
      // Ignore audio errors when autoplay is blocked
    }
  }

  private stopNodesOnly(): void {
    try {
      this.source?.stop();
    } catch {
      // already stopped
    }
    try {
      this.lfo?.stop();
    } catch {
      // already stopped
    }
    this.source?.disconnect();
    this.filter?.disconnect();
    this.gain?.disconnect();
    this.lfo?.disconnect();
    this.source = null;
    this.filter = null;
    this.gain = null;
    this.lfo = null;
  }

  public stop(): void {
    if (!this.ctx || !this.gain) {
      this.stopNodesOnly();
      return;
    }
    const oldGain = this.gain;
    const oldSource = this.source;
    const oldLfo = this.lfo;
    oldGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    this.source = null;
    this.filter = null;
    this.gain = null;
    this.lfo = null;
    window.setTimeout(() => {
      try {
        oldSource?.stop();
        oldLfo?.stop();
      } catch {
        // ignore
      }
      oldSource?.disconnect();
      oldGain.disconnect();
      oldLfo?.disconnect();
    }, 350);
  }
}

export const ambientEngine = new AmbientSoundEngine();
