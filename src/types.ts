// ── Effects ──────────────────────────────────────────────
export type EffectId = 'eq' | 'compression';

// EQ: one band of biquad-shape parameters.
// `type` matches the values supported by Web Audio's BiquadFilterNode.
export type EQType =
  | 'peak'      // peaking — gain field is signed (boost or cut)
  | 'shelf-l'   // lowshelf — gain signed
  | 'shelf-h'   // highshelf — gain signed
  | 'cut-l'     // highpass (low-cut) — gain ignored
  | 'cut-h';    // lowpass (high-cut) — gain ignored

export type EQParams = {
  type: EQType;
  freq: number;     // Hz
  gain: number;     // dB; ignored for cut-l / cut-h
  q: number;        // unitless; ignored for shelves where Web Audio uses Q only loosely
};

export type CompParams = {
  threshold: number;  // dB (e.g., -24)
  ratio: number;      // unitless (e.g., 4)
  attack: number;     // s
  release: number;    // s
  makeup: number;     // dB (auto-calculated downstream)
};

export type EffectParams = EQParams | CompParams;

// ── Levels ───────────────────────────────────────────────
export type Level = 1 | 2 | 3 | 4 | 5;

export const LEVEL_NAMES: Record<Level, string> = {
  1: 'rough',
  2: 'production',
  3: 'mix',
  4: 'master',
  5: 'golden ears',
};

// ── Clips ────────────────────────────────────────────────
export type ClipFamily =
  | 'drum-kick' | 'drum-snare' | 'drum-hat' | 'drum-loop'
  | 'vocal'
  | 'guitar-electric' | 'guitar-acoustic'
  | 'bass'
  | 'piano'
  | 'synth-pad' | 'synth-lead'
  | 'mix';

export type ClipMeta = {
  id: string;
  filename: string;
  family: ClipFamily;
  usefulFreqRange: [number, number];  // Hz
  dynamicRange: number;               // dB
  loopLengthSec: number;
};

// ── Takes ────────────────────────────────────────────────
export type Take = {
  effect: EffectId;
  level: Level;
  clipId: string;
  correct: EffectParams;
  correctName: string;               // e.g. "presence boost", "drum bus glue"
  candidates: EffectParams[];        // length 4, includes `correct`
  candidateNames: string[];          // length 4, parallel to `candidates`
  correctIndex: 0 | 1 | 2 | 3;       // position of correct in `candidates`
};

// ── Session state ────────────────────────────────────────
export type SessionStats = {
  taken: number;
  correct: number;
  streak: number;
  bestStreak: number;
};

export const EMPTY_STATS: SessionStats = {
  taken: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
};
