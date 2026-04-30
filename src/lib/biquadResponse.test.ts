import { describe, it, expect } from 'vitest';
import { magnitudeDb } from './biquadResponse';
import type { EQParams } from '../types';

describe('magnitudeDb', () => {
  it('returns ~0 dB far from a peak band', () => {
    const eq: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    expect(magnitudeDb(eq, 50)).toBeCloseTo(0, 0);
    expect(magnitudeDb(eq, 18000)).toBeCloseTo(0, 0);
  });
  it('returns ~+gain at a peak band center frequency', () => {
    const eq: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    expect(magnitudeDb(eq, 1000)).toBeCloseTo(6, 1);
  });
  it('returns ~−gain for a peak cut at center', () => {
    const eq: EQParams = { type: 'peak', freq: 2000, gain: -4, q: 2 };
    expect(magnitudeDb(eq, 2000)).toBeCloseTo(-4, 1);
  });
  it('lowshelf approaches +gain at DC and 0 dB above the corner', () => {
    const eq: EQParams = { type: 'shelf-l', freq: 200, gain: 6, q: 0.7 };
    expect(magnitudeDb(eq, 30)).toBeGreaterThan(4);
    expect(magnitudeDb(eq, 5000)).toBeCloseTo(0, 0);
  });
  it('highshelf approaches +gain above the corner and 0 dB at DC', () => {
    const eq: EQParams = { type: 'shelf-h', freq: 5000, gain: 6, q: 0.7 };
    expect(magnitudeDb(eq, 50)).toBeCloseTo(0, 0);
    expect(magnitudeDb(eq, 18000)).toBeGreaterThan(4);
  });
  it('lowpass attenuates above the corner', () => {
    const eq: EQParams = { type: 'cut-h', freq: 2000, gain: 0, q: 0.7 };
    expect(magnitudeDb(eq, 100)).toBeCloseTo(0, 0);
    expect(magnitudeDb(eq, 16000)).toBeLessThan(-12);
  });
  it('highpass attenuates below the corner', () => {
    const eq: EQParams = { type: 'cut-l', freq: 200, gain: 0, q: 0.7 };
    expect(magnitudeDb(eq, 30)).toBeLessThan(-10);
    expect(magnitudeDb(eq, 5000)).toBeCloseTo(0, 0);
  });
});
