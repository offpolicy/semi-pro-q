import type {
  ClipMeta, CompParams, EffectId, EffectParams, EQParams, Level, Take,
} from '../types';
import { snapFreq } from '../lib/freq';
import {
  EQ_TEMPLATES, type EQTemplate, type GainSign,
  templatesForFamily, templateDistance,
} from './eqTemplates';
import {
  COMP_PRESETS, type CompPreset,
  presetsForFamily, presetDistance,
} from './compPresets';

// ─────────────────────────────────────────────────────────────────────────
// Level mechanics
// ─────────────────────────────────────────────────────────────────────────
//
// Each level shifts THREE knobs at once:
//
//   1. `gainBias`  — where in the template's gainMag range to land. Higher
//                    levels land at the subtle (low) end; lower levels land
//                    at the obvious (high) end.
//   2. `qBias`     — same idea for Q. Low levels: wide Q (broad audible
//                    change). High levels: narrow Q (surgical, harder to
//                    hear).
//   3. `closeness` — how spectrally close distractors are to the correct
//                    template (0 = far, 1 = adjacent).
//
// Plus, at level ≥ 4, we mandate at least one same-template-opposite-sign
// distractor (the "did they cut or boost?" trap), if the correct template
// allows opposite signs.

type LevelKnobs = {
  gainBias: number;        // 0 = bottom of range, 1 = top
  qBias: number;           // 0 = wide (low Q), 1 = narrow (high Q)
  closeness: number;       // 0 = far, 1 = nearest
  mandateOppositeSignTrap: boolean;
};

const LEVEL_KNOBS: Record<Level, LevelKnobs> = {
  1: { gainBias: 0.85, qBias: 0.15, closeness: 0.0,  mandateOppositeSignTrap: false },
  2: { gainBias: 0.65, qBias: 0.35, closeness: 0.25, mandateOppositeSignTrap: false },
  3: { gainBias: 0.50, qBias: 0.50, closeness: 0.50, mandateOppositeSignTrap: false },
  4: { gainBias: 0.35, qBias: 0.65, closeness: 0.80, mandateOppositeSignTrap: true  },
  5: { gainBias: 0.15, qBias: 0.85, closeness: 1.0,  mandateOppositeSignTrap: true  },
};

// ─────────────────────────────────────────────────────────────────────────
// EQ sampling
// ─────────────────────────────────────────────────────────────────────────

function pickEQ(template: EQTemplate, level: Level, rng: () => number, forceSign?: 1 | -1): EQParams {
  const k = LEVEL_KNOBS[level];

  // Frequency: log-uniform within the template's range, snapped to a
  // 1/3-octave-friendly grid for clean readouts. Clamp post-snap back into
  // the template range — the snap can push slightly outside on narrow
  // templates whose endpoints don't sit on grid values.
  const [fLo, fHi] = template.freqRange;
  const f = Math.exp(Math.log(fLo) + rng() * (Math.log(fHi) - Math.log(fLo)));
  const freq = clamp(snapFreq(f), Math.round(fLo), Math.round(fHi));

  // Gain magnitude: weighted toward the "harder" end (subtler at high levels,
  // more obvious at low levels), with small ± randomization so successive
  // takes don't feel identical.
  const [gLo, gHi] = template.gainMag;
  const center = gLo + k.gainBias * (gHi - gLo);
  const span = (gHi - gLo) * 0.25;
  const mag = clamp(center + (rng() * 2 - 1) * span, gLo, gHi);

  let sign: 1 | -1 = 1;
  if (template.gainSign === 'none') {
    // cut-l / cut-h: gain unused
  } else if (forceSign) {
    sign = forceSign;
  } else if (template.gainSign === 'either') {
    sign = rng() < 0.5 ? -1 : 1;
  } else {
    sign = template.gainSign;
  }
  const gain = template.gainSign === 'none' ? 0 : sign * mag;

  // Q: same bias logic.
  const [qLo, qHi] = template.qRange;
  const qCenter = qLo + k.qBias * (qHi - qLo);
  const qSpan = (qHi - qLo) * 0.25;
  const q = clamp(qCenter + (rng() * 2 - 1) * qSpan, qLo, qHi);

  return { type: template.type, freq, gain, q };
}

// ─────────────────────────────────────────────────────────────────────────
// Compression sampling
// ─────────────────────────────────────────────────────────────────────────

