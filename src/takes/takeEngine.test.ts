import { describe, it, expect } from 'vitest';
import { generateTake } from './takeEngine';
import type { ClipMeta, EQParams, CompParams } from '../types';
import { EQ_TEMPLATES, templatesForFamily, templateDistance } from './eqTemplates';

function rng(seed = 99) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const vocalClip: ClipMeta = {
  id: 'vocal-1', filename: 'vocal-1.mp3', family: 'vocal',
  usefulFreqRange: [80, 14000], dynamicRange: 12, loopLengthSec: 6,
};

const guitarClip: ClipMeta = {
  id: 'guitar-1', filename: 'guitar-1.mp3', family: 'guitar-electric',
  usefulFreqRange: [80, 8000], dynamicRange: 14, loopLengthSec: 6,
};

const drumLoopClip: ClipMeta = {
  id: 'drum-loop-1', filename: 'drum-loop-1.wav', family: 'drum-loop',
  usefulFreqRange: [40, 16000], dynamicRange: 18, loopLengthSec: 9.6,
};

describe('generateTake — EQ', () => {
  it('returns 4 candidates with the correct one at correctIndex', () => {
    const t = generateTake('eq', 2, vocalClip, rng());
    expect(t.candidates).toHaveLength(4);
    expect(t.candidates[t.correctIndex]).toBe(t.correct);
  });

  it('correct freq lies inside SOME applicable template freq range', () => {
    for (let s = 1; s < 30; s++) {
      const t = generateTake('eq', 3, vocalClip, rng(s));
      const c = t.correct as EQParams;
      const matched = templatesForFamily('vocal').some(
        tpl => tpl.type === c.type && c.freq >= tpl.freqRange[0] - 1 && c.freq <= tpl.freqRange[1] + 1,
      );
      expect(matched, `correct ${c.type} @ ${c.freq} doesn't fit any vocal template`).toBe(true);
    }
  });

  it('gain magnitudes are realistic (≤ 8 dB) at all levels', () => {
    for (const lv of [1, 2, 3, 4, 5] as const) {
      for (let s = 1; s < 10; s++) {
        const t = generateTake('eq', lv, vocalClip, rng(s));
        const c = t.correct as EQParams;
        expect(Math.abs(c.gain)).toBeLessThanOrEqual(8);
      }
    }
  });

  it('higher levels produce subtler gain magnitudes on average', () => {
    let lowSum = 0, highSum = 0;
    for (let s = 1; s < 25; s++) {
      lowSum  += Math.abs((generateTake('eq', 1, vocalClip, rng(s)).correct as EQParams).gain);
      highSum += Math.abs((generateTake('eq', 5, vocalClip, rng(s)).correct as EQParams).gain);
    }
    expect(lowSum).toBeGreaterThan(highSum);
  });

  it('level 5 includes an opposite-sign trap when correct has nonzero gain', () => {
    let trapsFound = 0, opportunities = 0;
    for (let s = 1; s < 30; s++) {
      const t = generateTake('eq', 5, vocalClip, rng(s));
      const c = t.correct as EQParams;
      if (c.gain === 0) continue;  // cut filter — no trap possible
      opportunities++;
      const hasTrap = (t.candidates as EQParams[]).some(d =>
        d !== c && d.type === c.type && Math.sign(d.gain) !== Math.sign(c.gain) && d.gain !== 0
      );
      if (hasTrap) trapsFound++;
    }
    expect(trapsFound).toBeGreaterThan(opportunities * 0.7);
  });

  it('level 1 distractors are spectrally farther from correct than level 5', () => {
    let level1AvgDist = 0;
    let level5AvgDist = 0;
    let level1Count = 0;
    let level5Count = 0;

    const findTpl = (p: EQParams) => templatesForFamily('vocal').find(
      tpl => tpl.type === p.type
        && p.freq >= tpl.freqRange[0] - 1 && p.freq <= tpl.freqRange[1] + 1,
    );

    for (let s = 1; s < 30; s++) {
      const t1 = generateTake('eq', 1, vocalClip, rng(s));
      const t5 = generateTake('eq', 5, vocalClip, rng(s + 100));
      const c1 = t1.correct as EQParams;
      const c5 = t5.correct as EQParams;
      const correctTpl1 = findTpl(c1);
      const correctTpl5 = findTpl(c5);
      if (!correctTpl1 || !correctTpl5) continue;

      for (const cand of t1.candidates as EQParams[]) {
        if (cand === c1) continue;
        const tpl = findTpl(cand);
        if (tpl) { level1AvgDist += templateDistance(correctTpl1, tpl); level1Count++; }
      }
      for (const cand of t5.candidates as EQParams[]) {
        if (cand === c5) continue;
        const tpl = findTpl(cand);
        if (tpl) { level5AvgDist += templateDistance(correctTpl5, tpl); level5Count++; }
      }
    }
    if (level1Count === 0 || level5Count === 0) throw new Error('test setup failed');
    const avg1 = level1AvgDist / level1Count;
    const avg5 = level5AvgDist / level5Count;
    expect(avg1).toBeGreaterThan(avg5);
  });

  it('correct frequency is integer (snapped)', () => {
    for (let s = 1; s < 10; s++) {
      const t = generateTake('eq', 2, vocalClip, rng(s));
      const c = t.correct as EQParams;
      expect(Number.isInteger(c.freq)).toBe(true);
    }
  });

  it('works for every clip family in the EQ template library', () => {
    const families = Array.from(new Set(EQ_TEMPLATES.flatMap(t => t.appliesTo)));
    for (const fam of families) {
      const clip: ClipMeta = { ...vocalClip, id: `${fam}-x`, family: fam };
      expect(() => generateTake('eq', 3, clip, rng())).not.toThrow();
    }
  });
});

describe('generateTake — compression', () => {
  it('returns 4 candidates with valid ratios > 1 and negative thresholds', () => {
    for (let s = 1; s < 12; s++) {
      const t = generateTake('compression', 2, drumLoopClip, rng(s));
      expect(t.candidates).toHaveLength(4);
      t.candidates.forEach(c => {
        const cp = c as CompParams;
        expect(cp.ratio).toBeGreaterThan(1);
        expect(cp.threshold).toBeLessThan(0);
        expect(cp.attack).toBeGreaterThan(0);
        expect(cp.release).toBeGreaterThan(0);
      });
    }
  });

  it('lower levels produce more aggressive ratios on average', () => {
    let low = 0, high = 0;
    for (let s = 1; s < 25; s++) {
      low  += (generateTake('compression', 1, drumLoopClip, rng(s)).correct as CompParams).ratio;
      high += (generateTake('compression', 5, drumLoopClip, rng(s)).correct as CompParams).ratio;
    }
    expect(low).toBeGreaterThan(high);
  });

  it('works for every clip family that has applicable presets', () => {
    const families = Array.from(new Set(EQ_TEMPLATES.flatMap(t => t.appliesTo)));
    for (const fam of families) {
      const clip: ClipMeta = { ...guitarClip, id: `${fam}-c`, family: fam };
      expect(() => generateTake('compression', 3, clip, rng())).not.toThrow();
    }
  });
});
