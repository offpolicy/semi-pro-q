import { magnitudeDb } from './biquadResponse';
import type { EQParams } from '../types';

export type Pt = readonly [number, number];

/** Catmull-Rom-to-cubic-bezier path generator. C¹-continuous through input points. */
export function smoothPath(pts: readonly Pt[], tension = 1): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0][0].toFixed(3)} ${pts[0][1].toFixed(3)}`;
  if (pts.length === 2) {
    return `M ${pts[0][0].toFixed(3)} ${pts[0][1].toFixed(3)} L ${pts[1][0].toFixed(3)} ${pts[1][1].toFixed(3)}`;
  }
  let d = `M ${pts[0][0].toFixed(3)} ${pts[0][1].toFixed(3)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1[0] + ((p2[0] - p0[0]) * tension) / 6;
    const cp1y = p1[1] + ((p2[1] - p0[1]) * tension) / 6;
    const cp2x = p2[0] - ((p3[0] - p1[0]) * tension) / 6;
    const cp2y = p2[1] - ((p3[1] - p1[1]) * tension) / 6;
    d += ` C ${cp1x.toFixed(3)} ${cp1y.toFixed(3)}, ${cp2x.toFixed(3)} ${cp2y.toFixed(3)}, ${p2[0].toFixed(3)} ${p2[1].toFixed(3)}`;
  }
  return d;
}

/** Build a logarithmic frequency-to-x mapper. */
export function logFreqMap(opts: {
  xMin: number;
  xMax: number;
  hzMin?: number;
  hzMax?: number;
}): (hz: number) => number {
  const { xMin, xMax, hzMin = 20, hzMax = 20000 } = opts;
  const lgMin = Math.log10(hzMin);
  const lgMax = Math.log10(hzMax);
  return (hz: number) =>
    xMin + ((Math.log10(hz) - lgMin) / (lgMax - lgMin)) * (xMax - xMin);
}

/** Build a dB-to-y mapper, centered at 0 dB. y grows downward (yTop < yBottom). */
export function dbY(opts: {
  yTop: number;
  yBottom: number;
  dbSpan: number;
}): (db: number) => number {
  const { yTop, yBottom, dbSpan } = opts;
  const yZero = (yTop + yBottom) / 2;
  return (db: number) => yZero - (db / dbSpan) * (yZero - yTop);
}

/**
 * Build a bidirectional fill path: regions above the zero line (y < yZero)
 * become positive subpaths anchored at yZero; regions below (y > yZero) become
 * negative subpaths. Returns one path-`d` string with multiple closed subpaths.
 *
 * The 0.3-pixel dead-band around yZero keeps zero-crossings from emitting
 * degenerate hairline subpaths.
 */
export function bidirectionalFillPath(pts: readonly Pt[], yZero: number): string {
  let d = '';
  let sign: -1 | 0 | 1 = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const cur: -1 | 0 | 1 = y < yZero - 0.3 ? 1 : y > yZero + 0.3 ? -1 : 0;
    if (cur !== sign) {
      if (sign !== 0) {
        // Close the current subpath
        d += `L ${x.toFixed(3)} ${yZero.toFixed(3)} Z `;
      }
      if (cur !== 0) {
        // Start a new subpath
        d += `M ${x.toFixed(3)} ${yZero.toFixed(3)} L ${x.toFixed(3)} ${y.toFixed(3)} `;
      }
      sign = cur;
    } else if (sign !== 0) {
      // Continue current subpath
      d += `L ${x.toFixed(3)} ${y.toFixed(3)} `;
    }
  }
  if (sign !== 0) {
    // Close the final subpath
    d += `L ${pts[pts.length - 1][0].toFixed(3)} ${yZero.toFixed(3)} Z`;
  }
  return d.trim();
}

/** Sample an EQ filter response densely across the log-frequency range. */
export function sampleEQCurve(
  eq: EQParams,
  opts: {
    xMin: number;
    xMax: number;
    fy: (db: number) => number;
    nSamples?: number;
    hzMin?: number;
    hzMax?: number;
  },
): Pt[] {
  const { xMin, xMax, fy, nSamples = 400, hzMin = 20, hzMax = 20000 } = opts;
  const lgMin = Math.log10(hzMin);
  const lgMax = Math.log10(hzMax);
  const fx = logFreqMap({ xMin, xMax, hzMin, hzMax });
  const out: Pt[] = [];
  for (let i = 0; i <= nSamples; i++) {
    const lg = lgMin + (i / nSamples) * (lgMax - lgMin);
    const hz = Math.pow(10, lg);
    out.push([fx(hz), fy(magnitudeDb(eq, hz))]);
  }
  return out;
}

/** Emit the SVG `<filter>` markup for a soft bloom. Compose via dangerouslySetInnerHTML. */
export function bloomFilterDef(uid: string, stdDeviation = 0.9): string {
  return `<filter id="bloom-${uid}" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur in="SourceGraphic" stdDeviation="${stdDeviation}" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}
