import type { EQParams, EQType, Level } from '../types';

const ALL_TYPES: EQType[] = ['peak', 'shelf-l', 'shelf-h', 'cut-l', 'cut-h'];

const FREQ_JITTER: Record<Level, number> = {
  1: 4.0, 2: 2.5, 3: 1.7, 4: 1.35, 5: 1.2,
};

const GAIN_JITTER_DB: Record<Level, number> = {
  1: 4.0, 2: 3.0, 3: 2.0, 4: 1.5, 5: 1.0,
};

const Q_JITTER: Record<Level, number> = {
  1: 1.5, 2: 1.0, 3: 0.7, 4: 0.5, 5: 0.4,
};

const TYPE_MIX_PROB: Record<Level, number> = {
  1: 0.0, 2: 0.0, 3: 0.25, 4: 0.5, 5: 0.65,
};

function clampFreq(hz: number, range: [number, number]): number {
  return Math.max(range[0], Math.min(range[1], hz));
}

function jitterFreq(base: number, factor: number, range: [number, number], rng: () => number): number {
  const k = Math.exp((rng() * 2 - 1) * Math.log(factor));
  return clampFreq(base * k, range);
}

function jitterGain(base: number, db: number, rng: () => number): number {
  return base + (rng() * 2 - 1) * db;
}

function jitterQ(base: number, amount: number, rng: () => number): number {
  const k = Math.exp((rng() * 2 - 1) * amount);
  return Math.max(0.3, Math.min(10, base * k));
}

function pickOtherType(exclude: EQType, rng: () => number): EQType {
  const others = ALL_TYPES.filter(t => t !== exclude);
  return others[Math.floor(rng() * others.length)];
}

function paramsEqualish(a: EQParams, b: EQParams): boolean {
  return a.type === b.type
    && Math.abs(a.freq - b.freq) < 1
    && Math.abs(a.gain - b.gain) < 0.5
    && Math.abs(a.q - b.q) < 0.05;
}

export function generateEQDistractors(
  correct: EQParams,
  level: Level,
  freqRange: [number, number],
  rng: () => number,
): EQParams[] {
  const fJit = FREQ_JITTER[level];
  const gJit = GAIN_JITTER_DB[level];
  const qJit = Q_JITTER[level];
  const mixProb = TYPE_MIX_PROB[level];

  const out: EQParams[] = [];
  let oppositeSignSeeded = correct.gain === 0;

  while (out.length < 3) {
    const useOtherType = rng() < mixProb;
    const type = useOtherType ? pickOtherType(correct.type, rng) : correct.type;

    let gain: number;
    if (!oppositeSignSeeded && correct.gain !== 0 && out.length === 2) {
      const mag = Math.abs(jitterGain(correct.gain, gJit, rng));
      gain = -Math.sign(correct.gain) * Math.max(mag, Math.abs(correct.gain) * 0.6);
      oppositeSignSeeded = true;
    } else {
      gain = jitterGain(correct.gain, gJit, rng);
      if (type === 'cut-l' || type === 'cut-h') gain = 0;
    }

    const candidate: EQParams = {
      type,
      freq: jitterFreq(correct.freq, fJit, freqRange, rng),
      gain,
      q: jitterQ(correct.q, qJit, rng),
    };

    if (paramsEqualish(candidate, correct)) continue;
    if (out.some(d => paramsEqualish(d, candidate))) continue;

    if (gain * correct.gain < 0) oppositeSignSeeded = true;
    out.push(candidate);
  }

  return out;
}
