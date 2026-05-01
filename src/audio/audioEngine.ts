import type { CompParams, EffectId, EffectParams, EQParams } from '../types';

/** Single live-data tick: pre/post FFT bins + pre/post RMS in dB. */
export type LiveData = {
  preSpectrum: Float32Array;
  postSpectrum: Float32Array;
  preRmsDb: number;
  postRmsDb: number;
};

type SpectrumCb = (bins: Float32Array) => void;
type LiveCb = (data: LiveData) => void;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private clipUrl: string | null = null;

  // Graph: source -> preAnalyser -> [bypassGain | effectGain -> effectNode] -> postAnalyser -> destination
  private source: AudioBufferSourceNode | null = null;
  private preAnalyser: AnalyserNode | null = null;
  private bypassGain: GainNode | null = null;
  private effectGain: GainNode | null = null;
  private effectNode: BiquadFilterNode | DynamicsCompressorNode | null = null;
  private postAnalyser: AnalyserNode | null = null;

  private bypassed = false;
  private currentEffect: EffectId = 'eq';
  private rafId: number | null = null;
  private spectrumCb: SpectrumCb | null = null;
  private liveCb: LiveCb | null = null;

  private staticSpectrum: Float32Array | null = null;
  private playStartedAt: number | null = null;

  private _makeupGain = 1;

  /** Lazily create the AudioContext (must be after a user gesture). */
  private ensureCtx(): AudioContext {
    if (this.ctx === null) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  async loadClip(url: string): Promise<void> {
    // Fix 5: Set clipUrl only after successful decode so a failed load
    // doesn't leave stale state that masks the caller's rejected Promise.
    const ctx = this.ensureCtx();
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    this.buffer = await ctx.decodeAudioData(arr);
    this.clipUrl = url;
  }

  /** Apply an effect with parameters. Replaces any previous effect node.
   *
   * Order-of-calls contract (Fix 3): applyEffect may be called before startLoop
   * (the common path: DrillPage sets parameters before the user presses Play).
   * When effectGain/postAnalyser are not yet created, the new effectNode is simply
   * stored; startLoop is the single source of truth for wiring the graph.
   */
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

    if (this.effectGain && this.postAnalyser && this.effectNode) {
      // Re-wire only if the graph is already live (post-startLoop).
      // Fix 1: disconnect before re-connecting to prevent additive ghost paths.
      try { this.effectGain.disconnect(); } catch {}
      this.effectGain.connect(this.effectNode);
      this.effectNode.connect(this.postAnalyser);
    }

    this.applyMakeupGain(params);
  }

  /** Auto-makeup: rough estimate so loudness match doesn't tip off the user. */
  private applyMakeupGain(params: EffectParams): void {
    if (!this.bypassGain || !this.effectGain) return;
    if (this.currentEffect === 'eq') {
      const eq = params as EQParams;
      const rough = (eq.type === 'cut-l' || eq.type === 'cut-h') ? 0 : -eq.gain * 0.4;
      // Fix 2: persist computed linear gain so bypass-restore can use it exactly.
      this._makeupGain = 10 ** (rough / 20);
      this.effectGain.gain.value = this._makeupGain;
    } else {
      const cp = params as CompParams;
      const reduction = (1 - 1 / cp.ratio) * Math.abs(cp.threshold) * 0.5;
      const makeupDb = reduction;
      // Fix 2: persist computed linear gain.
      this._makeupGain = 10 ** (makeupDb / 20);
      this.effectGain.gain.value = this._makeupGain;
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
        // Fix 2: restore the exact makeup gain, not a 1-if-zero fallback.
        this.effectGain.gain.value = this._makeupGain;
      }
    }
  }

  /** Start the loop. Must be called from a user-gesture handler.
   *
   * This is the single source of truth for wiring the audio graph.
   * applyEffect stores effectNode before this runs; startLoop picks it up.
   */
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

    if (!this.postAnalyser) {
      this.postAnalyser = ctx.createAnalyser();
      this.postAnalyser.fftSize = 2048;
      this.postAnalyser.smoothingTimeConstant = 0.7;
      this.postAnalyser.connect(ctx.destination);
    }
    if (!this.preAnalyser) {
      this.preAnalyser = ctx.createAnalyser();
      this.preAnalyser.fftSize = 2048;
      this.preAnalyser.smoothingTimeConstant = 0.7;
    }

    if (!this.bypassGain) {
      this.bypassGain = ctx.createGain();
      this.bypassGain.gain.value = this.bypassed ? 1 : 0;
      this.bypassGain.connect(this.postAnalyser);
    }
    if (!this.effectGain) {
      this.effectGain = ctx.createGain();
      this.effectGain.gain.value = this._makeupGain;
    }

    // source → preAnalyser → tee into bypass / effect branches
    this.source.connect(this.preAnalyser);
    try { this.preAnalyser.disconnect(); } catch {}
    this.preAnalyser.connect(this.bypassGain);
    this.preAnalyser.connect(this.effectGain);

    // Fix 1: Disconnect effectGain (and effectNode) before re-connecting on
    // every startLoop call (e.g. via restartLoop). AudioNode.connect() is
    // additive — skipping the disconnect multiplies signal amplitude by N
    // after N restarts.
    try { this.effectGain.disconnect(); } catch {}
    if (this.effectNode) {
      try { this.effectNode.disconnect(); } catch {}
      this.effectGain.connect(this.effectNode);
      this.effectNode.connect(this.postAnalyser);
    } else {
      this.effectGain.connect(this.postAnalyser);
    }

    if (this.bypassed) {
      this.bypassGain.gain.value = 1;
      this.effectGain.gain.value = 0;
    } else {
      this.bypassGain.gain.value = 0;
      // Fix 2: restore exact makeup gain rather than a 1-if-zero fallback.
      this.effectGain.gain.value = this._makeupGain;
    }

    this.source.start();
    this.playStartedAt = performance.now();
    this.staticSpectrum = null;
    this.startRafLoop();
  }

  stop(): void {
    if (this.source) {
      try { this.source.stop(); } catch {}
      this.source.disconnect();
      this.source = null;
    }
    this.stopRafLoop();
  }

  /** Restart the loop from the top. */
  async restartLoop(): Promise<void> {
    this.stop();
    await this.startLoop();
  }

  /** Subscribe to spectrum frames. Returns an unsubscribe function.
   *
   * Bonus Fix 7: start the RAF loop on first subscriber, stop it when
   * unsubscribed, eliminating idle 60 Hz overhead.
   */
  onSpectrum(cb: SpectrumCb): () => void {
    this.spectrumCb = cb;
    // Start the loop only if the graph is already live (postAnalyser present).
    if (this.postAnalyser) this.startRafLoop();
    return () => {
      if (this.spectrumCb === cb) {
        this.spectrumCb = null;
        if (!this.liveCb) this.stopRafLoop();
      }
    };
  }

  /** Subscribe to rich live data (pre + post spectrum + pre + post RMS). */
  onLiveData(cb: LiveCb): () => void {
    this.liveCb = cb;
    if (this.postAnalyser) this.startRafLoop();
    return () => {
      if (this.liveCb === cb) {
        this.liveCb = null;
        if (!this.spectrumCb) this.stopRafLoop();
      }
    };
  }

  /** Snapshot of the source's pre-effect spectrum. Becomes available ~400 ms after startLoop. */
  getStaticSpectrum(): Float32Array | null {
    return this.staticSpectrum;
  }

  /** Sample rate of the audio context, or null if not yet created. */
  get sampleRate(): number | null {
    return this.ctx?.sampleRate ?? null;
  }

  private startRafLoop(): void {
    if (!this.postAnalyser) return;
    this.stopRafLoop();
    const post = this.postAnalyser;
    const pre = this.preAnalyser;
    const postBins = new Float32Array(post.frequencyBinCount);
    const preBins = pre ? new Float32Array(pre.frequencyBinCount) : null;
    const postTime = new Float32Array(post.fftSize);
    const preTime = pre ? new Float32Array(pre.fftSize) : null;

    const tick = () => {
      const haveListener = this.spectrumCb || this.liveCb;
      if (!haveListener) {
        this.rafId = null;
        return;
      }
      post.getFloatFrequencyData(postBins);
      if (this.spectrumCb) this.spectrumCb(postBins);
      if (this.liveCb && pre && preBins && preTime) {
        pre.getFloatFrequencyData(preBins);
        post.getFloatTimeDomainData(postTime);
        pre.getFloatTimeDomainData(preTime);
        const preRmsDb = rmsDb(preTime);
        const postRmsDb = rmsDb(postTime);
        this.liveCb({ preSpectrum: preBins, postSpectrum: postBins, preRmsDb, postRmsDb });
        // Snapshot static pre-spectrum once after ~400 ms of warm-up.
        if (
          !this.staticSpectrum &&
          this.playStartedAt !== null &&
          performance.now() - this.playStartedAt > 400
        ) {
          this.staticSpectrum = new Float32Array(preBins);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopRafLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  dispose(): void {
    this.stop();
    // Fix 6: disconnect each node before nulling; ctx.close() alone is not
    // guaranteed to flush pending connections in all implementations.
    if (this.effectNode) {
      try { this.effectNode.disconnect(); } catch {}
      this.effectNode = null;
    }
    if (this.effectGain) {
      try { this.effectGain.disconnect(); } catch {}
      this.effectGain = null;
    }
    if (this.bypassGain) {
      try { this.bypassGain.disconnect(); } catch {}
      this.bypassGain = null;
    }
    if (this.preAnalyser) {
      try { this.preAnalyser.disconnect(); } catch {}
      this.preAnalyser = null;
    }
    if (this.postAnalyser) {
      try { this.postAnalyser.disconnect(); } catch {}
      this.postAnalyser = null;
    }
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
    this.buffer = null;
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

function rmsDb(buf: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  return 20 * Math.log10(Math.max(rms, 1e-6));
}
