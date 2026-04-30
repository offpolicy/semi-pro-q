import { describe, it, expect } from 'vitest';
import { freqToNorm, normToFreq, snapFreq } from './freq';

describe('freqToNorm', () => {
  it('returns 0 at the low edge', () => {
    expect(freqToNorm(20)).toBe(0);
  });
  it('returns 1 at the high edge', () => {
    expect(freqToNorm(20000)).toBe(1);
  });
  it('places 1 kHz roughly at 0.5 (geometric center on log scale)', () => {
    const n = freqToNorm(632);  // sqrt(20*20000) ≈ 632
    expect(n).toBeCloseTo(0.5, 2);
  });
  it('is monotonic', () => {
    expect(freqToNorm(100)).toBeLessThan(freqToNorm(200));
    expect(freqToNorm(200)).toBeLessThan(freqToNorm(2000));
  });
});

describe('normToFreq', () => {
  it('inverts freqToNorm at sample points', () => {
    for (const f of [20, 80, 250, 1000, 5000, 20000]) {
      expect(normToFreq(freqToNorm(f))).toBeCloseTo(f, 0);
    }
  });
});

describe('snapFreq', () => {
  it('snaps to a 1/3-octave-friendly grid', () => {
    expect(snapFreq(98)).toBe(100);
    expect(snapFreq(990)).toBe(1000);
    expect(snapFreq(2050)).toBe(2000);
  });
});