function pickComp(preset: CompPreset, level: Level, rng: () => number): CompParams {
  const k = LEVEL_KNOBS[level];
  // For comp, level controls position in ratio range (lower level = top of
  // range = aggressive; higher level = bottom = subtle). Threshold, attack,
  // release are sampled within the preset's natural range.
  // gainBias semantics already match: level 1 = 0.85 (top of range), level 5 = 0.15 (bottom).
  const [rLo, rHi] = preset.ratioRange;
  const ratioCenter = rLo + k.gainBias * (rHi - rLo);
  const ratioSpan = (rHi - rLo) * 0.25;
  const ratio = clamp(ratioCenter + (rng() * 2 - 1) * ratioSpan, rLo, rHi);

  return {
    threshold: pickInRange(preset.thresholdRange, rng),
    ratio,
    attack: pickInLogRange(preset.attackRange, rng),
    release: pickInLogRange(preset.releaseRange, rng),
    makeup: 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Distractor template selection
// ─────────────────────────────────────────────────────────────────────────

/**
 * Pick 3 distractor templates from the candidate pool, weighted by spectral
 * closeness to the correct template per level.
 */
function pickEQDistractorTemplates(
  correct: EQTemplate,
  pool: EQTemplate[],
  level: Level,
  rng: () => number,
): { templates: EQTemplate[]; oppositeSignTrapIdx: number | null } {
  const k = LEVEL_KNOBS[level];
  const others = pool.filter(t => t.id !== correct.id);

  const sorted = [...others].sort(
    (a, b) => templateDistance(correct, a) - templateDistance(correct, b),
  );

  // Weight per template: closeness=0 favors far end; closeness=1 favors near.
  const weights = sorted.map((_, i) => {
    const rank = sorted.length === 1 ? 0 : i / (sorted.length - 1);   // 0 = nearest
    return 1 + 4 * ((1 - k.closeness) * rank + k.closeness * (1 - rank));
  });

  const picked: EQTemplate[] = [];
  const remaining = [...sorted];
  const remainingWeights = [...weights];
  while (picked.length < 3 && remaining.length > 0) {
    const total = remainingWeights.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    let idx = 0;
    for (; idx < remainingWeights.length; idx++) {
      r -= remainingWeights[idx];
      if (r <= 0) break;
    }
    if (idx >= remaining.length) idx = remaining.length - 1;
    picked.push(remaining[idx]);
    remaining.splice(idx, 1);
    remainingWeights.splice(idx, 1);
  }
  // Pad if pool was small (rare).
  while (picked.length < 3) {
    picked.push(sorted[0] ?? correct);
  }

  // Opposite-sign trap.
  let oppositeSignTrapIdx: number | null = null;
  const supportsTrap = correct.gainSign !== 'none';
  if (k.mandateOppositeSignTrap && supportsTrap) {
    // Replace the highest-distance pick (the most "filler" distractor).
    let replaceIdx = 0;
    let maxDist = -1;
    for (let i = 0; i < picked.length; i++) {
      const d = templateDistance(correct, picked[i]);
      if (d > maxDist) { maxDist = d; replaceIdx = i; }
    }
    picked[replaceIdx] = correct;     // same template; sampled with opposite sign by caller
    oppositeSignTrapIdx = replaceIdx;
  }

  return { templates: picked, oppositeSignTrapIdx };
}

function pickCompDistractorPresets(
  correct: CompPreset,
  pool: CompPreset[],
  level: Level,
  rng: () => number,
): CompPreset[] {
  const k = LEVEL_KNOBS[level];
  const others = pool.filter(p => p.id !== correct.id);
  const sorted = [...others].sort(
    (a, b) => presetDistance(correct, a) - presetDistance(correct, b),
  );

  const weights = sorted.map((_, i) => {
    const rank = sorted.length === 1 ? 0 : i / (sorted.length - 1);
    return 1 + 4 * ((1 - k.closeness) * rank + k.closeness * (1 - rank));
  });

  const picked: CompPreset[] = [];
  const remaining = [...sorted];
  const remainingWeights = [...weights];
  while (picked.length < 3 && remaining.length > 0) {
    const total = remainingWeights.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    let idx = 0;
    for (; idx < remainingWeights.length; idx++) {
      r -= remainingWeights[idx];
      if (r <= 0) break;
    }
    if (idx >= remaining.length) idx = remaining.length - 1;
    picked.push(remaining[idx]);
    remaining.splice(idx, 1);
    remainingWeights.splice(idx, 1);
  }
  while (picked.length < 3) {
    picked.push(sorted[0] ?? correct);
  }
  return picked;
}

// ─────────────────────────────────────────────────────────────────────────
// Main entry
// ─────────────────────────────────────────────────────────────────────────

export function generateTake(
  effect: EffectId,
  level: Level,
  clip: ClipMeta,
  rng: () => number,
): Take {
  if (effect === 'eq') return generateEQTake(level, clip, rng);
  return generateCompTake(level, clip, rng);
}

type Candidate = { params: EffectParams; name: string };

function generateEQTake(level: Level, clip: ClipMeta, rng: () => number): Take {
  const pool = templatesForFamily(clip.family);
  if (pool.length === 0) {
    throw new Error(`No EQ templates apply to clip family "${clip.family}"`);
  }

  const correctTemplate = pool[Math.floor(rng() * pool.length)];
  const correct = pickEQ(correctTemplate, level, rng);
  const correctName = nameForEQCandidate(correctTemplate, correct);

  const { templates: distTemplates, oppositeSignTrapIdx } =
    pickEQDistractorTemplates(correctTemplate, pool, level, rng);

  const correctSign: 1 | -1 = correct.gain >= 0 ? 1 : -1;
  const distractors: { params: EQParams; template: EQTemplate }[] = distTemplates.map((t, i) => {
    if (i === oppositeSignTrapIdx) {
      const oppositeSign: 1 | -1 = correctSign === 1 ? -1 : 1;
      return { params: pickEQ(t, level, rng, oppositeSign), template: t };
    }
    return { params: pickEQ(t, level, rng), template: t };
  });

  for (let i = 0; i < distractors.length; i++) {
    let tries = 0;
    while (tooCloseEQ(correct, distractors[i].params) && tries < 5) {
      const params = i === oppositeSignTrapIdx
        ? pickEQ(distTemplates[i], level, rng, correctSign === 1 ? -1 : 1)
        : pickEQ(distTemplates[i], level, rng);
      distractors[i] = { params, template: distTemplates[i] };
      tries++;
    }
  }

  const items: [Candidate, Candidate, Candidate, Candidate] = [
    { params: correct, name: correctName },
    { params: distractors[0].params, name: nameForEQCandidate(distractors[0].template, distractors[0].params) },
    { params: distractors[1].params, name: nameForEQCandidate(distractors[1].template, distractors[1].params) },
    { params: distractors[2].params, name: nameForEQCandidate(distractors[2].template, distractors[2].params) },
  ];
  const { shuffled, correctIndex } = shuffle4<Candidate>(items, rng);

  return {
    effect: 'eq',
    level,
    clipId: clip.id,
    correct,
    correctName,
    candidates: shuffled.map(c => c.params),
    candidateNames: shuffled.map(c => c.name),
    correctIndex,
  };
}

function generateCompTake(level: Level, clip: ClipMeta, rng: () => number): Take {
  const pool = presetsForFamily(clip.family);
  if (pool.length === 0) {
    throw new Error(`No compression presets apply to clip family "${clip.family}"`);
  }

  const correctPreset = pool[Math.floor(rng() * pool.length)];
  const correct = pickComp(correctPreset, level, rng);
  const correctName = correctPreset.name;

  const distPresets = pickCompDistractorPresets(correctPreset, pool, level, rng);
  const distractors = distPresets.map(p => ({ params: pickComp(p, level, rng), name: p.name }));

  const items: [Candidate, Candidate, Candidate, Candidate] = [
    { params: correct, name: correctName },
    distractors[0],
    distractors[1],
    distractors[2],
  ];
  const { shuffled, correctIndex } = shuffle4<Candidate>(items, rng);

  return {
    effect: 'compression',
    level,
    clipId: clip.id,
    correct,
    correctName,
    candidates: shuffled.map(c => c.params),
    candidateNames: shuffled.map(c => c.name),
    correctIndex,
  };
}

// ─────────────────────────────────────────────────────────────────────────
// Naming
// ─────────────────────────────────────────────────────────────────────────
//
// EQ templates are *intent*-shaped — "presence boost" implies +gain, "boom
// cut" implies -gain. When the take engine inserts a same-template
// opposite-sign distractor (the level-4/5 trap), the candidate carries the
// flipped move and needs a flipped name. We swap direction keywords; for
// templates without a clear keyword we append a parenthetical direction.

function nameForEQCandidate(template: EQTemplate, params: EQParams): string {
  if (template.gainSign === 'none' || template.gainSign === 'either') {
    return template.name;
  }
  const actualSign: 1 | -1 = params.gain >= 0 ? 1 : -1;
  if (actualSign === template.gainSign) return template.name;
  return flipDirectionName(template.name, actualSign);
}

function flipDirectionName(name: string, sign: 1 | -1): string {
  const swaps: Array<[RegExp, string]> = [
    [/\bboost\b/, 'cut'],
    [/\bcut\b/, 'boost'],
    [/\bscoop\b/, 'boost'],
    [/\btame\b/, 'boost'],
    [/\btrim\b/, 'boost'],
  ];
  for (const [pat, rep] of swaps) {
    if (pat.test(name)) return name.replace(pat, rep);
  }
  return sign === 1 ? `${name} (boost)` : `${name} (cut)`;
}

// ─────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pickInRange([lo, hi]: [number, number], rng: () => number): number {
  return lo + rng() * (hi - lo);
}

function pickInLogRange([lo, hi]: [number, number], rng: () => number): number {
  return Math.exp(Math.log(lo) + rng() * (Math.log(hi) - Math.log(lo)));
}

function tooCloseEQ(a: EQParams, b: EQParams): boolean {
  return a.type === b.type
    && Math.abs(a.freq - b.freq) < 1
    && Math.abs(a.gain - b.gain) < 0.5
    && Math.abs(a.q - b.q) < 0.05;
}

function shuffle4<T>(items: [T, T, T, T], rng: () => number): {
  shuffled: [T, T, T, T];
  correctIndex: 0 | 1 | 2 | 3;
} {
  const idx = Math.floor(rng() * 4) as 0 | 1 | 2 | 3;
  const others = [items[1], items[2], items[3]];
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const result: T[] = [];
  let oi = 0;
  for (let i = 0; i < 4; i++) {
    if (i === idx) result.push(items[0]);
    else result.push(others[oi++]);
  }
  return { shuffled: result as [T, T, T, T], correctIndex: idx };
}

// Re-export for tests / consumers.
export { EQ_TEMPLATES, COMP_PRESETS };
export type { GainSign };
