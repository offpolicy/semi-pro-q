import { describe, it, expect } from 'vitest';
import { generateTake } from './takeEngine';
import type { ClipMeta, EQParams, CompParams } from '../types';

function rng(seed = 99) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const guitarClip: ClipMeta = {
  id: 'guitar-1', filename: 'guitar-1.mp3', family: 'guitar-electric',
  usefulFreqRange: [80, 8000], dynamicRange: 14, loopLengthSec: 6,
};

describe('generateTake (eq)', () => {
  it('returns 4 candidates', () => {
    const t = generateTake('eq', 2, guitarClip, rng());
    expect(t.candidates).toHaveLength(4);
  });
  it('places correct at correctIndex', () => {
    const t = generateTake('eq', 3, guitarClip, rng());
    expect(t.candidates[t.correctIndex]).toBe(t.correct);
  });
  it('correct EQ freq stays inside the clip range', () => {
    for (let s = 1; s < 20; s++) {
      const t = generateTake('eq', 3, guitarClip, rng(s));
      const c = t.correct as EQParams;
      expect(c.freq).toBeGreaterThanOrEqual(guitarClip.usefulFreqRange[0]);
      expect(c.freq).toBeLessThanOrEqual(guitarClip.usefulFreqRange[1]);
    }
  });
  it('shrinks gain at higher levels', () => {
    let totalLo = 0, totalHi = 0;
    for (let s = 1; s < 12; s++) {
      totalLo += Math.abs((generateTake('eq', 1, guitarClip, rng(s)).correct as EQParams).gain);
      totalHi += Math.abs((generateTake('eq', 5, guitarClip, rng(s)).correct as EQParams).gain);
    }
    expect(totalLo).toBeGreaterThan(totalHi);
  });
});

describe('generateTake (compression)', () => {
  it('returns 4 candidates with valid ratios', () => {
    const t = generateTake('compression', 2, guitarClip, rng(11));
    expect(t.candidates).toHaveLength(4);
    t.candidates.forEach(c => {
      const cc = c as CompParams;
      expect(cc.ratio).toBeGreaterThan(1);
      expect(cc.threshold).toBeLessThan(0);
    });
  });
  it('ratios are higher at lower levels (more aggressive compression)', () => {
    let lowSum = 0, highSum = 0;
    for (let s = 1; s < 12; s++) {
      lowSum += (generateTake('compression', 1, guitarClip, rng(s)).correct as CompParams).ratio;
      highSum += (generateTake('compression', 5, guitarClip, rng(s)).correct as CompParams).ratio;
    }
    expect(lowSum).toBeGreaterThan(highSum);
  });
});
