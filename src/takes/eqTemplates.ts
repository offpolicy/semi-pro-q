import type { ClipFamily, EQType } from '../types';

/** How a template's gain sign is constrained. */
export type GainSign = 1 | -1 | 'either' | 'none';

/**
 * A named, industry-standard EQ move. The take engine picks one of these per
 * take, then samples concrete parameters within its bounds. Distractors are
 * other templates from the same clip family, weighted by spectral closeness.
 *
 * Templates are *intent-shaped*: same parameter region can carry different
 * names depending on the source material (e.g., 3–5 kHz boost on vocal is
 * "presence boost", on kick it's "beater click"). Vocabulary matters
 * pedagogically; we keep them as distinct templates.
 */
export type EQTemplate = {
  id: string;                       // stable, unique
  name: string;                     // human label shown on tiles ("presence boost")
  appliesTo: ClipFamily[];
  type: EQType;
  freqRange: [number, number];      // Hz
  gainSign: GainSign;               // 'none' for cut-l / cut-h
  gainMag: [number, number];        // dB; ignored when gainSign === 'none'
  qRange: [number, number];
};

/**
 * Geometric mean of a freq range — used as the template's spectral "center"
 * for distance calculations.
 */
export function templateCenterFreq(t: EQTemplate): number {
  return Math.sqrt(t.freqRange[0] * t.freqRange[1]);
}

/** Log-frequency distance between two templates (octaves). */
export function templateDistance(a: EQTemplate, b: EQTemplate): number {
  return Math.abs(Math.log2(templateCenterFreq(a) / templateCenterFreq(b)));
}

/** All templates that apply to a clip family. */
export function templatesForFamily(family: ClipFamily): EQTemplate[] {
  return EQ_TEMPLATES.filter(t => t.appliesTo.includes(family));
}

// ─────────────────────────────────────────────────────────────────────────
// The library — first cut, ~30 industry-standard moves.
// Same-name templates with different freq ranges per family are kept separate
// so the take engine produces realistic moves on each material.
// ─────────────────────────────────────────────────────────────────────────

