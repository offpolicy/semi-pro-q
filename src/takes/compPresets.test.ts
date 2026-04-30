import { describe, it, expect } from 'vitest';
import {
  COMP_PRESETS,
  presetsForFamily,
  presetCenterRatio,
  presetDistance,
} from './compPresets';
import type { ClipFamily } from '../types';

const ALL_FAMILIES: ClipFamily[] = [
  'drum-kick', 'drum-snare', 'drum-hat', 'drum-loop',
  'vocal',
  'guitar-electric', 'guitar-acoustic',
  'bass',
  'piano',
  'synth-pad', 'synth-lead',
  'mix',
];

describe('COMP_PRESETS library', () => {
  it('has unique ids', () => {
    const ids = COMP_PRESETS.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every family has at least 4 applicable presets (for 4-tile takes)', () => {
    for (const fam of ALL_FAMILIES) {
      const count = presetsForFamily(fam).length;
      expect(count, `family ${fam} has only ${count} presets`).toBeGreaterThanOrEqual(4);
    }
  });

  it('each preset has ratio[0] <= ratio[1] and ratio > 1', () => {
    for (const p of COMP_PRESETS) {
      expect(p.ratioRange[0]).toBeLessThanOrEqual(p.ratioRange[1]);
      expect(p.ratioRange[0]).toBeGreaterThan(1);
    }
  });

  it('each preset threshold is negative dB', () => {
    for (const p of COMP_PRESETS) {
      expect(p.thresholdRange[0]).toBeLessThan(0);
      expect(p.thresholdRange[1]).toBeLessThan(0);
      expect(p.thresholdRange[0]).toBeLessThanOrEqual(p.thresholdRange[1]);
    }
  });

  it('attack/release values are positive seconds in plausible ranges', () => {
    for (const p of COMP_PRESETS) {
      expect(p.attackRange[0]).toBeGreaterThan(0);
      expect(p.attackRange[1]).toBeLessThan(0.5);
      expect(p.releaseRange[0]).toBeGreaterThan(0);
      expect(p.releaseRange[1]).toBeLessThan(2.0);
    }
  });

  it('appliesTo is non-empty', () => {
    for (const p of COMP_PRESETS) {
      expect(p.appliesTo.length).toBeGreaterThan(0);
    }
  });
});

describe('presetCenterRatio', () => {
  it('is the geometric mean of the ratio range', () => {
    const p = COMP_PRESETS.find(x => x.id === '1176-snap')!;
    expect(presetCenterRatio(p)).toBeCloseTo(Math.sqrt(4 * 8), 1);
  });
});

describe('presetDistance', () => {
  it('is 0 for the same preset', () => {
    const p = COMP_PRESETS[0];
    expect(presetDistance(p, p)).toBe(0);
  });
  it('is large between gentle and aggressive presets', () => {
    const gentle = COMP_PRESETS.find(x => x.id === 'mix-bus-glue')!;     // 1.5–2:1, slow attack
    const aggro  = COMP_PRESETS.find(x => x.id === 'parallel-crush')!;   // 8–10:1, very fast attack
    expect(presetDistance(gentle, aggro)).toBeGreaterThan(2.0);
  });
});
