import type { CompParams, EffectId, EffectParams, EQParams } from '../types';

type SpectrumCb = (bins: Float32Array) => void;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private clipUrl: string | null = null;

  // Graph: source -> [bypass branch | effect branch] -> analyser -> destination
  private source: AudioBufferSourceNode | null = null;
  private bypassGain: GainNode | null = null;
  private effectGain: GainNode | null = null;
  private effectNode: BiquadFilterNode | DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private bypassed = false;
  private currentEffect: EffectId = 'eq';
  private spectrumRaf: number | null = null;
  private spectrumCb: SpectrumCb | null = null;

  /** Lazily create the AudioContext (must be after a user gesture). */
  private ensureCtx(): AudioContext {
    if (this.ctx === null) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  async loadClip(url: string): Promise<void> {
    this.clipUrl = url;
    const ctx = this.ensureCtx();
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    this.buffer = await ctx.decodeAudioData(arr);
  }

  /** Apply an effect with parameters. Replaces any previous effect node. */
  applyEffect(effect: EffectId, params: EffectParams): void {
    const ctx = this.ensureCtx();
    this.currentEffect = effect;

    if (this.effectNode) {
      try { this.effectNode.disconnect(); } catch {}
      this.effectNode = null;
    }

    if (effect === 'eq') {
      const eq = params as EQParams;
      const node = ctx.createBiquadFilter();
      node.type = mapEQType(eq.type);
      node.frequency.value = eq.freq;
      node.Q.value = eq.q;
      node.gain.value = (eq.type === 'cut-l' || eq.type === 'cut-h') ? 0 : eq.gain;
      this.effectNode = node;
    } else {
      const cp = params as CompParams;
      const node = ctx.createDynamicsCompressor();
      node.threshold.value = cp.threshold;
      node.ratio.value = cp.ratio;
      node.attack.value = cp.attack;
      node.release.value = cp.release;
      node.knee.value = 6;
      this.effectNode = node;
    }

    if (this.effectGain && this.analyser && this.effectNode) {
      try { this.effectGain.disconnect(); } catch {}
      this.effectGain.connect(this.effectNode);
      this.effectNode.connect(this.analyser);
    }

    this.applyMakeupGain(params);
  }

  /** Auto-makeup: rough estimate so loudness match doesn't tip off the user. */
  private applyMakeupGain(params: EffectParams): void {
    if (!this.bypassGain || !this.effectGain) return;
    if (this.currentEffect === 'eq') {
      const eq = params as EQParams;
      const rough = (eq.type === 'cut-l' || eq.type === 'cut-h') ? 0 : -eq.gain * 0.4;
      this.effectGain.gain.value = 10 ** (rough / 20);
    } else {
      const cp = params as CompParams;
      const reduction = (1 - 1 / cp.ratio) * Math.abs(cp.threshold) * 0.5;
      const makeupDb = reduction;
      this.effectGain.gain.value = 10 ** (makeupDb / 20);
    }
  }

  setBypass(on: boolean): void {
    this.bypassed = on;
    if (this.bypassGain && this.effectGain) {
      if (on) {
        this.bypassGain.gain.value = 1;
        this.effectGain.gain.value = 0;
      } else {
        this.bypassGain.gain.value = 0;
        // Restore the makeup gain we computed on the most recent applyEffect.
        // Conservative fallback: 1.
        if (this.effectGain.gain.value === 0) this.effectGain.gain.value = 1;
      }
    }
  }

  /** Start the loop. Must be called from a user-gesture handler. */
  async startLoop(): Promise<void> {
    if (!this.buffer) {
      if (this.clipUrl) await this.loadClip(this.clipUrl);
      if (!this.buffer) throw new Error('No clip loaded.');
    }
    const ctx = this.ensureCtx();
    if (ctx.state === 'suspended') await ctx.resume();

    if (this.source) {
      try { this.source.stop(); } catch {}
      this.source.disconnect();
      this.source = null;
    }

    this.source = ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.loop = true;

    if (!this.analyser) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.7;
      this.analyser.connect(ctx.destination);
    }

    if (!this.bypassGain) {
      this.bypassGain = ctx.createGain();
      this.bypassGain.gain.value = this.bypassed ? 1 : 0;
      this.bypassGain.connect(this.analyser);
    }
    if (!this.effectGain) {
      this.effectGain = ctx.createGain();
      this.effectGain.gain.value = 1;
    }

    this.source.connect(this.bypassGain);
    this.source.connect(this.effectGain);

    if (this.effectNode) {
      this.effectGain.connect(this.effectNode);
      this.effectNode.connect(this.analyser);
    } else {
      this.effectGain.connect(this.analyser);
    }

    if (this.bypassed) {
      this.bypassGain.gain.value = 1;
      this.effectGain.gain.value = 0;
    } else {
      this.bypassGain.gain.value = 0;
      if (this.effectGain.gain.value === 0) this.effectGain.gain.value = 1;
    }

    this.source.start();
    this.startSpectrumLoop();
  }

  stop(): void {
    if (this.source) {
      try { this.source.stop(); } catch {}
      this.source.disconnect();
      this.source = null;
    }
    this.stopSpectrumLoop();
  }

  /** Restart the loop from the top. */
  async restartLoop(): Promise<void> {
    this.stop();
    await this.startLoop();
  }

  /** Subscribe to spectrum frames. Returns an unsubscribe function. */
  onSpectrum(cb: SpectrumCb): () => void {
    this.spectrumCb = cb;
    return () => {
      if (this.spectrumCb === cb) this.spectrumCb = null;
    };
  }

  /** Sample rate of the audio context, or null if not yet created. */
  get sampleRate(): number | null {
    return this.ctx?.sampleRate ?? null;
  }

  private startSpectrumLoop(): void {
    if (!this.analyser) return;
    const a = this.analyser;
    const bins = new Float32Array(a.frequencyBinCount);
    const tick = () => {
      if (!this.spectrumCb) {
        this.spectrumRaf = requestAnimationFrame(tick);
        return;
      }
      a.getFloatFrequencyData(bins);
      this.spectrumCb(bins);
      this.spectrumRaf = requestAnimationFrame(tick);
    };
    this.spectrumRaf = requestAnimationFrame(tick);
  }

  private stopSpectrumLoop(): void {
    if (this.spectrumRaf !== null) {
      cancelAnimationFrame(this.spectrumRaf);
      this.spectrumRaf = null;
    }
  }

  dispose(): void {
    this.stop();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
    this.buffer = null;
    this.bypassGain = null;
    this.effectGain = null;
    this.effectNode = null;
    this.analyser = null;
  }
}

function mapEQType(t: EQParams['type']): BiquadFilterType {
  switch (t) {
    case 'peak':    return 'peaking';
    case 'shelf-l': return 'lowshelf';
    case 'shelf-h': return 'highshelf';
    case 'cut-l':   return 'highpass';   // low-cut
    case 'cut-h':   return 'lowpass';    // high-cut
  }
}