export const EQ_TEMPLATES: EQTemplate[] = [
  // ── Low cuts (HPF) ─────────────────────────────────────────────────────
  {
    id: 'low-cut-narrow',
    name: 'low cut',
    appliesTo: ['drum-kick', 'drum-loop', 'piano', 'mix'],
    type: 'cut-l',
    freqRange: [40, 80],
    gainSign: 'none',
    gainMag: [0, 0],
    qRange: [0.5, 0.7],
  },
  {
    id: 'low-cut-mid',
    name: 'low cut',
    appliesTo: ['vocal', 'drum-snare', 'drum-loop', 'bass', 'guitar-electric', 'guitar-acoustic', 'synth-pad'],
    type: 'cut-l',
    freqRange: [80, 150],
    gainSign: 'none',
    gainMag: [0, 0],
    qRange: [0.5, 0.7],
  },
  {
    id: 'low-cut-high',
    name: 'low cut',
    appliesTo: ['synth-lead'],
    type: 'cut-l',
    freqRange: [100, 200],
    gainSign: 'none',
    gainMag: [0, 0],
    qRange: [0.5, 0.7],
  },
  {
    id: 'hat-body-cut',
    name: 'body cut',
    appliesTo: ['drum-hat'],
    type: 'cut-l',
    freqRange: [200, 500],
    gainSign: 'none',
    gainMag: [0, 0],
    qRange: [0.5, 0.7],
  },

  // ── Sub region (~25–80 Hz) ─────────────────────────────────────────────
  {
    id: 'sub-trim',
    name: 'sub trim',
    appliesTo: ['drum-kick', 'mix'],
    type: 'shelf-l',
    freqRange: [30, 50],
    gainSign: -1,
    gainMag: [1, 2],
    qRange: [0.7, 0.9],
  },
  {
    id: 'thump-boost',
    name: 'thump boost',
    appliesTo: ['drum-kick', 'drum-loop'],
    type: 'peak',
    freqRange: [50, 80],
    gainSign: 1,
    gainMag: [2, 5],
    qRange: [1.0, 1.5],
  },
  {
    id: 'bass-sub-focus',
    name: 'sub focus',
    appliesTo: ['bass'],
    type: 'peak',
    freqRange: [50, 80],
    gainSign: 1,
    gainMag: [1.5, 3],
    qRange: [0.8, 1.2],
  },

  // ── Boom / body region (~150–300 Hz) ───────────────────────────────────
  {
    id: 'boom-cut',
    name: 'boom cut',
    appliesTo: ['guitar-acoustic'],
    type: 'peak',
    freqRange: [150, 250],
    gainSign: -1,
    gainMag: [2, 4],
    qRange: [1.0, 1.5],
  },
  {
    id: 'snare-body',
    name: 'body / fatness',
    appliesTo: ['drum-snare'],
    type: 'peak',
    freqRange: [180, 250],
    gainSign: 'either',
    gainMag: [2, 4],
    qRange: [1.0, 1.5],
  },
  {
    id: 'chest-mud',
    name: 'chest mud',
    appliesTo: ['vocal'],
    type: 'peak',
    freqRange: [200, 300],
    gainSign: -1,
    gainMag: [2, 4],
    qRange: [1.0, 1.5],
  },
  {
    id: 'mud-cut',
    name: 'mud cut',
    appliesTo: ['drum-loop', 'bass', 'guitar-electric', 'piano', 'mix'],
    type: 'peak',
    freqRange: [200, 400],
    gainSign: -1,
    gainMag: [1.5, 4],
    qRange: [1.0, 1.5],
  },

  // ── Boxy region (~300–600 Hz) ──────────────────────────────────────────
  {
    id: 'boxy-cut-low',
    name: 'boxy cut',
    appliesTo: ['drum-kick', 'drum-loop'],
    type: 'peak',
    freqRange: [300, 500],
    gainSign: -1,
    gainMag: [2, 5],
    qRange: [1.5, 3],
  },
  {
    id: 'boxy-cut-high',
    name: 'boxy cut',
    appliesTo: ['drum-snare', 'guitar-electric', 'guitar-acoustic'],
    type: 'peak',
    freqRange: [400, 600],
    gainSign: -1,
    gainMag: [2, 4],
    qRange: [1.5, 2.5],
  },

  // ── Mid scoop (~500–1k) ────────────────────────────────────────────────
  {
    id: 'mid-scoop',
    name: 'mid scoop',
    appliesTo: ['synth-pad', 'synth-lead', 'mix'],
    type: 'peak',
    freqRange: [500, 1000],
    gainSign: -1,
    gainMag: [1, 3],
    qRange: [1.0, 2.0],
  },

  // ── Pad presence cut (sit-behind move) ─────────────────────────────────
  {
    id: 'pad-presence-cut',
    name: 'presence cut',
    appliesTo: ['synth-pad'],
    type: 'peak',
    freqRange: [2000, 5000],
    gainSign: -1,
    gainMag: [1, 3],
    qRange: [1.0, 1.5],
  },

  // ── Nasal / honk (~800–1.2k) ───────────────────────────────────────────
  {
    id: 'nasal-scoop',
    name: 'nasal scoop',
    appliesTo: ['vocal'],
    type: 'peak',
    freqRange: [800, 1200],
    gainSign: -1,
    gainMag: [2, 5],
    qRange: [1.5, 3],
  },

  // ── Growl / bass clarity (~700–900) ────────────────────────────────────
  {
    id: 'bass-growl',
    name: 'growl / grind',
    appliesTo: ['bass'],
    type: 'peak',
    freqRange: [700, 900],
    gainSign: 1,
    gainMag: [2, 4],
    qRange: [1.5, 2.5],
  },

  // ── Pick / click (~2–3.5k) ─────────────────────────────────────────────
  {
    id: 'bass-pick-click',
    name: 'pick click',
    appliesTo: ['bass'],
    type: 'peak',
    freqRange: [2000, 3500],
    gainSign: 1,
    gainMag: [2, 4],
    qRange: [1.5, 2.5],
  },

  // ── Presence / bite / attack (~2–5 kHz, boosts) ────────────────────────
  {
    id: 'presence-boost',
    name: 'presence boost',
    appliesTo: ['vocal', 'piano', 'mix'],
    type: 'peak',
    freqRange: [3000, 5000],
    gainSign: 1,
    gainMag: [1.5, 4],
    qRange: [0.7, 1.5],
  },
  {
    id: 'bite-boost',
    name: 'bite / edge',
    appliesTo: ['guitar-electric'],
    type: 'peak',
    freqRange: [2000, 4000],
    gainSign: 1,
    gainMag: [2, 4],
    qRange: [1.0, 2.0],
  },
  {
    id: 'beater-click',
    name: 'beater click',
    appliesTo: ['drum-kick'],
    type: 'peak',
    freqRange: [3000, 5000],
    gainSign: 1,
    gainMag: [2, 5],
    qRange: [1.0, 2.0],
  },
  {
    id: 'pick-attack',
    name: 'pick attack',
    appliesTo: ['guitar-acoustic'],
    type: 'peak',
    freqRange: [3000, 6000],
    gainSign: 1,
    gainMag: [1.5, 3],
    qRange: [1.0, 2.0],
  },

  // ── Harshness cut (~3–5 kHz, cuts) ─────────────────────────────────────
  {
    id: 'harshness-cut',
    name: 'harshness cut',
    appliesTo: ['guitar-electric', 'synth-lead'],
    type: 'peak',
    freqRange: [3000, 5000],
    gainSign: -1,
    gainMag: [2, 5],
    qRange: [2.0, 4.0],
  },

  // ── Snare crack (~4–6 kHz) ─────────────────────────────────────────────
  {
    id: 'snare-crack',
    name: 'crack / snap',
    appliesTo: ['drum-snare'],
    type: 'peak',
    freqRange: [4000, 6000],
    gainSign: 1,
    gainMag: [2, 4],
    qRange: [1.0, 2.0],
  },

  // ── Hat ring / metallic clang (~1–2 kHz) ───────────────────────────────
  {
    id: 'hat-ring-cut',
    name: 'ring tame',
    appliesTo: ['drum-hat'],
    type: 'peak',
    freqRange: [1000, 2000],
    gainSign: -1,
    gainMag: [2, 4],
    qRange: [1.5, 3.0],
  },

  // ── Hat harshness (~4–7 kHz) ───────────────────────────────────────────
  {
    id: 'hat-harsh-cut',
    name: 'harsh cut',
    appliesTo: ['drum-hat'],
    type: 'peak',
    freqRange: [4000, 7000],
    gainSign: -1,
    gainMag: [2, 5],
    qRange: [2.0, 4.0],
  },

  // ── Sibilance (~5.5–8 kHz, cut) ────────────────────────────────────────
  {
    id: 'sibilance-tame',
    name: 'sibilance tame',
    appliesTo: ['vocal'],
    type: 'peak',
    freqRange: [5500, 8000],
    gainSign: -1,
    gainMag: [3, 6],
    qRange: [3.0, 6.0],
  },

  // ── Top roll-offs (LPF) ────────────────────────────────────────────────
  {
    id: 'fizz-cut',
    name: 'fizz cut',
    appliesTo: ['guitar-electric'],
    type: 'cut-h',
    freqRange: [7000, 10000],
    gainSign: 'none',
    gainMag: [0, 0],
    qRange: [0.5, 0.7],
  },
  {
    id: 'top-rolloff',
    name: 'top roll-off',
    appliesTo: ['bass'],
    type: 'cut-h',
    freqRange: [8000, 12000],
    gainSign: 'none',
    gainMag: [0, 0],
    qRange: [0.5, 0.7],
  },

  // ── Air / brightness shelves (~8–15 kHz) ───────────────────────────────
  {
    id: 'air-shelf',
    name: 'air shelf',
    appliesTo: ['vocal', 'drum-snare', 'drum-loop', 'guitar-acoustic', 'piano', 'mix'],
    type: 'shelf-h',
    freqRange: [10000, 15000],
    gainSign: 1,
    gainMag: [1.5, 4],
    qRange: [0.6, 0.9],
  },
  {
    id: 'hat-brightness',
    name: 'brightness shelf',
    appliesTo: ['drum-hat'],
    type: 'shelf-h',
    freqRange: [10000, 15000],
    gainSign: 'either',
    gainMag: [2, 4],
    qRange: [0.7, 0.9],
  },
  {
    id: 'lead-brightness',
    name: 'brightness boost',
    appliesTo: ['synth-lead'],
    type: 'shelf-h',
    freqRange: [8000, 14000],
    gainSign: 1,
    gainMag: [2, 4],
    qRange: [0.7, 0.9],
  },
  {
    id: 'pad-air',
    name: 'air shelf',
    appliesTo: ['synth-pad'],
    type: 'shelf-h',
    freqRange: [10000, 15000],
    gainSign: 1,
    gainMag: [1.5, 3],
    qRange: [0.7, 0.9],
  },
];
