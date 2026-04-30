import type { CompParams, Level } from '../types';

const THRESH_JITTER_DB: Record<Level, number> = {
  1: 8, 2: 6, 3: 4, 4: 2.5, 5: 1.5,
};

const RATIO_JITTER: Record<Level, number> = {
  1: 4, 2: 2.5, 3: 1.6, 4: 1.3, 5: 1.15,
};

const TIME_JITTER: Record<Level, number> = {
  1: 3.0, 2: 2.0, 3: 1.5, 4: 1.3, 5: 1.2,
};

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function jitterLog(base: number, factor: number, rng: () => number): number {
  return base * Math.exp((rng() * 2 - 1) * Math.log(factor));
}

function paramsEqualish(a: CompParams, b: CompParams): boolean {
  return Math.abs(a.threshold - b.threshold) < 1
    && Math.abs(a.ratio - b.ratio) < 0.2
    && Math.abs(a.attack - b.attack) < 0.001
    && Math.abs(a.release - b.release) < 0.005;
}

export function generateCompDistractors(
  correct: CompParams,
  level: Level,
  rng: () => number,
): CompParams[] {
  const out: CompParams[] = [];

  while (out.length < 3) {
    const candidate: CompParams = {
      threshold: clamp(correct.threshold + (rng() * 2 - 1) * THRESH_JITTER_DB[level], -54, -1),
      ratio: clamp(jitterLog(correct.ratio, RATIO_JITTER[level], rng), 1.1, 12),
      attack: clamp(jitterLog(correct.attack, TIME_JITTER[level], rng), 0.0005, 0.2),
      release: clamp(jitterLog(correct.release, TIME_JITTER[level], rng), 0.01, 1.0),
      makeup: 0,
    };
    if (paramsEqualish(candidate, correct)) continue;
    if (out.some(d => paramsEqualish(d, candidate))) continue;
    out.push(candidate);
  }

  return out;
}
