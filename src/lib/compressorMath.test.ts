import { describe, it, expect } from 'vitest';
import { kneeOutput, envelopeFollower } from './compressorMath';

describe('kneeOutput — hard knee', () => {
  it('passes signal through unchanged below threshold', () => {
    expect(kneeOutput({ inDb: -30, threshold: -20, ratio: 4, kneeWidth: 0 })).toBe(-30);
  });

  it('applies the compressed slope above threshold', () => {
    // input -10, thr -20, ratio 4 → output = -20 + (-10 - -20)/4 = -20 + 2.5 = -17.5
    expect(kneeOutput({ inDb: -10, threshold: -20, ratio: 4, kneeWidth: 0 })).toBeCloseTo(-17.5, 5);
  });

  it('returns threshold itself when input equals threshold', () => {
    expect(kneeOutput({ inDb: -20, threshold: -20, ratio: 4, kneeWidth: 0 })).toBe(-20);
  });
});

describe('kneeOutput — soft knee', () => {
  it('is C¹-continuous at the lower knee boundary (T - W/2)', () => {
    const T = -20, W = 6, ratio = 4;
    const eps = 0.001;
    const dyBelow = (kneeOutput({ inDb: T - W/2 - eps, threshold: T, ratio, kneeWidth: W }) -
                    kneeOutput({ inDb: T - W/2 - 2*eps, threshold: T, ratio, kneeWidth: W })) / eps;
    const dyAtBoundary = (kneeOutput({ inDb: T - W/2 + eps, threshold: T, ratio, kneeWidth: W }) -
                         kneeOutput({ inDb: T - W/2, threshold: T, ratio, kneeWidth: W })) / eps;
    expect(Math.abs(dyBelow - dyAtBoundary)).toBeLessThan(0.05);
  });

  it('is C¹-continuous at the upper knee boundary (T + W/2)', () => {
    const T = -20, W = 6, ratio = 4;
    const eps = 0.001;
    const dyJustBelowUpper = (kneeOutput({ inDb: T + W/2, threshold: T, ratio, kneeWidth: W }) -
                              kneeOutput({ inDb: T + W/2 - eps, threshold: T, ratio, kneeWidth: W })) / eps;
    const dyJustAboveUpper = (kneeOutput({ inDb: T + W/2 + eps, threshold: T, ratio, kneeWidth: W }) -
                              kneeOutput({ inDb: T + W/2, threshold: T, ratio, kneeWidth: W })) / eps;
    expect(Math.abs(dyJustBelowUpper - dyJustAboveUpper)).toBeLessThan(0.05);
  });

  it('matches hard knee far from threshold', () => {
    const inDb = -5, T = -20, W = 6, ratio = 4;
    const soft = kneeOutput({ inDb, threshold: T, ratio, kneeWidth: W });
    const hard = kneeOutput({ inDb, threshold: T, ratio, kneeWidth: 0 });
    expect(Math.abs(soft - hard)).toBeLessThan(0.001);
  });
});

describe('envelopeFollower', () => {
  it('returns the requested number of samples', () => {
    const out = envelopeFollower({
      signalDbAtMs: () => -30,
      threshold: -20, ratio: 4, kneeWidth: 0,
      attackMs: 10, releaseMs: 100,
      durationMs: 100, timestepMs: 1,
    });
    // 0..100 inclusive at step 1 → 101 samples
    expect(out.length).toBe(101);
  });

  it('produces zero GR when input is always below threshold', () => {
    const out = envelopeFollower({
      signalDbAtMs: () => -30,
      threshold: -20, ratio: 4, kneeWidth: 0,
      attackMs: 10, releaseMs: 100,
      durationMs: 50, timestepMs: 1,
    });
    out.forEach(s => expect(s.gr).toBe(0));
  });

  it('GR converges toward target within ~5τ of attack', () => {
    // Constant input 5 dB above threshold, target GR = 5 * (1 - 1/ratio) = 5 * 0.75 = 3.75
    const out = envelopeFollower({
      signalDbAtMs: () => -15,
      threshold: -20, ratio: 4, kneeWidth: 0,
      attackMs: 10, releaseMs: 100,
      durationMs: 100, timestepMs: 0.5,
    });
    const final = out[out.length - 1];
    // After 100 ms (10τ for 10 ms attack), should be very close to target.
    expect(final.gr).toBeCloseTo(3.75, 1);
    expect(final.targetGr).toBeCloseTo(3.75, 5);
    // Pin the time constant: after exactly one tau (10 ms), gr should be
    // ~63.2% of target (1 − e⁻¹). This catches mis-wired tau selection
    // (e.g., a bug that always uses tau=releaseMs).
    const at10ms = out.find(s => Math.abs(s.ms - 10) < 0.01);
    expect(at10ms).toBeDefined();
    expect(at10ms!.gr).toBeCloseTo(0.632 * 3.75, 1);  // ~2.37
  });

  it('GR decays to ~0 within ~5τ of release after input drops', () => {
    // First 50 ms above threshold (input -10), then drops to -40 (silent).
    const out = envelopeFollower({
      signalDbAtMs: (ms) => ms < 50 ? -10 : -40,
      threshold: -20, ratio: 4, kneeWidth: 0,
      attackMs: 5, releaseMs: 20,
      durationMs: 200, timestepMs: 0.5,
    });
    const final = out[out.length - 1];
    // After 150 ms of release (7.5τ for 20 ms), should be very near 0.
    expect(final.gr).toBeLessThan(0.05);
  });
});
