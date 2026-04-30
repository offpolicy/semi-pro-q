import type { EQParams } from '../types';

const SAMPLE_RATE = 48000;

type Coeffs = { b0: number; b1: number; b2: number; a1: number; a2: number };

function coeffsForPeak(freq: number, gain: number, q: number): Coeffs {
  const A = 10 ** (gain / 40);
  const w = (2 * Math.PI * freq) / SAMPLE_RATE;
  const cw = Math.cos(w), sw = Math.sin(w);
  const alpha = sw / (2 * q);
  const a0 = 1 + alpha / A;
  return {
    b0: (1 + alpha * A) / a0,
    b1: (-2 * cw) / a0,
    b2: (1 - alpha * A) / a0,
    a1: (-2 * cw) / a0,
    a2: (1 - alpha / A) / a0,
  };
}

function coeffsForLowShelf(freq: number, gain: number, q: number): Coeffs {
  const A = 10 ** (gain / 40);
  const w = (2 * Math.PI * freq) / SAMPLE_RATE;
  const cw = Math.cos(w), sw = Math.sin(w);
  const alpha = sw / 2 * Math.sqrt((A + 1 / A) * (1 / q - 1) + 2);
  const sqrtA = Math.sqrt(A);
  const a0 = (A + 1) + (A - 1) * cw + 2 * sqrtA * alpha;
  return {
    b0: (A * ((A + 1) - (A - 1) * cw + 2 * sqrtA * alpha)) / a0,
    b1: (2 * A * ((A - 1) - (A + 1) * cw)) / a0,
    b2: (A * ((A + 1) - (A - 1) * cw - 2 * sqrtA * alpha)) / a0,
    a1: (-2 * ((A - 1) + (A + 1) * cw)) / a0,
    a2: ((A + 1) + (A - 1) * cw - 2 * sqrtA * alpha) / a0,
  };
}

function coeffsForHighShelf(freq: number, gain: number, q: number): Coeffs {
  const A = 10 ** (gain / 40);
  const w = (2 * Math.PI * freq) / SAMPLE_RATE;
  const cw = Math.cos(w), sw = Math.sin(w);
  const alpha = sw / 2 * Math.sqrt((A + 1 / A) * (1 / q - 1) + 2);
  const sqrtA = Math.sqrt(A);
  const a0 = (A + 1) - (A - 1) * cw + 2 * sqrtA * alpha;
  return {
    b0: (A * ((A + 1) + (A - 1) * cw + 2 * sqrtA * alpha)) / a0,
    b1: (-2 * A * ((A - 1) + (A + 1) * cw)) / a0,
    b2: (A * ((A + 1) + (A - 1) * cw - 2 * sqrtA * alpha)) / a0,
    a1: (2 * ((A - 1) - (A + 1) * cw)) / a0,
    a2: ((A + 1) - (A - 1) * cw - 2 * sqrtA * alpha) / a0,
  };
}

function coeffsForLowPass(freq: number, q: number): Coeffs {
  const w = (2 * Math.PI * freq) / SAMPLE_RATE;
  const cw = Math.cos(w), sw = Math.sin(w);
  const alpha = sw / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 - cw) / 2) / a0,
    b1: (1 - cw) / a0,
    b2: ((1 - cw) / 2) / a0,
    a1: (-2 * cw) / a0,
    a2: (1 - alpha) / a0,
  };
}

function coeffsForHighPass(freq: number, q: number): Coeffs {
  const w = (2 * Math.PI * freq) / SAMPLE_RATE;
  const cw = Math.cos(w), sw = Math.sin(w);
  const alpha = sw / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: ((1 + cw) / 2) / a0,
    b1: (-(1 + cw)) / a0,
    b2: ((1 + cw) / 2) / a0,
    a1: (-2 * cw) / a0,
    a2: (1 - alpha) / a0,
  };
}

function coeffsFor(eq: EQParams): Coeffs {
  switch (eq.type) {
    case 'peak':    return coeffsForPeak(eq.freq, eq.gain, eq.q);
    case 'shelf-l': return coeffsForLowShelf(eq.freq, eq.gain, Math.max(eq.q, 0.5));
    case 'shelf-h': return coeffsForHighShelf(eq.freq, eq.gain, Math.max(eq.q, 0.5));
    case 'cut-l':   return coeffsForHighPass(eq.freq, eq.q);
    case 'cut-h':   return coeffsForLowPass(eq.freq, eq.q);
  }
}

/**
 * Magnitude response of the biquad at frequency `hz`, in decibels.
 * Computed using the standard digital biquad transfer function evaluated
 * on the unit circle (z = e^{jω}).
 */
export function magnitudeDb(eq: EQParams, hz: number): number {
  const { b0, b1, b2, a1, a2 } = coeffsFor(eq);
  const w = (2 * Math.PI * hz) / SAMPLE_RATE;
  const cw1 = Math.cos(w),  sw1 = Math.sin(w);
  const cw2 = Math.cos(2 * w), sw2 = Math.sin(2 * w);

  const numRe = b0 + b1 * cw1 + b2 * cw2;
  const numIm = -(b1 * sw1 + b2 * sw2);
  const denRe = 1 + a1 * cw1 + a2 * cw2;
  const denIm = -(a1 * sw1 + a2 * sw2);

  const numMag2 = numRe * numRe + numIm * numIm;
  const denMag2 = denRe * denRe + denIm * denIm;

  const ratio = numMag2 / denMag2;
  return 10 * Math.log10(Math.max(ratio, 1e-30));
}
