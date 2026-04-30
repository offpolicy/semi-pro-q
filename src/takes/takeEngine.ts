import type {
  ClipMeta, CompParams, EffectId, EffectParams, EQParams, EQType, Level, Take,
} from '../types';
import { generateEQDistractors } from './eqDistractors';
import { generateCompDistractors } from './compDistractors';
import { snapFreq } from '../lib/freq';

const EQ_GAIN_RANGE: Record<Level, [number, number]> = {
  1: [10, 12],
  2: [6, 8],
  3: [3, 5],
  4: [2, 3],
  5: [1.5, 2.5],
};

const EQ_Q_RANGE: Record<Level, [number, number]> = {
  1: [0.5, 1.0],
  2: [0.7, 1.5],
  3: [1.0, 2.5],
  4: [1.5, 4.0],
  5: [2.5, 6.0],
};

const ALL_EQ_TYPES: EQType[] = ['peak', 'shelf-l', 'shelf-h', 'cut-l', 'cut-h'];

const COMP_RATIO_RANGE: Record<Level, [number, number]> = {
  1: [6, 10],
  2: [4, 6],
  3: [2.5, 4],
  4: [1.8, 2.5],
  5: [1.3, 1.8],
};

function pickInRange([lo, hi]: [number, number], rng: () => number): number {
  return lo + rng() * (hi - lo);
}

function pickInLogRange([lo, hi]: [number, number], rng: () => number): number {
  return Math.exp(Math.log(lo) + rng() * (Math.log(hi) - Math.log(lo)));
}

function pickEQType(level: Level, rng: () => number): EQType {
  if (level <= 2 && rng() < 0.65) return 'peak';
  return ALL_EQ_TYPES[Math.floor(rng() * ALL_EQ_TYPES.length)];
}

function pickEQ(level: Level, clip: ClipMeta, rng: () => number): EQParams {
  const type = pickEQType(level, rng);

  const [fLo, fHi] = clip.usefulFreqRange;
  const fLogLo = Math.log(fLo), fLogHi = Math.log(fHi);
  const inset = level >= 4 ? 0.15 : 0;
  const lo = Math.exp(fLogLo + (fLogHi - fLogLo) * inset);
  const hi = Math.exp(fLogHi - (fLogHi - fLogLo) * inset);
  const freq = snapFreq(pickInLogRange([lo, hi], rng));

  let gain = 0;
  if (type !== 'cut-l' && type !== 'cut-h') {
    const mag = pickInRange(EQ_GAIN_RANGE[level], rng);
    const sign = rng() < 0.5 ? -1 : 1;
    gain = sign * mag;
  }

  const q = pickInRange(EQ_Q_RANGE[level], rng);

  return { type, freq, gain, q };
}

function pickComp(level: Level, clip: ClipMeta, rng: () => number): CompParams {
  const drMin = 6;
  const drMax = Math.max(drMin + 4, clip.dynamicRange + 6);
  const thresholdMag = pickInRange([drMin, drMax], rng);
  const threshold = -thresholdMag;

  const ratio = pickInRange(COMP_RATIO_RANGE[level], rng);

  const attackRange: [number, number] = level >= 4 ? [0.0008, 0.05] : [0.005, 0.03];
  const releaseRange: [number, number] = level >= 4 ? [0.02, 0.5] : [0.05, 0.2];

  return {
    threshold,
    ratio,
    attack: pickInLogRange(attackRange, rng),
    release: pickInLogRange(releaseRange, rng),
    makeup: 0,
  };
}

function shuffle4<T>(items: [T, T, T, T], rng: () => number): { shuffled: [T, T, T, T]; correctIndex: 0 | 1 | 2 | 3 } {
  const idx = Math.floor(rng() * 4) as 0 | 1 | 2 | 3;
  const others = [items[1], items[2], items[3]];
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const result: T[] = [];
  let oi = 0;
  for (let i = 0; i < 4; i++) {
    if (i === idx) result.push(items[0]);
    else result.push(others[oi++]);
  }
  return { shuffled: result as [T, T, T, T], correctIndex: idx };
}

export function generateTake(
  effect: EffectId,
  level: Level,
  clip: ClipMeta,
  rng: () => number,
): Take {
  if (effect === 'eq') {
    const correct = pickEQ(level, clip, rng);
    const distractors = generateEQDistractors(correct, level, clip.usefulFreqRange, rng);
    const { shuffled, correctIndex } = shuffle4<EffectParams>(
      [correct, distractors[0], distractors[1], distractors[2]],
      rng,
    );
    return { effect, level, clipId: clip.id, correct, candidates: shuffled, correctIndex };
  }
  const correct = pickComp(level, clip, rng);
  const distractors = generateCompDistractors(correct, level, rng);
  const { shuffled, correctIndex } = shuffle4<EffectParams>(
    [correct, distractors[0], distractors[1], distractors[2]],
    rng,
  );
  return { effect, level, clipId: clip.id, correct, candidates: shuffled, correctIndex };
}
