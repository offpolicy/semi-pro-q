import { describe, it, expect } from 'vitest';
import { generateEQDistractors } from './eqDistractors';
import type { EQParams } from '../types';

function rng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('generateEQDistractors', () => {
  it('returns exactly 3 distractors', () => {
    const correct: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const out = generateEQDistractors(correct, 1, [40, 16000], rng());
    expect(out).toHaveLength(3);
  });

  it('does not return the correct answer as a distractor', () => {
    const correct: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const out = generateEQDistractors(correct, 2, [40, 16000], rng());
    for (const d of out) {
      const same =
        d.type === correct.type &&
        Math.abs(d.freq - correct.freq) < 1 &&
        Math.abs(d.gain - correct.gain) < 0.01 &&
        Math.abs(d.q - correct.q) < 0.01;
      expect(same).toBe(false);
    }
  });

  it('includes at least one opposite-sign variant when correct has nonzero gain', () => {
    const correct: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const out = generateEQDistractors(correct, 2, [40, 16000], rng());
    const oppositeSign = out.some(d => d.gain * correct.gain < 0);
    expect(oppositeSign).toBe(true);
  });

  it('keeps all distractors of the same type at level 1', () => {
    const correct: EQParams = { type: 'peak', freq: 1500, gain: 8, q: 0.7 };
    const out = generateEQDistractors(correct, 1, [40, 16000], rng());
    for (const d of out) {
      expect(d.type).toBe('peak');
    }
  });

  it('mixes types at level 5', () => {
    const correct: EQParams = { type: 'peak', freq: 1500, gain: 2, q: 4 };
    const seeds = [1, 2, 3, 4, 5];
    let mixed = false;
    for (const seed of seeds) {
      const out = generateEQDistractors(correct, 5, [40, 16000], rng(seed));
      if (out.some(d => d.type !== correct.type)) { mixed = true; break; }
    }
    expect(mixed).toBe(true);
  });

  it('keeps frequencies within the clip useful range', () => {
    const correct: EQParams = { type: 'peak', freq: 1500, gain: 6, q: 1 };
    const range: [number, number] = [80, 8000];
    const out = generateEQDistractors(correct, 3, range, rng());
    for (const d of out) {
      expect(d.freq).toBeGreaterThanOrEqual(range[0]);
      expect(d.freq).toBeLessThanOrEqual(range[1]);
    }
  });
});
