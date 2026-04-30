import { describe, it, expect } from 'vitest';
import { generateCompDistractors } from './compDistractors';
import type { CompParams } from '../types';

function rng(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('generateCompDistractors', () => {
  it('returns exactly 3 distractors', () => {
    const correct: CompParams = { threshold: -18, ratio: 4, attack: 0.01, release: 0.1, makeup: 0 };
    expect(generateCompDistractors(correct, 1, rng())).toHaveLength(3);
  });

  it('keeps ratios > 1', () => {
    const correct: CompParams = { threshold: -12, ratio: 2, attack: 0.005, release: 0.08, makeup: 0 };
    for (let s = 1; s < 10; s++) {
      const out = generateCompDistractors(correct, 3, rng(s));
      out.forEach(d => expect(d.ratio).toBeGreaterThan(1));
    }
  });

  it('keeps thresholds in (-60, 0)', () => {
    const correct: CompParams = { threshold: -18, ratio: 4, attack: 0.01, release: 0.1, makeup: 0 };
    const out = generateCompDistractors(correct, 2, rng());
    out.forEach(d => {
      expect(d.threshold).toBeGreaterThan(-60);
      expect(d.threshold).toBeLessThan(0);
    });
  });

  it('does not return the correct answer as a distractor', () => {
    const correct: CompParams = { threshold: -20, ratio: 4, attack: 0.01, release: 0.1, makeup: 0 };
    const out = generateCompDistractors(correct, 3, rng());
    out.forEach(d => {
      const same =
        Math.abs(d.threshold - correct.threshold) < 0.5 &&
        Math.abs(d.ratio - correct.ratio) < 0.1 &&
        Math.abs(d.attack - correct.attack) < 0.001 &&
        Math.abs(d.release - correct.release) < 0.005;
      expect(same).toBe(false);
    });
  });

  it('keeps attack/release in plausible ranges', () => {
    const correct: CompParams = { threshold: -16, ratio: 3, attack: 0.005, release: 0.05, makeup: 0 };
    const out = generateCompDistractors(correct, 4, rng());
    out.forEach(d => {
      expect(d.attack).toBeGreaterThanOrEqual(0.0005);
      expect(d.attack).toBeLessThanOrEqual(0.2);
      expect(d.release).toBeGreaterThanOrEqual(0.01);
      expect(d.release).toBeLessThanOrEqual(1.0);
    });
  });
});
