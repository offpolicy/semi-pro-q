import type { ClipFamily } from '../types';

/**
 * A named, industry-standard compression pattern. The take engine picks one of
 * these per take, then samples concrete parameters within its parameter
 * clusters. Distractors are other presets applicable to the same clip family.
 */
export type CompPreset = {
  id: string;
  name: string;
  appliesTo: ClipFamily[];
  ratioRange: [number, number];
  thresholdRange: [number, number];   // dB; negative
  attackRange: [number, number];      // s
  releaseRange: [number, number];     // s
};

export function presetCenterRatio(p: CompPreset): number {
  return Math.sqrt(p.ratioRange[0] * p.ratioRange[1]);
}

export function presetCenterAttack(p: CompPreset): number {
  return Math.sqrt(p.attackRange[0] * p.attackRange[1]);
}

/**
 * Distance between two presets in (log-ratio, log-attack) space.
 * A "snappy aggressive" preset is far from a "gentle slow" preset.
 */
export function presetDistance(a: CompPreset, b: CompPreset): number {
  const dRatio = Math.abs(Math.log(presetCenterRatio(a) / presetCenterRatio(b)));
  const dAttack = Math.abs(Math.log(presetCenterAttack(a) / presetCenterAttack(b)));
  return Math.sqrt(dRatio * dRatio + dAttack * dAttack);
}

export function presetsForFamily(family: ClipFamily): CompPreset[] {
  return COMP_PRESETS.filter(p => p.appliesTo.includes(family));
}

// ─────────────────────────────────────────────────────────────────────────
// The compression preset library — first cut. Names reference the gear or
// use case engineers actually invoke. `appliesTo` lists are deliberately
// broad where the move is generic (e.g. 1176-snap goes on anything with a
// transient).
// ─────────────────────────────────────────────────────────────────────────

