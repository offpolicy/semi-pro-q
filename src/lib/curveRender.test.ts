import { describe, it, expect } from 'vitest';
import {
  smoothPath, logFreqMap, dbY, bidirectionalFillPath, sampleEQCurve, bloomFilterDef,
} from './curveRender';
import type { EQParams } from '../types';

describe('smoothPath', () => {
  it('returns empty string for empty input', () => {
    expect(smoothPath([])).toBe('');
  });

  it('returns just M command for single point', () => {
    expect(smoothPath([[1, 2]])).toBe('M 1.000 2.000');
  });

  it('returns M then L for two points', () => {
    expect(smoothPath([[0, 0], [10, 5]])).toBe('M 0.000 0.000 L 10.000 5.000');
  });

  it('starts with M, then emits N-1 cubic-bezier C segments', () => {
    const pts: [number, number][] = [[0, 0], [10, 5], [20, -5], [30, 0]];
    const d = smoothPath(pts);
    expect(d.startsWith('M ')).toBe(true);
    const cCount = (d.match(/ C /g) || []).length;
    expect(cCount).toBe(pts.length - 1);
  });

  it('passes through every input point exactly (Catmull-Rom interpolation)', () => {
    const pts: [number, number][] = [[0, 0], [5, 10], [10, 0], [15, -5]];
    const d = smoothPath(pts);
    pts.slice(1).forEach(([x, y]) => {
      expect(d).toContain(` ${x.toFixed(3)} ${y.toFixed(3)}`);
    });
  });
});

describe('logFreqMap', () => {
  it('maps hzMin to xMin and hzMax to xMax', () => {
    const fx = logFreqMap({ xMin: 0, xMax: 1000, hzMin: 20, hzMax: 20000 });
    expect(fx(20)).toBeCloseTo(0, 5);
    expect(fx(20000)).toBeCloseTo(1000, 5);
  });

  it('places 1k Hz roughly at the geometric center for a 20–20k range', () => {
    const fx = logFreqMap({ xMin: 0, xMax: 1000 });
    expect(fx(1000)).toBeCloseTo(566.32, 1);
  });

  it('uses default hzMin=20 hzMax=20000 when omitted', () => {
    const fx = logFreqMap({ xMin: 0, xMax: 100 });
    expect(fx(20)).toBeCloseTo(0, 5);
    expect(fx(20000)).toBeCloseTo(100, 5);
  });
});

describe('dbY', () => {
  it('maps 0 dB to the vertical center of the range', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    expect(fy(0)).toBe(100);
  });

  it('maps +dbSpan to yTop and -dbSpan to yBottom', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    expect(fy(12)).toBe(0);
    expect(fy(-12)).toBe(200);
  });

  it('is linear within the span', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    expect(fy(6)).toBe(50);
    expect(fy(-6)).toBe(150);
  });
});

describe('bidirectionalFillPath', () => {
  it('returns empty string for points all at zero', () => {
    const pts: [number, number][] = [[0, 100], [10, 100], [20, 100]];
    expect(bidirectionalFillPath(pts, 100)).toBe('');
  });

  it('produces an M..Z subpath for a positive bump', () => {
    const pts: [number, number][] = [[0, 100], [5, 80], [10, 100]];
    const d = bidirectionalFillPath(pts, 100);
    expect(d.startsWith('M ')).toBe(true);
    expect(d.trim().endsWith('Z')).toBe(true);
  });

  it('produces two separate subpaths for a positive bump followed by a negative dip', () => {
    const pts: [number, number][] = [[0, 100], [5, 80], [10, 100], [15, 120], [20, 100]];
    const d = bidirectionalFillPath(pts, 100);
    const mCount = (d.match(/M /g) || []).length;
    expect(mCount).toBe(2);
  });
});

describe('sampleEQCurve', () => {
  it('returns the requested number of points + 1', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    const eq: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const pts = sampleEQCurve(eq, { xMin: 0, xMax: 1000, fy, nSamples: 100 });
    expect(pts.length).toBe(101);
  });

  it('peaks near the center frequency for a peaking filter', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    const eq: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const pts = sampleEQCurve(eq, { xMin: 0, xMax: 1000, fy, nSamples: 400 });
    let minY = Infinity, minIx = -1;
    pts.forEach(([, y], i) => { if (y < minY) { minY = y; minIx = i; } });
    expect(minIx / 400).toBeGreaterThan(0.5);
    expect(minIx / 400).toBeLessThan(0.65);
  });
});

describe('bloomFilterDef', () => {
  it('returns an SVG <filter> string with the given uid', () => {
    const s = bloomFilterDef('my-id', 0.9);
    expect(s).toContain('id="bloom-my-id"');
    expect(s).toContain('feGaussianBlur');
    expect(s).toContain('stdDeviation="0.9"');
    expect(s).toContain('feMerge');
  });
});
