import { describe, it, expect } from 'vitest';
import {
  EQ_TEMPLATES,
  templatesForFamily,
  templateCenterFreq,
  templateDistance,
} from './eqTemplates';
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

describe('EQ_TEMPLATES library', () => {
  it('has unique ids', () => {
    const ids = EQ_TEMPLATES.map(t => t.id);
    const set = new Set(ids);
    expect(set.size).toBe(ids.length);
  });

  it('every family has at least 4 applicable templates (for 4-tile takes)', () => {
    for (const fam of ALL_FAMILIES) {
      const count = templatesForFamily(fam).length;
      expect(count, `family ${fam} has only ${count} templates`).toBeGreaterThanOrEqual(4);
    }
  });

  it('each template has freqRange[0] < freqRange[1]', () => {
    for (const t of EQ_TEMPLATES) {
      expect(t.freqRange[0], `${t.id}`).toBeLessThan(t.freqRange[1]);
    }
  });

  it('each template has gainMag[0] <= gainMag[1]', () => {
    for (const t of EQ_TEMPLATES) {
      expect(t.gainMag[0]).toBeLessThanOrEqual(t.gainMag[1]);
    }
  });

  it('cut-l / cut-h templates have gainSign "none" and gainMag [0,0]', () => {
    for (const t of EQ_TEMPLATES) {
      if (t.type === 'cut-l' || t.type === 'cut-h') {
        expect(t.gainSign, `${t.id}`).toBe('none');
        expect(t.gainMag).toEqual([0, 0]);
      }
    }
  });

  it('non-cut templates have a non-"none" gainSign', () => {
    for (const t of EQ_TEMPLATES) {
      if (t.type !== 'cut-l' && t.type !== 'cut-h') {
        expect(t.gainSign).not.toBe('none');
      }
    }
  });

  it('frequencies stay within audible range', () => {
    for (const t of EQ_TEMPLATES) {
      expect(t.freqRange[0]).toBeGreaterThanOrEqual(20);
      expect(t.freqRange[1]).toBeLessThanOrEqual(20000);
    }
  });

  it('appliesTo lists are non-empty', () => {
    for (const t of EQ_TEMPLATES) {
      expect(t.appliesTo.length).toBeGreaterThan(0);
    }
  });
});

describe('templateCenterFreq', () => {
  it('is the geometric mean of the freq range', () => {
    const t = EQ_TEMPLATES.find(x => x.id === 'presence-boost')!;
    expect(templateCenterFreq(t)).toBeCloseTo(Math.sqrt(3000 * 5000), 0);
  });
});

describe('templateDistance', () => {
  it('returns 0 for the same template', () => {
    const t = EQ_TEMPLATES[0];
    expect(templateDistance(t, t)).toBe(0);
  });
  it('measures octaves between centers', () => {
    const a = EQ_TEMPLATES.find(x => x.id === 'thump-boost')!;        // ~63 Hz center
    const b = EQ_TEMPLATES.find(x => x.id === 'presence-boost')!;     // ~3873 Hz center
    // log2(3873 / 63) ≈ 5.94 octaves
    expect(templateDistance(a, b)).toBeCloseTo(5.94, 1);
  });
});