export const COMP_PRESETS: CompPreset[] = [
  {
    id: 'gentle-leveling',
    name: 'gentle leveling',
    appliesTo: ['vocal', 'piano', 'guitar-acoustic', 'synth-pad', 'bass', 'drum-hat'],
    ratioRange: [2.0, 3.0],
    thresholdRange: [-18, -12],
    attackRange: [0.008, 0.020],
    releaseRange: [0.080, 0.150],
  },
  {
    id: '1176-snap',
    name: '1176-style snap',
    appliesTo: ['vocal', 'drum-snare', 'drum-kick', 'drum-loop', 'drum-hat', 'guitar-electric'],
    ratioRange: [4.0, 8.0],
    thresholdRange: [-12, -8],
    attackRange: [0.0005, 0.003],
    releaseRange: [0.030, 0.080],
  },
  {
    id: 'vocal-de-pump',
    name: 'vocal de-pump',
    appliesTo: ['vocal'],
    ratioRange: [3.0, 4.0],
    thresholdRange: [-18, -14],
    attackRange: [0.005, 0.010],
    releaseRange: [0.100, 0.200],
  },
  {
    id: 'drum-bus-glue',
    name: 'drum bus glue',
    appliesTo: ['drum-loop'],
    ratioRange: [2.0, 4.0],
    thresholdRange: [-10, -6],
    attackRange: [0.010, 0.030],
    releaseRange: [0.080, 0.150],
  },
  {
    id: 'kick-punch',
    name: 'kick punch',
    appliesTo: ['drum-kick', 'drum-loop'],
    ratioRange: [3.0, 4.0],
    thresholdRange: [-12, -8],
    attackRange: [0.005, 0.015],
    releaseRange: [0.060, 0.100],
  },
  {
    id: 'snare-smash',
    name: 'snare smash',
    appliesTo: ['drum-snare', 'drum-kick'],
    ratioRange: [4.0, 8.0],
    thresholdRange: [-14, -10],
    attackRange: [0.001, 0.005],
    releaseRange: [0.030, 0.080],
  },
  {
    id: 'bass-leveling',
    name: 'bass leveling',
    appliesTo: ['bass', 'synth-pad'],
    ratioRange: [3.0, 4.0],
    thresholdRange: [-16, -12],
    attackRange: [0.015, 0.030],
    releaseRange: [0.100, 0.200],
  },
  {
    id: 'parallel-crush',
    name: 'parallel crush',
    appliesTo: ['vocal', 'drum-loop', 'drum-snare', 'drum-kick'],
    ratioRange: [8.0, 10.0],
    thresholdRange: [-26, -20],
    attackRange: [0.0005, 0.002],
    releaseRange: [0.020, 0.040],
  },
  {
    id: 'mix-bus-glue',
    name: 'mix bus glue',
    appliesTo: ['mix'],
    ratioRange: [1.5, 2.0],
    thresholdRange: [-3, -1],
    attackRange: [0.020, 0.050],
    releaseRange: [0.100, 0.200],
  },
  {
    id: 'guitar-tightening',
    name: 'guitar tightening',
    appliesTo: ['guitar-electric', 'guitar-acoustic', 'bass'],
    ratioRange: [3.0, 4.0],
    thresholdRange: [-14, -10],
    attackRange: [0.005, 0.015],
    releaseRange: [0.060, 0.100],
  },
  {
    id: 'acoustic-evening',
    name: 'acoustic evening',
    appliesTo: ['guitar-acoustic', 'piano'],
    ratioRange: [2.5, 3.5],
    thresholdRange: [-16, -12],
    attackRange: [0.010, 0.025],
    releaseRange: [0.100, 0.180],
  },
  {
    id: 'piano-shaping',
    name: 'piano shaping',
    appliesTo: ['piano', 'vocal'],
    ratioRange: [2.0, 3.0],
    thresholdRange: [-18, -12],
    attackRange: [0.010, 0.030],
    releaseRange: [0.100, 0.200],
  },
  {
    id: 'pad-leveling',
    name: 'pad leveling',
    appliesTo: ['synth-pad', 'synth-lead', 'mix'],
    ratioRange: [2.0, 3.0],
    thresholdRange: [-20, -14],
    attackRange: [0.020, 0.050],
    releaseRange: [0.150, 0.300],
  },
  {
    id: 'lead-shaping',
    name: 'lead shaping',
    appliesTo: ['synth-lead', 'guitar-electric', 'vocal'],
    ratioRange: [3.0, 4.0],
    thresholdRange: [-14, -10],
    attackRange: [0.005, 0.015],
    releaseRange: [0.080, 0.150],
  },
  {
    id: 'hat-control',
    name: 'hat control',
    appliesTo: ['drum-hat', 'drum-loop', 'drum-snare'],
    ratioRange: [3.0, 5.0],
    thresholdRange: [-14, -10],
    attackRange: [0.001, 0.005],
    releaseRange: [0.040, 0.080],
  },
  {
    id: 'transparent-musical',
    name: 'transparent musical',
    appliesTo: ['piano', 'guitar-acoustic', 'guitar-electric', 'synth-pad', 'synth-lead', 'mix', 'drum-hat'],
    ratioRange: [1.8, 2.5],
    thresholdRange: [-14, -10],
    attackRange: [0.020, 0.040],
    releaseRange: [0.150, 0.250],
  },
  {
    id: 'master-tighten',
    name: 'master tighten',
    appliesTo: ['mix'],
    ratioRange: [2.0, 3.0],
    thresholdRange: [-6, -3],
    attackRange: [0.010, 0.030],
    releaseRange: [0.080, 0.150],
  },
  {
    id: 'sub-pump',
    name: 'sub pump',
    appliesTo: ['bass', 'synth-lead', 'drum-kick'],
    ratioRange: [4.0, 6.0],
    thresholdRange: [-16, -10],
    attackRange: [0.003, 0.010],
    releaseRange: [0.060, 0.120],
  },
];
