/**
 * Soft-knee compression transfer function. Returns output dB for a given input dB.
 *
 * Below T - W/2: linear unity (output = input).
 * Above T + W/2: linear compressed slope (output = T + (input - T) / ratio).
 * In the W-wide knee region: smooth quadratic transition, C¹-continuous at boundaries.
 *
 * Set kneeWidth = 0 for hard knee.
 */
export function kneeOutput(opts: {
  inDb: number;
  threshold: number;
  ratio: number;
  kneeWidth: number;
}): number {
  const { inDb, threshold: T, ratio, kneeWidth: W } = opts;
  if (W <= 0.01) return inDb < T ? inDb : T + (inDb - T) / ratio;
  if (2 * (inDb - T) < -W) return inDb;
  if (2 * (inDb - T) > W) return T + (inDb - T) / ratio;
  const k = inDb - T + W / 2;
  return inDb + ((1 / ratio - 1) * k * k) / (2 * W);
}

/**
 * Discrete-time one-pole envelope follower for visualizing compressor behavior.
 *
 * For each step, computes the target GR (input − knee output) then takes one
 * exponential step toward it with the appropriate time constant (attack while
 * approaching higher GR, release while approaching lower GR).
 *
 * The follower's output is a parameter-faithful model of compression dynamics.
 * It is NOT a frame-by-frame replica of Web Audio's DynamicsCompressorNode —
 * see spec §6 caveat.
 */
export function envelopeFollower(opts: {
  signalDbAtMs: (ms: number) => number;
  threshold: number;
  ratio: number;
  kneeWidth: number;
  attackMs: number;
  releaseMs: number;
  durationMs: number;
  timestepMs?: number;
}): { ms: number; gr: number; targetGr: number }[] {
  const {
    signalDbAtMs, threshold, ratio, kneeWidth,
    attackMs, releaseMs, durationMs, timestepMs = 0.25,
  } = opts;
  const tau_a = Math.max(0.5, attackMs);
  const tau_r = Math.max(1, releaseMs);
  const out: { ms: number; gr: number; targetGr: number }[] = [];
  let gr = 0;
  // Push initial state at ms=0 before the integration step so consumers
  // see the trajectory start at the origin, not one step in.
  {
    const inDb0 = signalDbAtMs(0);
    const outDb0 = kneeOutput({ inDb: inDb0, threshold, ratio, kneeWidth });
    const targetGr0 = Math.max(0, inDb0 - outDb0);
    out.push({ ms: 0, gr: 0, targetGr: targetGr0 });
  }
  // Tolerate fp drift on the loop bound so the final sample at ms=durationMs is included.
  for (let ms = timestepMs; ms <= durationMs + 1e-9; ms += timestepMs) {
    const inDb = signalDbAtMs(ms);
    const outDb = kneeOutput({ inDb, threshold, ratio, kneeWidth });
    const targetGr = Math.max(0, inDb - outDb);
    const tau = targetGr > gr ? tau_a : tau_r;
    gr += (targetGr - gr) * (1 - Math.exp(-timestepMs / tau));
    out.push({ ms, gr, targetGr });
  }
  return out;
}
