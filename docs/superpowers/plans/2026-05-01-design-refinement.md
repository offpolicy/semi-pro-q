# semi-pro-q Design Refinement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring semi-pro-q's visual design into the warm sister-app family while replicating Pro-Q 4 / Pro-C 2 fidelity inside the drill display panels.

**Architecture:** Plugin-in-warm-room — page chrome adopts the ink + brass + paper palette and Fraunces+Inter type system shared with attune and rushing-dragging; the EQ and compressor displays are dark recessed plugin panels rendered with shared `curveRender` primitives (Catmull-Rom-to-bezier smoothing, multi-pass curve glow, SVG bloom filter, dense sampling). Compressor math lives in a parameter-faithful `compressorMath` module (knee transfer + one-pole envelope follower).

**Tech Stack:** React 19 + TypeScript + Vite 8 + Tailwind v4 + Vitest 3 + Web Audio API. New dep: `@fontsource/fraunces`. `@testing-library/react` + `jsdom` already installed.

**Spec:** [`docs/superpowers/specs/2026-05-01-design-refinement.md`](../specs/2026-05-01-design-refinement.md). Where this plan and the spec disagree, the spec wins — fix the plan.

---

## File Structure

| File | Status | Purpose |
|---|---|---|
| `package.json` | modify | Add `@fontsource/fraunces` |
| `src/index.css` | modify | New tokens (ink/brass/paper/device/signal-cyan/signal-brass), Fraunces imports, tactile component classes, page warm radial glow, named easing |
| `src/lib/biquadResponse.ts` | keep | Unchanged. Existing `magnitudeDb` is the single source of EQ frequency-response math |
| `src/lib/curveRender.ts` | create | `smoothPath`, `logFreqMap`, `dbY`, `bidirectionalFillPath`, `sampleEQCurve`, `bloomFilterDef` |
| `src/lib/curveRender.test.ts` | create | Tests for all primitives |
| `src/lib/compressorMath.ts` | create | `kneeOutput`, `envelopeFollower` |
| `src/lib/compressorMath.test.ts` | create | Continuity, monotonicity, convergence tests |
| `src/audio/audioEngine.ts` | modify | Insert `preAnalyser` between source and effect chain; add pre+post live data subscription; add static pre-spectrum snapshot getter |
| `src/components/PluginPanel.tsx` | create | Reusable `PluginPanel`, `PanelRail`, `ChipStrip` building blocks |
| `src/components/EQPanel.tsx` | create | Main EQ drill display; replaces `CurveDisplay` |
| `src/components/EQAnswerTile.tsx` | create | EQ option mini-Pro-Q tile |
| `src/components/CompPanel.tsx` | create | Main compressor display |
| `src/components/CompAnswerTile.tsx` | create | Compressor option tile (knee + envelope) |
| `src/components/MetaStrip.tsx` | modify | Warm chrome: Fraunces breadcrumb home, brass take/level pill, settings cog |
| `src/components/TransportRow.tsx` | modify | Warm chrome buttons + cyan listening dot |
| `src/components/StatsStrip.tsx` | modify | Warm chrome footer (paper-muted labels, brass numbers) |
| `src/components/SettingsDrawer.tsx` | modify | Warm reskin |
| `src/components/FirstVisitPrimer.tsx` | modify | Warm reskin |
| `src/views/Home.tsx` | modify | Warm shell, Fraunces masthead |
| `src/views/DrillPage.tsx` | modify | Use new EQPanel/CompPanel/EQAnswerTile/CompAnswerTile; remove old imports |
| `src/components/CurveDisplay.tsx` | delete | Superseded by `EQPanel` |
| `src/components/AnswerTile.tsx` | delete | Superseded by `EQAnswerTile` + `CompAnswerTile` |
| `src/components/index.ts` | modify | Update re-exports |

---

## Task Order Rationale

The new lib + components are built **alongside** the old ones (Tasks 2–9) using the new color tokens, then the chrome components are migrated (Tasks 10–13), then `Home` (14), then `DrillPage` swaps to the new components in a single coordinated commit (Task 15). The old tokens stay in `index.css` until Task 16 cleanup, so the app keeps building and rendering throughout. New components reference new tokens; legacy components reference legacy tokens; the index.css holds both during the migration.

---

### Task 1: Foundation — palette tokens, Fraunces, tactile CSS

**Files:**
- Modify: `package.json`
- Modify: `src/index.css`

- [ ] **Step 1.1: Install @fontsource/fraunces**

Run: `npm install @fontsource/fraunces`
Expected: `package.json` gets `"@fontsource/fraunces": "^X.Y.Z"` under `dependencies`; `package-lock.json` updates.

- [ ] **Step 1.2: Add Fraunces imports + new tokens + tactile classes to `src/index.css`**

Edit `src/index.css`. Keep ALL existing legacy tokens (`--color-console-*`, `--color-signal-*`, `--color-ok-*`, `--color-mono-*`) intact; this task is purely additive. The legacy tokens get removed in Task 16.

After the existing `@import "@fontsource/inter/700.css";` line, add:

```css
@import "@fontsource/fraunces/400.css";
@import "@fontsource/fraunces/400-italic.css";
@import "@fontsource/fraunces/500.css";
```

Inside the existing `@theme { ... }` block, add (after existing tokens):

```css
  /* ── Sister-app warm palette (page chrome) ─────────────── */
  --color-ink-950: #07060d;
  --color-ink-900: #0e0d18;
  --color-ink-850: #1a1828;
  --color-ink-800: #25223a;
  --color-ink-700: #3a3552;

  --color-brass-300: #f3d59c;
  --color-brass-400: #e8b86a;
  --color-brass-500: #cc9846;
  --color-brass-600: #996f2f;

  --color-paper:        #ece6d7;
  --color-paper-muted:  #b0a999;
  --color-paper-faint:  #807a6c;

  /* ── Plugin-panel device interior (Pro-Q / Pro-C surface) */
  --color-device-ink-A:     #0a0b0e;
  --color-device-ink-B:     #060709;
  --color-device-grid-major: #1d2230;
  --color-device-grid-minor: #11141a;
  --color-device-grid-half:  #0d1015;
  --color-device-rail-text:  #5b6573;
  --color-device-axis-text:  #a4adb8;

  --color-signal-cyan-300:  #a8dcff;
  --color-signal-cyan-400:  #6ec1ff;
  --color-signal-brass-300: #f3d59c;  /* alias for in-panel brass curve */
  --color-signal-brass-400: #e8b86a;

  /* ── Type ──────────────────────────────────────────────── */
  --font-display: "Fraunces", "Times New Roman", serif;

  /* ── Named easing ──────────────────────────────────────── */
  --ease-settle: cubic-bezier(0.4, 0, 0.2, 1);
```

Replace the existing `body { margin: 0; }` block with:

```css
body {
  margin: 0;
  background:
    radial-gradient(
      ellipse 80% 60% at 50% 0%,
      color-mix(in oklch, var(--color-brass-600) 8%, transparent) 0%,
      transparent 60%
    ),
    var(--color-ink-900);
  color: var(--color-paper);
}
```

(The existing `:root { background: var(--color-console-950); ... }` rule still applies for the legacy chrome — leave it untouched. Body's gradient overrides.)

After all existing rules, add a new `@layer components` block:

```css
@layer components {
  .plugin-panel {
    background:
      radial-gradient(ellipse at 50% 0%, rgba(110,193,255,0.05), transparent 55%),
      linear-gradient(180deg, var(--color-device-ink-A), var(--color-device-ink-B));
    border: 1px solid #1a1d24;
    border-radius: 8px;
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,0.04),
      inset 0 -1px 0 rgba(0,0,0,0.7),
      0 14px 30px -16px rgba(0,0,0,0.85);
    overflow: hidden;
  }
  .plugin-rail {
    display: flex;
    justify-content: space-between;
    padding: 8px 12px;
    border-bottom: 1px solid #14171c;
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--color-device-rail-text);
  }
  .plugin-rail .live { color: var(--color-signal-cyan-400); }
  .plugin-rail .live::before { content: '●'; margin-right: 5px; }
  .plugin-rail .live.brass { color: var(--color-signal-brass-400); }
  .plugin-canvas {
    position: relative;
  }
  .plugin-canvas::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent);
    pointer-events: none;
    z-index: 1;
  }
  .chip-strip {
    display: flex;
    border-top: 1px solid #14171c;
    background: linear-gradient(180deg, #07080a, #050608);
  }
  .chip-strip .chip {
    flex: 1;
    padding: 9px 12px;
    border-right: 1px solid #14171c;
    font-size: 9.5px;
    letter-spacing: 0.20em;
    text-transform: uppercase;
    color: var(--color-device-rail-text);
  }
  .chip-strip .chip:last-child { border-right: none; }
  .chip-strip .chip .v {
    display: block;
    font-size: 14px;
    color: #e7eaef;
    letter-spacing: 0.01em;
    font-feature-settings: "tnum";
    margin-top: 3px;
    font-weight: 500;
    text-transform: none;
  }
  .chip-strip .chip.dim .v { color: #2d343f; }

  .tile-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 9px 14px 7px;
    border-bottom: 1px solid #14171c;
    background: linear-gradient(180deg, #1f1c2e, #15131f);
  }
  .tile-canvas {
    position: relative;
    background:
      radial-gradient(ellipse at 50% 0%, rgba(110,193,255,0.04), transparent 55%),
      linear-gradient(180deg, var(--color-device-ink-A), var(--color-device-ink-B));
  }
  .tile-canvas::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent);
    pointer-events: none;
  }
  .tile-canvas.brass {
    background:
      radial-gradient(ellipse at 50% 0%, rgba(232,184,106,0.04), transparent 55%),
      linear-gradient(180deg, var(--color-device-ink-A), var(--color-device-ink-B));
  }
  .tile-chips {
    display: flex;
    border-top: 1px solid #14171c;
    background: linear-gradient(180deg, #07080a, #050608);
  }
  .tile-chips .chip {
    flex: 1;
    padding: 7px 10px;
    border-right: 1px solid #14171c;
    font-size: 8.5px;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--color-device-rail-text);
  }
  .tile-chips .chip:last-child { border-right: none; }
  .tile-chips .chip .v {
    display: block;
    font-size: 12px;
    color: #e7eaef;
    font-feature-settings: "tnum";
    margin-top: 2px;
    font-weight: 500;
    text-transform: none;
    letter-spacing: 0.01em;
  }
  .tile-chips .chip.dim .v { color: #2d343f; }
}
```

- [ ] **Step 1.3: Verify build**

Run: `npm run build`
Expected: PASS. CSS compiles, Tailwind v4 picks up new tokens. No TS errors.

- [ ] **Step 1.4: Run existing tests to confirm no regression**

Run: `npm run test:run`
Expected: All existing `takeEngine.test.ts` tests pass.

- [ ] **Step 1.5: Commit**

```bash
git add package.json package-lock.json src/index.css
git commit -m "feat(theme): add warm sister-app palette, Fraunces, plugin-panel CSS layer"
```

---

### Task 2: Rendering primitives (`curveRender.ts`)

**Files:**
- Create: `src/lib/curveRender.ts`
- Create: `src/lib/curveRender.test.ts`

- [ ] **Step 2.1: Write failing test for `smoothPath`**

Create `src/lib/curveRender.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import {
  smoothPath, logFreqMap, dbY, bidirectionalFillPath, sampleEQCurve, bloomFilterDef,
} from './curveRender';
import type { EQParams } from '../types';

describe('smoothPath', () => {
  it('returns empty string for empty input', () => {
    expect(smoothPath([])).toBe('');
  });

  it('returns just M command for single point', () => {
    expect(smoothPath([[1, 2]])).toBe('M 1.000 2.000');
  });

  it('returns M then L for two points', () => {
    expect(smoothPath([[0, 0], [10, 5]])).toBe('M 0.000 0.000 L 10.000 5.000');
  });

  it('starts with M, then emits N-1 cubic-bezier C segments', () => {
    const pts: [number, number][] = [[0, 0], [10, 5], [20, -5], [30, 0]];
    const d = smoothPath(pts);
    expect(d.startsWith('M ')).toBe(true);
    const cCount = (d.match(/ C /g) || []).length;
    expect(cCount).toBe(pts.length - 1);
  });

  it('passes through every input point exactly (Catmull-Rom interpolation)', () => {
    const pts: [number, number][] = [[0, 0], [5, 10], [10, 0], [15, -5]];
    const d = smoothPath(pts);
    // Endpoints of each C segment are the input points. Last numbers in each C are the endpoint.
    pts.slice(1).forEach(([x, y]) => {
      expect(d).toContain(` ${x.toFixed(3)} ${y.toFixed(3)}`);
    });
  });
});
```

- [ ] **Step 2.2: Run test to verify it fails**

Run: `npx vitest run src/lib/curveRender.test.ts`
Expected: FAIL with "Cannot find module './curveRender'".

- [ ] **Step 2.3: Implement `curveRender.ts` with `smoothPath`**

Create `src/lib/curveRender.ts`:

```ts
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
```

- [ ] **Step 2.4: Run test to verify it passes**

Run: `npx vitest run src/lib/curveRender.test.ts`
Expected: 5 passing tests.

- [ ] **Step 2.5: Add tests for `logFreqMap`**

Append to `src/lib/curveRender.test.ts`:

```ts
describe('logFreqMap', () => {
  it('maps hzMin to xMin and hzMax to xMax', () => {
    const fx = logFreqMap({ xMin: 0, xMax: 1000, hzMin: 20, hzMax: 20000 });
    expect(fx(20)).toBeCloseTo(0, 5);
    expect(fx(20000)).toBeCloseTo(1000, 5);
  });

  it('places 1k Hz roughly at the geometric center for a 20–20k range', () => {
    const fx = logFreqMap({ xMin: 0, xMax: 1000 });
    // 1000 Hz log10 = 3; range log10(20) ≈ 1.30, log10(20000) = 4.30; center is at (3 - 1.30) / 3 ≈ 0.567
    expect(fx(1000)).toBeCloseTo(566.67, 1);
  });

  it('uses default hzMin=20 hzMax=20000 when omitted', () => {
    const fx = logFreqMap({ xMin: 0, xMax: 100 });
    expect(fx(20)).toBeCloseTo(0, 5);
    expect(fx(20000)).toBeCloseTo(100, 5);
  });
});
```

- [ ] **Step 2.6: Implement `logFreqMap`**

Append to `src/lib/curveRender.ts`:

```ts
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
```

Run: `npx vitest run src/lib/curveRender.test.ts`
Expected: 8 passing tests.

- [ ] **Step 2.7: Add tests + impl for `dbY`**

Append to `src/lib/curveRender.test.ts`:

```ts
describe('dbY', () => {
  it('maps 0 dB to the vertical center of the range', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    expect(fy(0)).toBe(100);
  });

  it('maps +dbSpan to yTop and -dbSpan to yBottom', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    expect(fy(12)).toBe(0);
    expect(fy(-12)).toBe(200);
  });

  it('is linear within the span', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    expect(fy(6)).toBe(50);
    expect(fy(-6)).toBe(150);
  });
});
```

Append to `src/lib/curveRender.ts`:

```ts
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
```

Run: `npx vitest run src/lib/curveRender.test.ts`
Expected: 11 passing tests.

- [ ] **Step 2.8: Add tests + impl for `bidirectionalFillPath`**

Append to `src/lib/curveRender.test.ts`:

```ts
describe('bidirectionalFillPath', () => {
  it('returns empty string for points all at zero', () => {
    const pts: [number, number][] = [[0, 100], [10, 100], [20, 100]];
    expect(bidirectionalFillPath(pts, 100)).toBe('');
  });

  it('produces an M..Z subpath for a positive bump', () => {
    // y < yZero means above the zero line (positive dB). yZero=100.
    const pts: [number, number][] = [[0, 100], [5, 80], [10, 100]];
    const d = bidirectionalFillPath(pts, 100);
    expect(d.startsWith('M ')).toBe(true);
    expect(d.trim().endsWith('Z')).toBe(true);
  });

  it('produces two separate subpaths for a positive bump followed by a negative dip', () => {
    const pts: [number, number][] = [[0, 100], [5, 80], [10, 100], [15, 120], [20, 100]];
    const d = bidirectionalFillPath(pts, 100);
    const mCount = (d.match(/M /g) || []).length;
    expect(mCount).toBe(2);
  });
});
```

Append to `src/lib/curveRender.ts`:

```ts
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
  let started = false;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const cur: -1 | 0 | 1 = y < yZero - 0.3 ? 1 : y > yZero + 0.3 ? -1 : 0;
    if (cur !== 0 && sign === 0) {
      d += `M ${x.toFixed(3)} ${yZero.toFixed(3)} L ${x.toFixed(3)} ${y.toFixed(3)} `;
      sign = cur;
      started = true;
    } else if (cur === sign) {
      d += `L ${x.toFixed(3)} ${y.toFixed(3)} `;
    } else if (cur !== sign && sign !== 0) {
      d += `L ${x.toFixed(3)} ${yZero.toFixed(3)} Z `;
      sign = 0;
      if (cur !== 0) {
        d += `M ${x.toFixed(3)} ${yZero.toFixed(3)} L ${x.toFixed(3)} ${y.toFixed(3)} `;
        sign = cur;
      }
    }
  }
  if (sign !== 0 && started) {
    d += `L ${pts[pts.length - 1][0].toFixed(3)} ${yZero.toFixed(3)} Z`;
  }
  return d.trim();
}
```

Run: `npx vitest run src/lib/curveRender.test.ts`
Expected: 14 passing tests.

- [ ] **Step 2.9: Add tests + impl for `sampleEQCurve` and `bloomFilterDef`**

Append to `src/lib/curveRender.test.ts`:

```ts
describe('sampleEQCurve', () => {
  it('returns the requested number of points + 1', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    const eq: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const pts = sampleEQCurve(eq, { xMin: 0, xMax: 1000, fy, nSamples: 100 });
    expect(pts.length).toBe(101);
  });

  it('peaks near the center frequency for a peaking filter', () => {
    const fy = dbY({ yTop: 0, yBottom: 200, dbSpan: 12 });
    const eq: EQParams = { type: 'peak', freq: 1000, gain: 6, q: 1 };
    const pts = sampleEQCurve(eq, { xMin: 0, xMax: 1000, fy, nSamples: 400 });
    // y is smallest (most up) at the peak.
    let minY = Infinity, minIx = -1;
    pts.forEach(([, y], i) => { if (y < minY) { minY = y; minIx = i; } });
    // 1k Hz at default 20–20k log range is at ~57% across.
    expect(minIx / 400).toBeGreaterThan(0.5);
    expect(minIx / 400).toBeLessThan(0.65);
  });
});

describe('bloomFilterDef', () => {
  it('returns an SVG <filter> string with the given uid', () => {
    const s = bloomFilterDef('my-id', 0.9);
    expect(s).toContain('id="bloom-my-id"');
    expect(s).toContain('feGaussianBlur');
    expect(s).toContain('stdDeviation="0.9"');
    expect(s).toContain('feMerge');
  });
});
```

Append to `src/lib/curveRender.ts`:

```ts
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
```

Run: `npx vitest run src/lib/curveRender.test.ts`
Expected: 17 passing tests.

- [ ] **Step 2.10: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS, no errors.

- [ ] **Step 2.11: Commit**

```bash
git add src/lib/curveRender.ts src/lib/curveRender.test.ts
git commit -m "feat(lib): add curveRender primitives — smoothPath, logFreqMap, dbY, bidirectionalFillPath, sampleEQCurve, bloomFilterDef"
```

---

### Task 3: Compressor math (`compressorMath.ts`)

**Files:**
- Create: `src/lib/compressorMath.ts`
- Create: `src/lib/compressorMath.test.ts`

- [ ] **Step 3.1: Write failing tests for `kneeOutput`**

Create `src/lib/compressorMath.test.ts`:

```ts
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
    // Far enough below knee region: pure unity slope.
    const dyBelow = (kneeOutput({ inDb: T - W/2 - eps, threshold: T, ratio, kneeWidth: W }) -
                    kneeOutput({ inDb: T - W/2 - 2*eps, threshold: T, ratio, kneeWidth: W })) / eps;
    // Just inside knee: should approach unity slope (1) at the lower edge.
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
    // Approaches 1/ratio = 0.25 above; should match continuously.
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
```

- [ ] **Step 3.2: Run tests to verify they fail**

Run: `npx vitest run src/lib/compressorMath.test.ts`
Expected: FAIL with "Cannot find module './compressorMath'".

- [ ] **Step 3.3: Implement `compressorMath.ts`**

Create `src/lib/compressorMath.ts`:

```ts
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
  for (let ms = 0; ms <= durationMs + 1e-9; ms += timestepMs) {
    const inDb = signalDbAtMs(ms);
    const outDb = kneeOutput({ inDb, threshold, ratio, kneeWidth });
    const targetGr = Math.max(0, inDb - outDb);
    const tau = targetGr > gr ? tau_a : tau_r;
    gr += (targetGr - gr) * (1 - Math.exp(-timestepMs / tau));
    out.push({ ms, gr, targetGr });
  }
  return out;
}
```

- [ ] **Step 3.4: Run tests to verify they pass**

Run: `npx vitest run src/lib/compressorMath.test.ts`
Expected: 9 passing tests.

- [ ] **Step 3.5: TypeScript check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 3.6: Commit**

```bash
git add src/lib/compressorMath.ts src/lib/compressorMath.test.ts
git commit -m "feat(lib): add compressorMath — kneeOutput + envelopeFollower"
```

---

### Task 4: PluginPanel layout primitives

**Files:**
- Create: `src/components/PluginPanel.tsx`

- [ ] **Step 4.1: Implement `PluginPanel.tsx`**

Create `src/components/PluginPanel.tsx`:

```tsx
import type { ReactNode } from 'react';

type PanelProps = {
  className?: string;
  children: ReactNode;
};

/** Reusable plugin-panel wrapper. Applies the .plugin-panel CSS layer (recessed dark surface). */
export function PluginPanel({ className, children }: PanelProps) {
  return <div className={`plugin-panel ${className ?? ''}`}>{children}</div>;
}

type RailProps = {
  left: ReactNode;
  liveLabel?: string;          // e.g. "live" — shown with bullet
  liveColor?: 'cyan' | 'brass'; // default cyan
};

export function PanelRail({ left, liveLabel = 'live', liveColor = 'cyan' }: RailProps) {
  return (
    <div className="plugin-rail">
      <div>{left}</div>
      <div className={`live ${liveColor === 'brass' ? 'brass' : ''}`}>{liveLabel}</div>
    </div>
  );
}

export type Chip = {
  label: string;
  value: string;
  dim?: boolean;
};

type ChipStripProps = {
  chips: Chip[];
  /** Tile-style chips have smaller type. */
  variant?: 'panel' | 'tile';
};

export function ChipStrip({ chips, variant = 'panel' }: ChipStripProps) {
  const cls = variant === 'tile' ? 'tile-chips' : 'chip-strip';
  return (
    <div className={cls}>
      {chips.map((c, i) => (
        <div key={i} className={`chip ${c.dim ? 'dim' : ''}`}>
          {c.label}
          <span className="v">{c.value}</span>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4.2: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4.3: Commit**

```bash
git add src/components/PluginPanel.tsx
git commit -m "feat(components): add PluginPanel + PanelRail + ChipStrip primitives"
```

---

### Task 5: AudioEngine extensions — pre-AnalyserNode, RMS, static spectrum snapshot

**Files:**
- Modify: `src/audio/audioEngine.ts`

- [ ] **Step 5.1: Add new exported types and live-data subscription**

Edit `src/audio/audioEngine.ts`. Replace the top of the file (above the class declaration) with:

```ts
import type { CompParams, EffectId, EffectParams, EQParams } from '../types';

/** Single live-data tick: pre/post FFT bins + pre/post RMS in dB. */
export type LiveData = {
  preSpectrum: Float32Array;
  postSpectrum: Float32Array;
  preRmsDb: number;
  postRmsDb: number;
};

type SpectrumCb = (bins: Float32Array) => void;
type LiveCb = (data: LiveData) => void;
```

Replace the private fields block at the top of the class (around lines 6–24 of the original) with:

```ts
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private clipUrl: string | null = null;

  // Graph: source -> preAnalyser -> [bypassGain | effectGain -> effectNode] -> postAnalyser -> destination
  private source: AudioBufferSourceNode | null = null;
  private preAnalyser: AnalyserNode | null = null;
  private bypassGain: GainNode | null = null;
  private effectGain: GainNode | null = null;
  private effectNode: BiquadFilterNode | DynamicsCompressorNode | null = null;
  private postAnalyser: AnalyserNode | null = null;

  private bypassed = false;
  private currentEffect: EffectId = 'eq';
  private rafId: number | null = null;
  private spectrumCb: SpectrumCb | null = null;
  private liveCb: LiveCb | null = null;

  private staticSpectrum: Float32Array | null = null;
  private playStartedAt: number | null = null;

  private _makeupGain = 1;
```

Replace the original `analyser` references throughout the file with `postAnalyser`. There are usages in:
- `applyEffect`: `if (this.effectGain && this.analyser && this.effectNode) { ... this.effectNode.connect(this.analyser); }` → replace `this.analyser` with `this.postAnalyser`.
- `startLoop`: the analyser creation block, and the connections.
- `dispose`: the analyser disconnection.
- Spectrum loop: `startSpectrumLoop` reads from `this.analyser` → use `this.postAnalyser`.

Inside `startLoop`, replace the analyser-creation block:

```ts
    if (!this.postAnalyser) {
      this.postAnalyser = ctx.createAnalyser();
      this.postAnalyser.fftSize = 2048;
      this.postAnalyser.smoothingTimeConstant = 0.7;
      this.postAnalyser.connect(ctx.destination);
    }
    if (!this.preAnalyser) {
      this.preAnalyser = ctx.createAnalyser();
      this.preAnalyser.fftSize = 2048;
      this.preAnalyser.smoothingTimeConstant = 0.7;
    }
```

Replace the source connection block (`this.source.connect(this.bypassGain); this.source.connect(this.effectGain);`) with:

```ts
    // source → preAnalyser → tee into bypass / effect branches
    this.source.connect(this.preAnalyser);
    try { this.preAnalyser.disconnect(); } catch {}
    this.preAnalyser.connect(this.bypassGain);
    this.preAnalyser.connect(this.effectGain);
```

(Remove the original `this.source.connect(this.bypassGain); this.source.connect(this.effectGain);` lines.)

After `this.source.start();`, replace `this.startSpectrumLoop();` with:

```ts
    this.playStartedAt = performance.now();
    this.staticSpectrum = null;
    this.startRafLoop();
```

- [ ] **Step 5.2: Replace spectrum loop with rich live-data RAF loop**

Replace the existing `startSpectrumLoop` and `stopSpectrumLoop` with:

```ts
  private startRafLoop(): void {
    if (!this.postAnalyser) return;
    this.stopRafLoop();
    const post = this.postAnalyser;
    const pre = this.preAnalyser;
    const postBins = new Float32Array(post.frequencyBinCount);
    const preBins = pre ? new Float32Array(pre.frequencyBinCount) : null;
    const postTime = new Float32Array(post.fftSize);
    const preTime = pre ? new Float32Array(pre.fftSize) : null;

    const tick = () => {
      const haveListener = this.spectrumCb || this.liveCb;
      if (!haveListener) {
        this.rafId = null;
        return;
      }
      post.getFloatFrequencyData(postBins);
      if (this.spectrumCb) this.spectrumCb(postBins);
      if (this.liveCb && pre && preBins && preTime) {
        pre.getFloatFrequencyData(preBins);
        post.getFloatTimeDomainData(postTime);
        pre.getFloatTimeDomainData(preTime);
        const preRmsDb = rmsDb(preTime);
        const postRmsDb = rmsDb(postTime);
        this.liveCb({ preSpectrum: preBins, postSpectrum: postBins, preRmsDb, postRmsDb });
        // Snapshot static pre-spectrum once after ~400 ms of warm-up.
        if (
          !this.staticSpectrum &&
          this.playStartedAt !== null &&
          performance.now() - this.playStartedAt > 400
        ) {
          this.staticSpectrum = new Float32Array(preBins);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopRafLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
```

Add at the bottom of the file (after the class), as a free function:

```ts
function rmsDb(buf: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / buf.length);
  return 20 * Math.log10(Math.max(rms, 1e-6));
}
```

Update the existing `onSpectrum` method's call from `startSpectrumLoop()` to `startRafLoop()`, and `stopSpectrumLoop()` to `stopRafLoop()`. Also update `if (this.analyser)` to `if (this.postAnalyser)`.

Add a new method right after `onSpectrum`:

```ts
  /** Subscribe to rich live data (pre + post spectrum + pre + post RMS). */
  onLiveData(cb: LiveCb): () => void {
    this.liveCb = cb;
    if (this.postAnalyser) this.startRafLoop();
    return () => {
      if (this.liveCb === cb) {
        this.liveCb = null;
        if (!this.spectrumCb) this.stopRafLoop();
      }
    };
  }

  /** Snapshot of the source's pre-effect spectrum. Becomes available ~400 ms after startLoop. */
  getStaticSpectrum(): Float32Array | null {
    return this.staticSpectrum;
  }
```

Update `dispose` to also disconnect/null `preAnalyser`:

```ts
    if (this.preAnalyser) {
      try { this.preAnalyser.disconnect(); } catch {}
      this.preAnalyser = null;
    }
    if (this.postAnalyser) {
      try { this.postAnalyser.disconnect(); } catch {}
      this.postAnalyser = null;
    }
```

(Replace the existing `this.analyser` disconnect block.)

Update `stop()` to call `stopRafLoop()` instead of `stopSpectrumLoop()`.

Update `applyEffect`:
- Replace `this.effectGain && this.analyser && this.effectNode` with `this.effectGain && this.postAnalyser && this.effectNode`.
- Replace `this.effectNode.connect(this.analyser)` with `this.effectNode.connect(this.postAnalyser)`.

Inside `startLoop`, after creating bypassGain / effectGain, replace the connections to/from `this.analyser` with `this.postAnalyser`. Specifically: `this.bypassGain.connect(this.analyser)` → `this.bypassGain.connect(this.postAnalyser)`; `this.effectNode.connect(this.analyser)` → `this.effectNode.connect(this.postAnalyser)`; `this.effectGain.connect(this.analyser)` → `this.effectGain.connect(this.postAnalyser)`.

- [ ] **Step 5.3: Type check**

Run: `npx tsc --noEmit`
Expected: PASS. Any remaining `this.analyser` reference will surface as an error — fix it to `this.postAnalyser`.

- [ ] **Step 5.4: Run existing tests + build**

Run: `npm run test:run`
Expected: All takeEngine tests still pass. (audioEngine has no direct tests but is imported via DrillPage.)

Run: `npm run build`
Expected: PASS.

- [ ] **Step 5.5: Commit**

```bash
git add src/audio/audioEngine.ts
git commit -m "feat(audio): split into pre + post AnalyserNodes; add live-data subscription + static spectrum snapshot"
```

---

### Task 6: EQPanel (main EQ drill display)

**Files:**
- Create: `src/components/EQPanel.tsx`

- [ ] **Step 6.1: Implement `EQPanel.tsx`**

Create `src/components/EQPanel.tsx`:

```tsx
import { useMemo } from 'react';
import type { EQParams } from '../types';
import { magnitudeDb } from '../lib/biquadResponse';
import {
  bidirectionalFillPath,
  bloomFilterDef,
  dbY,
  logFreqMap,
  sampleEQCurve,
  smoothPath,
} from '../lib/curveRender';
import { ChipStrip, PanelRail, PluginPanel, type Chip } from './PluginPanel';

const W = 880;
const H = 280;
const PAD_L = 40, PAD_R = 40, PAD_T = 22, PAD_B = 32;
const DB_SPAN = 12;

const DECADES = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
const HALF_DEC = [30, 70, 150, 300, 700, 1500, 3000, 7000, 15000];
const EMPHASIZED = new Set([100, 1000, 10000]);
const FREQ_LABELS: Record<number, string> = {
  50: '50', 100: '100', 200: '200', 500: '500',
  1000: '1k', 2000: '2k', 5000: '5k', 10000: '10k',
};

type Props = {
  /** EQ parameters to overlay (curve + band point). Null during listening, set during reveal. */
  eq: EQParams | null;
  /** Live pre-effect spectrum bins (dB). */
  preSpectrum: Float32Array | null;
  /** Live post-effect spectrum bins (dB). */
  postSpectrum: Float32Array | null;
  /** Sample rate (used to map FFT bins to Hz). */
  sampleRate: number;
  className?: string;
};

export function EQPanel({ eq, preSpectrum, postSpectrum, sampleRate, className }: Props) {
  const xMin = PAD_L, xMax = W - PAD_R;
  const yTop = PAD_T, yBottom = H - PAD_B;
  const fx = useMemo(() => logFreqMap({ xMin, xMax }), []);
  const fy = useMemo(() => dbY({ yTop, yBottom, dbSpan: DB_SPAN }), []);
  const yZero = (yTop + yBottom) / 2;

  const curveData = useMemo(() => {
    if (!eq) return null;
    const pts = sampleEQCurve(eq, { xMin, xMax, fy, nSamples: 400 });
    return {
      d: smoothPath(pts),
      fillD: bidirectionalFillPath(pts, yZero),
      bandX: fx(eq.freq),
      bandY: eq.type === 'cut-l' || eq.type === 'cut-h' ? yZero : fy(eq.gain),
    };
  }, [eq, fx, fy, yZero]);

  const preD = spectrumPath(preSpectrum, sampleRate, fx, yBottom, yTop);
  const postD = spectrumPath(postSpectrum, sampleRate, fx, yBottom, yTop);

  const chips: Chip[] = eq
    ? [
        { label: 'band 1', value: eqTypeLabel(eq.type) },
        { label: 'freq', value: fmtFreq(eq.freq) },
        { label: 'gain', value: eq.type === 'cut-l' || eq.type === 'cut-h' ? '—' : fmtGain(eq.gain), dim: eq.type === 'cut-l' || eq.type === 'cut-h' },
        { label: 'q', value: eq.q.toFixed(1) },
        { label: 'slope', value: eq.type === 'cut-l' || eq.type === 'cut-h' ? '12 dB/oct' : '—', dim: !(eq.type === 'cut-l' || eq.type === 'cut-h') },
      ]
    : [
        { label: 'band 1', value: '—', dim: true },
        { label: 'freq', value: '—', dim: true },
        { label: 'gain', value: '—', dim: true },
        { label: 'q', value: '—', dim: true },
        { label: 'slope', value: '—', dim: true },
      ];

  return (
    <PluginPanel className={className}>
      <PanelRail
        left={<>eq · single band · pre + post spectrum</>}
        liveLabel="live"
        liveColor="cyan"
      />
      <div className="plugin-canvas">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          shapeRendering="geometricPrecision"
          style={{ display: 'block', width: '100%', height: H }}
        >
          <defs dangerouslySetInnerHTML={{ __html: `
            <linearGradient id="eq-curveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-400)" stop-opacity="0.32"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-400)" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="eq-preFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-400)" stop-opacity="0.10"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-400)" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="eq-postFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-300)" stop-opacity="0.22"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-300)" stop-opacity="0"/>
            </linearGradient>
            ${bloomFilterDef('eq-main', 0.9)}
          ` }} />

          {/* Half-decade gridlines */}
          {HALF_DEC.map(hz => (
            <line key={`h-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-half)" strokeWidth={1} />
          ))}
          {/* Decade gridlines */}
          {DECADES.map(hz => (
            <line key={`d-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom}
              stroke={EMPHASIZED.has(hz) ? 'var(--color-device-grid-major)' : 'var(--color-device-grid-minor)'} strokeWidth={1} />
          ))}
          {/* dB gridlines */}
          {[12, 6, -6, -12].map(db => (
            <line key={`dB-${db}`} x1={xMin} y1={fy(db)} x2={xMax} y2={fy(db)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
          ))}
          {/* 0 dB emphasized */}
          <line x1={xMin} y1={yZero} x2={xMax} y2={yZero} stroke="var(--color-device-grid-major)" strokeWidth={1} />

          {/* Pre-spectrum (dim) */}
          {preD && <path d={preD} fill="url(#eq-preFill)" />}
          {/* Post-spectrum (brighter) */}
          {postD && <path d={postD} fill="url(#eq-postFill)" />}

          {/* EQ curve fill */}
          {curveData?.fillD && <path d={curveData.fillD} fill="url(#eq-curveFill)" />}

          {/* EQ curve glow stack */}
          {curveData && <>
            <path d={curveData.d} stroke="var(--color-signal-cyan-400)" strokeOpacity={0.20} strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#bloom-eq-main)" />
            <path d={curveData.d} stroke="var(--color-signal-cyan-300)" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d={curveData.d} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={0.8} fill="none" />
          </>}

          {/* Numbered band point */}
          {curveData && eq && (eq.type === 'peak' || eq.type === 'shelf-l' || eq.type === 'shelf-h') && <>
            <circle cx={curveData.bandX} cy={curveData.bandY} r={14} fill="var(--color-signal-cyan-400)" fillOpacity={0.18} />
            <circle cx={curveData.bandX} cy={curveData.bandY} r={8} fill="var(--color-signal-cyan-400)" />
            <text x={curveData.bandX} y={curveData.bandY + 3} textAnchor="middle" fill="#020617" fontSize={9} fontWeight={700}>1</text>
          </>}

          {/* Frequency labels */}
          {DECADES.map(hz => (
            <text key={`fl-${hz}`} x={fx(hz)} y={H - 10} textAnchor="middle"
              fill={EMPHASIZED.has(hz) ? 'var(--color-device-axis-text)' : 'var(--color-device-rail-text)'}
              fontSize={9} fontFamily="Inter">{FREQ_LABELS[hz]}</text>
          ))}
          {/* dB labels (right) */}
          {([[12,'+12'],[6,'+6'],[0,'0'],[-6,'−6'],[-12,'−12']] as const).map(([db, lbl]) => (
            <text key={`yl-${db}`} x={W - PAD_R + 22} y={fy(db) + 3} textAnchor="end"
              fill={db === 0 ? 'var(--color-device-axis-text)' : 'var(--color-device-rail-text)'}
              fontSize={9} fontFamily="Inter">{lbl}</text>
          ))}
        </svg>
      </div>
      <ChipStrip chips={chips} variant="panel" />
    </PluginPanel>
  );
}

function spectrumPath(
  bins: Float32Array | null,
  sampleRate: number,
  fx: (hz: number) => number,
  yBottom: number,
  yTop: number,
): string | null {
  if (!bins || bins.length === 0) return null;
  const dbCeil = 0, dbFloor = -60;
  const pts: [number, number][] = [];
  // Map each bin to (Hz, y); skip below 20 Hz.
  for (let i = 0; i < bins.length; i++) {
    const hz = (i * sampleRate) / (2 * bins.length);
    if (hz < 20) continue;
    if (hz > 20000) break;
    const t = Math.max(0, Math.min(1, (bins[i] - dbFloor) / (dbCeil - dbFloor)));
    pts.push([fx(hz), yBottom - t * (yBottom - yTop)]);
  }
  if (pts.length === 0) return null;
  // Build closed area path: start at (firstX, yBottom), polyline along points, close to (lastX, yBottom).
  const path = smoothPath(pts);
  return `${path} L ${pts[pts.length - 1][0].toFixed(3)} ${yBottom.toFixed(3)} L ${pts[0][0].toFixed(3)} ${yBottom.toFixed(3)} Z`;
}

function fmtFreq(hz: number): string {
  if (hz < 1000) return `${Math.round(hz)} Hz`;
  return `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 2)} kHz`;
}
function fmtGain(db: number): string {
  const sign = db >= 0 ? '+' : '−';
  return `${sign}${Math.abs(db).toFixed(1)} dB`;
}
function eqTypeLabel(t: EQParams['type']): string {
  switch (t) {
    case 'peak':    return 'peak';
    case 'shelf-l': return 'low shelf';
    case 'shelf-h': return 'high shelf';
    case 'cut-l':   return 'low cut';
    case 'cut-h':   return 'high cut';
  }
}
```

- [ ] **Step 6.2: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6.3: Commit**

```bash
git add src/components/EQPanel.tsx
git commit -m "feat(components): add EQPanel — Pro-Q-fidelity main display with pre+post spectrum, curve glow, band point, chip strip"
```

---

### Task 7: EQAnswerTile (mini-Pro-Q option tile)

**Files:**
- Create: `src/components/EQAnswerTile.tsx`

- [ ] **Step 7.1: Implement `EQAnswerTile.tsx`**

Create `src/components/EQAnswerTile.tsx`:

```tsx
import { useMemo } from 'react';
import type { EQParams } from '../types';
import { magnitudeDb } from '../lib/biquadResponse';
import {
  bidirectionalFillPath,
  bloomFilterDef,
  dbY,
  logFreqMap,
  sampleEQCurve,
  smoothPath,
} from '../lib/curveRender';
import { ChipStrip, type Chip } from './PluginPanel';

const W = 440;
const H = 200;
const PAD_L = 28, PAD_R = 30, PAD_T = 16, PAD_B = 26;
const DB_SPAN = 12;

const DECADES = [100, 1000, 10000];
const MINOR_DEC = [50, 200, 500, 2000, 5000];
const HALF_DEC = [30, 70, 150, 300, 700, 1500, 3000, 7000, 15000];
const FREQ_LABELS: Record<number, string> = { 100: '100', 1000: '1k', 10000: '10k' };
const DB_TICKS: [number, string][] = [[12, '+12'], [6, '+6'], [0, '0'], [-6, '−6'], [-12, '−12']];

export type TileState = 'idle' | 'correct' | 'wrong-pick' | 'dim';

type Props = {
  letter: 'a' | 'b' | 'c' | 'd';
  name?: string;
  eq: EQParams;
  /** Static pre-spectrum from the source clip; if null, falls back to a synthetic baseline. */
  staticSpectrum: Float32Array | null;
  sampleRate: number;
  state: TileState;
  onClick?: () => void;
};

export function EQAnswerTile({ letter, name, eq, staticSpectrum, sampleRate, state, onClick }: Props) {
  const xMin = PAD_L, xMax = W - PAD_R;
  const yTop = PAD_T, yBottom = H - PAD_B;
  const fx = useMemo(() => logFreqMap({ xMin, xMax }), []);
  const fy = useMemo(() => dbY({ yTop, yBottom, dbSpan: DB_SPAN }), []);
  const yZero = (yTop + yBottom) / 2;

  const curve = useMemo(() => {
    const pts = sampleEQCurve(eq, { xMin, xMax, fy, nSamples: 240 });
    return { d: smoothPath(pts), fillD: bidirectionalFillPath(pts, yZero) };
  }, [eq, fy, yZero]);

  const bandX = fx(eq.freq);
  const bandY = eq.type === 'cut-l' || eq.type === 'cut-h' ? yZero : fy(eq.gain);

  const preD = staticSpectrumPath(staticSpectrum, sampleRate, fx, yBottom, yTop);
  const postD = useMemo(() => {
    if (!staticSpectrum) return null;
    return shiftedSpectrumPath(staticSpectrum, sampleRate, fx, yBottom, yTop, eq);
  }, [staticSpectrum, sampleRate, fx, yBottom, yTop, eq]);

  const uid = useMemo(() => `tile-${Math.random().toString(36).slice(2, 9)}`, []);

  const chips: Chip[] = [
    { label: 'type', value: eqTypeLabel(eq.type) },
    { label: 'freq', value: fmtFreq(eq.freq) },
    { label: 'gain', value: eq.type === 'cut-l' || eq.type === 'cut-h' ? '—' : fmtGain(eq.gain), dim: eq.type === 'cut-l' || eq.type === 'cut-h' },
    { label: 'q', value: eq.q.toFixed(1) },
  ];

  const interactive = state === 'idle';
  const stateClasses: Record<TileState, string> = {
    idle: 'border-[var(--color-ink-700)] hover:border-[var(--color-brass-400)] hover:shadow-[0_0_0_1px_rgba(232,184,106,0.25),0_18px_40px_-22px_rgba(232,184,106,0.55)] cursor-pointer hover:-translate-y-px',
    correct: 'border-[var(--color-ok-400)]',
    'wrong-pick': 'border-[var(--color-paper-muted)]',
    dim: 'border-[var(--color-ink-700)] opacity-30',
  };

  return (
    <button
      type="button"
      onClick={interactive ? onClick : undefined}
      disabled={!interactive}
      aria-label={`option ${letter.toUpperCase()}`}
      className={`bg-[linear-gradient(180deg,var(--color-ink-850),var(--color-ink-900))] border rounded-lg overflow-hidden transition text-left ${stateClasses[state]} ${interactive ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]' : ''}`}
      style={{ transitionDuration: '160ms', transitionTimingFunction: 'var(--ease-settle)' }}
    >
      <div className="tile-head">
        <span style={{ fontFamily: 'var(--font-display)', color: 'var(--color-brass-400)', fontSize: 14 }}>{letter}</span>
        {name && <span style={{ fontSize: 10, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper)', fontWeight: 500 }}>{name}</span>}
      </div>
      <div className="tile-canvas">
        <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="geometricPrecision" style={{ display: 'block', width: '100%', height: H }}>
          <defs dangerouslySetInnerHTML={{ __html: `
            <linearGradient id="${uid}-curveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-400)" stop-opacity="0.30"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-400)" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="${uid}-preFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-400)" stop-opacity="0.08"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-400)" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="${uid}-postFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-300)" stop-opacity="0.18"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-300)" stop-opacity="0"/>
            </linearGradient>
            ${bloomFilterDef(uid, 0.85)}
          ` }} />
          {/* Gridlines */}
          {HALF_DEC.map(hz => <line key={`h-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-half)" strokeWidth={1} />)}
          {MINOR_DEC.map(hz => <line key={`m-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-minor)" strokeWidth={1} />)}
          {DECADES.map(hz => <line key={`d-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-major)" strokeWidth={1} />)}
          {[12, 6, -6, -12].map(db => <line key={`y-${db}`} x1={xMin} y1={fy(db)} x2={xMax} y2={fy(db)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />)}
          <line x1={xMin} y1={yZero} x2={xMax} y2={yZero} stroke="var(--color-device-grid-major)" strokeWidth={1} />

          {/* Spectrum (pre dim, post brighter) */}
          {preD && <path d={preD} fill={`url(#${uid}-preFill)`} />}
          {postD && <path d={postD} fill={`url(#${uid}-postFill)`} />}

          {/* EQ curve fill */}
          {curve.fillD && <path d={curve.fillD} fill={`url(#${uid}-curveFill)`} />}

          {/* EQ curve glow stack with bloom on halo */}
          <path d={curve.d} stroke="var(--color-signal-cyan-400)" strokeOpacity={0.20} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" filter={`url(#bloom-${uid})`} />
          <path d={curve.d} stroke="var(--color-signal-cyan-300)" strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={curve.d} stroke="#ffffff" strokeOpacity={0.45} strokeWidth={0.6} fill="none" />

          {/* Halo'd numbered band point */}
          {(eq.type === 'peak' || eq.type === 'shelf-l' || eq.type === 'shelf-h') && <>
            <circle cx={bandX} cy={bandY} r={11} fill="var(--color-signal-cyan-400)" fillOpacity={0.18} />
            <circle cx={bandX} cy={bandY} r={6.5} fill="var(--color-signal-cyan-400)" />
            <text x={bandX} y={bandY + 2.8} textAnchor="middle" fill="#020617" fontSize={8} fontWeight={700}>1</text>
          </>}

          {/* Freq labels */}
          {DECADES.map(hz => (
            <text key={`fl-${hz}`} x={fx(hz)} y={H - 8} textAnchor="middle" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">{FREQ_LABELS[hz]}</text>
          ))}
          {/* dB labels (right) */}
          {DB_TICKS.map(([db, lbl]) => (
            <text key={`yl-${db}`} x={W - PAD_R + 20} y={fy(db) + 3} textAnchor="end"
              fill={db === 0 ? 'var(--color-device-rail-text)' : '#3a4250'}
              fontSize={7.5} fontFamily="Inter">{lbl}</text>
          ))}
        </svg>
      </div>
      <ChipStrip chips={chips} variant="tile" />
    </button>
  );
}

function staticSpectrumPath(
  bins: Float32Array | null,
  sampleRate: number,
  fx: (hz: number) => number,
  yBottom: number,
  yTop: number,
): string | null {
  if (!bins) return null;
  const pts: [number, number][] = [];
  const dbCeil = 0, dbFloor = -60;
  for (let i = 0; i < bins.length; i++) {
    const hz = (i * sampleRate) / (2 * bins.length);
    if (hz < 20) continue;
    if (hz > 20000) break;
    const t = Math.max(0, Math.min(1, (bins[i] - dbFloor) / (dbCeil - dbFloor)));
    pts.push([fx(hz), yBottom - t * (yBottom - yTop)]);
  }
  if (pts.length === 0) return null;
  const d = smoothPath(pts);
  return `${d} L ${pts[pts.length - 1][0].toFixed(3)} ${yBottom.toFixed(3)} L ${pts[0][0].toFixed(3)} ${yBottom.toFixed(3)} Z`;
}

function shiftedSpectrumPath(
  bins: Float32Array,
  sampleRate: number,
  fx: (hz: number) => number,
  yBottom: number,
  yTop: number,
  eq: EQParams,
): string | null {
  const pts: [number, number][] = [];
  const dbCeil = 0, dbFloor = -60;
  for (let i = 0; i < bins.length; i++) {
    const hz = (i * sampleRate) / (2 * bins.length);
    if (hz < 20) continue;
    if (hz > 20000) break;
    const shifted = bins[i] + magnitudeDb(eq, hz);
    const t = Math.max(0, Math.min(1, (shifted - dbFloor) / (dbCeil - dbFloor)));
    pts.push([fx(hz), yBottom - t * (yBottom - yTop)]);
  }
  if (pts.length === 0) return null;
  const d = smoothPath(pts);
  return `${d} L ${pts[pts.length - 1][0].toFixed(3)} ${yBottom.toFixed(3)} L ${pts[0][0].toFixed(3)} ${yBottom.toFixed(3)} Z`;
}

function fmtFreq(hz: number): string {
  if (hz < 1000) return `${Math.round(hz)} Hz`;
  return `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 2)} kHz`;
}
function fmtGain(db: number): string {
  const sign = db >= 0 ? '+' : '−';
  return `${sign}${Math.abs(db).toFixed(1)} dB`;
}
function eqTypeLabel(t: EQParams['type']): string {
  switch (t) {
    case 'peak':    return 'peak';
    case 'shelf-l': return 'low shelf';
    case 'shelf-h': return 'high shelf';
    case 'cut-l':   return 'low cut';
    case 'cut-h':   return 'high cut';
  }
}
```

- [ ] **Step 7.2: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 7.3: Commit**

```bash
git add src/components/EQAnswerTile.tsx
git commit -m "feat(components): add EQAnswerTile — mini-Pro-Q tile with grid, spectrum, glow curve, band point, chip strip"
```

---

### Task 8: CompPanel (main compressor display)

**Files:**
- Create: `src/components/CompPanel.tsx`

- [ ] **Step 8.1: Implement `CompPanel.tsx`**

Create `src/components/CompPanel.tsx`:

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CompParams } from '../types';
import { kneeOutput } from '../lib/compressorMath';
import { bloomFilterDef, smoothPath } from '../lib/curveRender';
import { ChipStrip, PanelRail, PluginPanel, type Chip } from './PluginPanel';

const W = 880;
const H = 280;
const PAD_L = 30, PAD_R = 80, PAD_T = 22, PAD_B = 30;
const TIME_WINDOW_MS = 2000;
const DB_FLOOR = -60;
const DB_CEIL = 0;
const GR_MAX = 18;

type Props = {
  /** Compressor parameters being applied. */
  comp: CompParams;
  /** Live pre-effect RMS in dB (latest sample). */
  preRmsDb: number | null;
  /** Live post-effect RMS in dB (latest sample). */
  postRmsDb: number | null;
  className?: string;
};

export function CompPanel({ comp, preRmsDb, postRmsDb, className }: Props) {
  // Maintain a ring buffer of the last TIME_WINDOW_MS of (input dB, GR dB) samples.
  type Sample = { t: number; inDb: number; gr: number };
  const ringRef = useRef<Sample[]>([]);
  const [, forceRender] = useState(0);

  useEffect(() => {
    if (preRmsDb === null || postRmsDb === null) return;
    const now = performance.now();
    const gr = Math.max(0, preRmsDb - postRmsDb);
    ringRef.current.push({ t: now, inDb: preRmsDb, gr });
    // Drop expired samples.
    const cutoff = now - TIME_WINDOW_MS;
    while (ringRef.current.length > 0 && ringRef.current[0].t < cutoff) ringRef.current.shift();
    forceRender(n => n + 1);
  }, [preRmsDb, postRmsDb]);

  const xMin = PAD_L, xMax = W - PAD_R;
  const yTop = PAD_T, yBottom = H - PAD_B;
  const yThr = ySpec(comp.threshold, yTop, yBottom);
  const samples = ringRef.current;

  // Build smooth path for input envelope and GR over time.
  const inputPath = useMemo(() => {
    if (samples.length < 2) return null;
    const tNow = samples[samples.length - 1].t;
    const tStart = tNow - TIME_WINDOW_MS;
    const pts = samples.map(s => [
      xMin + ((s.t - tStart) / TIME_WINDOW_MS) * (xMax - xMin),
      ySpec(s.inDb, yTop, yBottom),
    ] as [number, number]);
    return smoothPath(pts);
  }, [samples]);

  const grPath = useMemo(() => {
    if (samples.length < 2) return null;
    const tNow = samples[samples.length - 1].t;
    const tStart = tNow - TIME_WINDOW_MS;
    const pts = samples.map(s => [
      xMin + ((s.t - tStart) / TIME_WINDOW_MS) * (xMax - xMin),
      yGr(s.gr, yTop, yBottom),
    ] as [number, number]);
    return smoothPath(pts);
  }, [samples]);

  // Knee inset (top-right)
  const inX = xMax - 150, inY = yTop + 8, inW = 130, inH = 90;
  const kneeRange = 60;
  const kx = (db: number) => inX + ((db + kneeRange) / kneeRange) * inW;
  const ky = (db: number) => inY + inH - ((db + kneeRange) / kneeRange) * inH;
  const kneePath = useMemo(() => {
    const pts: [number, number][] = [];
    for (let db = -kneeRange; db <= 0; db += 0.15) {
      const out = kneeOutput({ inDb: db, threshold: comp.threshold, ratio: comp.ratio, kneeWidth: 6 });
      pts.push([kx(db), ky(out)]);
    }
    return smoothPath(pts);
  }, [comp]);

  // GR meter (right edge)
  const meterX = W - 50;
  const currentGr = samples.length > 0 ? samples[samples.length - 1].gr : 0;
  const meterFillY = yTop + (currentGr / GR_MAX) * (yBottom - yTop);

  const chips: Chip[] = [
    { label: 'threshold', value: `${comp.threshold.toFixed(0)} dB` },
    { label: 'ratio', value: `${comp.ratio.toFixed(1)}:1` },
    { label: 'attack', value: `${(comp.attack * 1000).toFixed(comp.attack < 0.01 ? 1 : 0)} ms` },
    { label: 'release', value: `${Math.round(comp.release * 1000)} ms` },
    { label: 'knee', value: '6 dB' },
    { label: 'makeup', value: `+${comp.makeup.toFixed(1)} dB` },
  ];

  return (
    <PluginPanel className={className}>
      <PanelRail
        left={<>comp · single move · scrolling waveform · knee + GR</>}
        liveLabel="live"
        liveColor="brass"
      />
      <div className="plugin-canvas">
        <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="geometricPrecision" style={{ display: 'block', width: '100%', height: H }}>
          <defs dangerouslySetInnerHTML={{ __html: `
            <linearGradient id="cp-inputFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-cyan-300)" stop-opacity="0.20"/>
              <stop offset="1" stop-color="var(--color-signal-cyan-300)" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="cp-grFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--color-signal-brass-400)" stop-opacity="0.42"/>
              <stop offset="1" stop-color="var(--color-signal-brass-400)" stop-opacity="0.04"/>
            </linearGradient>
            ${bloomFilterDef('cp-main', 1.1)}
          ` }} />

          {/* Time gridlines */}
          {[0, 0.5, 1.0, 1.5].map(s => (
            <line key={`tg-${s}`} x1={xMin + (s / 2) * (xMax - xMin)} y1={yTop} x2={xMin + (s / 2) * (xMax - xMin)} y2={yBottom} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
          ))}
          {/* dB gridlines */}
          {[-12, -24, -36, -48].map(db => (
            <line key={`dg-${db}`} x1={xMin} y1={ySpec(db, yTop, yBottom)} x2={xMax} y2={ySpec(db, yTop, yBottom)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
          ))}

          {/* Threshold line */}
          <line x1={xMin} y1={yThr} x2={xMax} y2={yThr} stroke="var(--color-signal-cyan-300)" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="4 4" />
          <text x={xMin + 6} y={yThr - 4} fill="var(--color-signal-cyan-300)" fillOpacity={0.65} fontSize={9} fontFamily="Inter">thr {comp.threshold.toFixed(0)}</text>

          {/* Input envelope (smooth path with closed area) */}
          {inputPath && <>
            <path d={`${inputPath} L ${xMax} ${yBottom} L ${xMin} ${yBottom} Z`} fill="url(#cp-inputFill)" />
            <path d={inputPath} stroke="var(--color-signal-cyan-300)" strokeOpacity={0.85} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>}

          {/* GR fill descending from top */}
          {grPath && <>
            <path d={`M ${xMin} ${yTop} ${grPath.slice(grPath.indexOf(' ') + 1).split(' ').slice(2).join(' ')} L ${xMax} ${yTop} Z`} fill="url(#cp-grFill)" />
            <path d={grPath} stroke="var(--color-signal-brass-400)" strokeOpacity={0.30} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#bloom-cp-main)" />
            <path d={grPath} stroke="var(--color-signal-brass-300)" strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>}

          {/* Knee inset */}
          <rect x={inX} y={inY} width={inW} height={inH} fill="#06070a" stroke="#1a1d24" strokeWidth={1} rx={4} />
          <path d={`M ${kx(-kneeRange)} ${ky(-kneeRange)} L ${kx(0)} ${ky(0)}`} stroke="var(--color-paper-faint)" strokeOpacity={0.4} strokeWidth={1} strokeDasharray="2 3" />
          <path d={kneePath} stroke="var(--color-signal-brass-400)" strokeOpacity={0.25} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#bloom-cp-main)" />
          <path d={kneePath} stroke="var(--color-signal-brass-300)" strokeWidth={1.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={kx(comp.threshold)} cy={ky(comp.threshold)} r={3} fill="var(--color-signal-brass-400)" />
          <text x={inX + 8} y={inY + 14} fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter" letterSpacing="0.5">KNEE</text>

          {/* GR meter */}
          <rect x={meterX} y={yTop} width={22} height={yBottom - yTop} fill="#06070a" stroke="#1a1d24" strokeWidth={1} rx={2} />
          <rect x={meterX + 1} y={yTop + 1} width={20} height={Math.max(0, meterFillY - yTop - 1)} fill="var(--color-signal-brass-400)" fillOpacity={0.65} />
          {[0, -6, -12, -18].map(db => {
            const y = yTop + (-db / GR_MAX) * (yBottom - yTop);
            return <text key={`gm-${db}`} x={meterX + 30} y={y + 3} fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">{db}</text>;
          })}
          <text x={meterX + 30} y={yBottom + 14} fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter" letterSpacing="0.5">GR</text>

          {/* Time labels */}
          {([['−2.0 s', 0], ['−1.0 s', 1], ['now', 2]] as const).map(([lbl, s]) => (
            <text key={`tl-${s}`} x={xMin + (s / 2) * (xMax - xMin)} y={H - 10} textAnchor="middle" fill="var(--color-device-rail-text)" fontSize={9} fontFamily="Inter">{lbl}</text>
          ))}
        </svg>
      </div>
      <ChipStrip chips={chips} variant="panel" />
    </PluginPanel>
  );
}

function ySpec(db: number, yTop: number, yBottom: number): number {
  const t = Math.max(0, Math.min(1, (db - DB_FLOOR) / (DB_CEIL - DB_FLOOR)));
  return yBottom - t * (yBottom - yTop);
}
function yGr(gr: number, yTop: number, yBottom: number): number {
  return yTop + (gr / GR_MAX) * (yBottom - yTop);
}
```

- [ ] **Step 8.2: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8.3: Commit**

```bash
git add src/components/CompPanel.tsx
git commit -m "feat(components): add CompPanel — Pro-C-style scrolling waveform, GR fill, threshold, knee inset, GR meter"
```

---

### Task 9: CompAnswerTile (knee + envelope tile)

**Files:**
- Create: `src/components/CompAnswerTile.tsx`

- [ ] **Step 9.1: Implement `CompAnswerTile.tsx`**

Create `src/components/CompAnswerTile.tsx`:

```tsx
import { useMemo } from 'react';
import type { CompParams } from '../types';
import { envelopeFollower, kneeOutput } from '../lib/compressorMath';
import { bloomFilterDef, smoothPath } from '../lib/curveRender';
import { ChipStrip, type Chip } from './PluginPanel';
import type { TileState } from './EQAnswerTile';

type Props = {
  letter: 'a' | 'b' | 'c' | 'd';
  name?: string;
  comp: CompParams;
  state: TileState;
  onClick?: () => void;
};

export function CompAnswerTile({ letter, name, comp, state, onClick }: Props) {
  const interactive = state === 'idle';
  const stateClasses: Record<TileState, string> = {
    idle: 'border-[var(--color-ink-700)] hover:border-[var(--color-brass-400)] hover:shadow-[0_0_0_1px_rgba(232,184,106,0.25),0_18px_40px_-22px_rgba(232,184,106,0.55)] cursor-pointer hover:-translate-y-px',
    correct: 'border-[var(--color-ok-400)]',
    'wrong-pick': 'border-[var(--color-paper-muted)]',
    dim: 'border-[var(--color-ink-700)] opacity-30',
  };

  return (
    <button
      type="button"
      onClick={interactive ? onClick : undefined}
      disabled={!interactive}
      aria-label={`option ${letter.toUpperCase()}`}
      className={`bg-[linear-gradient(180deg,var(--color-ink-850),var(--color-ink-900))] border rounded-lg overflow-hidden transition text-left ${stateClasses[state]} ${interactive ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]' : ''}`}
      style={{ transitionDuration: '160ms', transitionTimingFunction: 'var(--ease-settle)' }}
    >
      <div className="tile-head">
        <span style={{ fontFamily: 'var(--font-display)', color: 'var(--color-brass-400)', fontSize: 14 }}>{letter}</span>
        {name && <span style={{ fontSize: 10, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper)', fontWeight: 500 }}>{name}</span>}
      </div>
      <div className="tile-canvas brass" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        <div style={{ borderRight: '1px solid #14171c' }}><KneePane comp={comp} /></div>
        <EnvelopePane comp={comp} />
      </div>
      <ChipStrip chips={[
        { label: 'thr', value: `${comp.threshold.toFixed(0)} dB` },
        { label: 'ratio', value: `${comp.ratio.toFixed(1)}:1` },
        { label: 'atk', value: `${(comp.attack * 1000).toFixed(comp.attack < 0.01 ? 1 : 0)} ms` },
        { label: 'rel', value: `${Math.round(comp.release * 1000)} ms` },
      ]} variant="tile" />
    </button>
  );
}

function KneePane({ comp }: { comp: CompParams }) {
  const W = 220, H = 200;
  const padL = 22, padR = 12, padT = 14, padB = 22;
  const xMin = padL, xMax = W - padR, yTop = padT, yBottom = H - padB;
  const range = 60;
  const fx = (db: number) => xMin + ((db + range) / range) * (xMax - xMin);
  const fy = (db: number) => yBottom - ((db + range) / range) * (yBottom - yTop);

  const kneeWidth = 6;
  const path = useMemo(() => {
    const pts: [number, number][] = [];
    for (let db = -range; db <= 0; db += 0.1) {
      pts.push([fx(db), fy(kneeOutput({ inDb: db, threshold: comp.threshold, ratio: comp.ratio, kneeWidth }))]);
    }
    return smoothPath(pts);
  }, [comp]);

  const uid = useMemo(() => `knee-${Math.random().toString(36).slice(2, 9)}`, []);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="geometricPrecision" style={{ display: 'block', width: '100%', height: H }}>
      <defs dangerouslySetInnerHTML={{ __html: bloomFilterDef(uid, 0.85) }} />
      {[-12, -24, -36, -48].map(db => <g key={`g-${db}`}>
        <line x1={xMin} y1={fy(db)} x2={xMax} y2={fy(db)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
        <line x1={fx(db)} y1={yTop} x2={fx(db)} y2={yBottom} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
      </g>)}
      <path d={`M ${fx(-range)} ${fy(-range)} L ${fx(0)} ${fy(0)}`} stroke="#3a4250" strokeWidth={1} strokeDasharray="3 4" />
      <path d={path} stroke="var(--color-signal-brass-400)" strokeOpacity={0.22} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" filter={`url(#bloom-${uid})`} />
      <path d={path} stroke="var(--color-signal-brass-300)" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} stroke="#fff5dc" strokeOpacity={0.45} strokeWidth={0.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={fx(comp.threshold)} cy={fy(comp.threshold)} r={11} fill="var(--color-signal-brass-400)" fillOpacity={0.18} />
      <circle cx={fx(comp.threshold)} cy={fy(comp.threshold)} r={5} fill="var(--color-signal-brass-400)" />
      <text x={xMin + 4} y={yTop + 12} fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter" letterSpacing="0.5">OUT dB</text>
      <text x={xMax - 4} y={yBottom - 5} textAnchor="end" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter" letterSpacing="0.5">IN dB</text>
      <text x={fx(0) - 4} y={yBottom + 13} textAnchor="end" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">0</text>
      <text x={fx(-30) - 4} y={yBottom + 13} textAnchor="end" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">−30</text>
    </svg>
  );
}

function EnvelopePane({ comp }: { comp: CompParams }) {
  const W = 220, H = 200;
  const padL = 18, padR = 14, padT = 14, padB = 22;
  const xMin = padL, xMax = W - padR, yTop = padT, yBottom = H - padB;
  const tMax = 250;
  const grMax = 14;
  const fx = (ms: number) => xMin + (ms / tMax) * (xMax - xMin);
  const fy = (gr: number) => yTop + (gr / grMax) * (yBottom - yTop);

  const trace = useMemo(() => {
    const peakDb = -3, baseDb = -30, peakStart = 0, peakEnd = 50, edge = 1.5;
    const ss = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x); };
    const signalDbAtMs = (ms: number) => baseDb + (peakDb - baseDb) * (ss((ms - peakStart) / edge) * (1 - ss((ms - peakEnd) / edge)));
    return envelopeFollower({
      signalDbAtMs,
      threshold: comp.threshold,
      ratio: comp.ratio,
      kneeWidth: 6,
      attackMs: comp.attack * 1000,
      releaseMs: comp.release * 1000,
      durationMs: tMax,
      timestepMs: 0.25,
    });
  }, [comp]);

  const pts: [number, number][] = trace.map(s => [fx(s.ms), fy(s.gr)]);
  const targetPts: [number, number][] = trace.map(s => [fx(s.ms), fy(s.targetGr)]);
  const envD = useMemo(() => smoothPath(pts), [pts]);
  const targD = useMemo(() => smoothPath(targetPts), [targetPts]);
  const uid = useMemo(() => `env-${Math.random().toString(36).slice(2, 9)}`, []);
  const fillD = pts.length > 0 ? `M ${pts[0][0].toFixed(3)} ${yTop.toFixed(3)} L ${pts[0][0].toFixed(3)} ${pts[0][1].toFixed(3)} ${envD.slice(envD.indexOf(' ') + 1).split(' ').slice(2).join(' ')} L ${pts[pts.length - 1][0].toFixed(3)} ${yTop.toFixed(3)} Z` : '';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="geometricPrecision" style={{ display: 'block', width: '100%', height: H }}>
      <defs dangerouslySetInnerHTML={{ __html: `
        ${bloomFilterDef(uid, 0.85)}
        <linearGradient id="${uid}-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--color-signal-brass-400)" stop-opacity="0.42"/>
          <stop offset="1" stop-color="var(--color-signal-brass-400)" stop-opacity="0.02"/>
        </linearGradient>
      ` }} />
      {[50, 100, 150, 200].map(ms => <line key={`tg-${ms}`} x1={fx(ms)} y1={yTop} x2={fx(ms)} y2={yBottom} stroke="var(--color-device-grid-minor)" strokeWidth={1} />)}
      {[3, 6, 9, 12].map(g => <line key={`gg-${g}`} x1={xMin} y1={fy(g)} x2={xMax} y2={fy(g)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />)}
      {targD && <path d={targD} stroke="var(--color-device-rail-text)" strokeOpacity={0.45} strokeWidth={1} strokeDasharray="2 3" fill="none" />}
      {fillD && <path d={fillD} fill={`url(#${uid}-fill)`} />}
      {envD && <>
        <path d={envD} stroke="var(--color-signal-brass-400)" strokeOpacity={0.20} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" filter={`url(#bloom-${uid})`} />
        <path d={envD} stroke="var(--color-signal-brass-300)" strokeWidth={1.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={envD} stroke="#fff5dc" strokeOpacity={0.40} strokeWidth={0.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>}
      <text x={xMin + 4} y={yTop + 12} fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter" letterSpacing="0.5">GR dB</text>
      <text x={xMax - 4} y={yBottom - 5} textAnchor="end" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter" letterSpacing="0.5">TIME ms</text>
      <text x={fx(0) + 2} y={yBottom + 13} fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">0</text>
      <text x={fx(150)} y={yBottom + 13} textAnchor="middle" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">150</text>
    </svg>
  );
}
```

- [ ] **Step 9.2: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 9.3: Commit**

```bash
git add src/components/CompAnswerTile.tsx
git commit -m "feat(components): add CompAnswerTile — knee + envelope panes with brass curve glow"
```

---

### Task 10: Update MetaStrip — warm chrome

**Files:**
- Modify: `src/components/MetaStrip.tsx`

- [ ] **Step 10.1: Read current implementation**

Run: `cat src/components/MetaStrip.tsx`. Note prop interface (likely `effect`, `takeIndex`, `level`, `onHomeClick`, `onSettingsClick`).

- [ ] **Step 10.2: Rewrite to warm chrome**

Replace the entire file with (preserve existing prop names — adjust if reading reveals differences):

```tsx
import type { EffectId, Level } from '../types';
import { LEVEL_NAMES } from '../types';

const EFFECT_LABELS: Record<EffectId, string> = {
  eq: 'EQ',
  compression: 'COMPRESSION',
};
const EFFECT_TAILS: Record<EffectId, string> = {
  eq: 'match the curve',
  compression: 'match the move',
};

type Props = {
  effect: EffectId;
  takeIndex: number;
  level: Level;
  onHomeClick: () => void;
  onSettingsClick: () => void;
};

export function MetaStrip({ effect, takeIndex, level, onHomeClick, onSettingsClick }: Props) {
  return (
    <div className="flex items-baseline justify-between mb-1">
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: 'var(--color-paper)' }}>
        <button
          type="button"
          onClick={onHomeClick}
          className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)] rounded-sm"
          style={{ color: 'var(--color-brass-400)' }}
        >
          semi-pro-q
        </button>
        <span style={{ color: 'var(--color-paper-faint)', margin: '0 8px', fontStyle: 'italic', fontWeight: 300 }}>·</span>
        <span style={{ color: 'var(--color-paper)' }}>{EFFECT_LABELS[effect]}</span>
        <span style={{ color: 'var(--color-paper-faint)', margin: '0 8px', fontStyle: 'italic', fontWeight: 300 }}>— {EFFECT_TAILS[effect]}</span>
      </div>
      <div className="flex items-center gap-3" style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-paper-muted)' }}>
        <span>
          take <span style={{ color: 'var(--color-brass-400)', fontFeatureSettings: '"tnum"' }}>{String(takeIndex).padStart(2, '0')}</span>
        </span>
        <span style={{ color: 'var(--color-paper-faint)' }}>·</span>
        <span>level {level} · {LEVEL_NAMES[level]}</span>
        <button
          type="button"
          onClick={onSettingsClick}
          aria-label="settings"
          className="ml-1 hover:text-[var(--color-brass-400)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)] rounded-sm"
          style={{ color: 'var(--color-paper-muted)' }}
        >⚙</button>
      </div>
    </div>
  );
}
```

- [ ] **Step 10.3: Type check + build**

Run: `npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 10.4: Commit**

```bash
git add src/components/MetaStrip.tsx
git commit -m "refactor(components): MetaStrip warm chrome (Fraunces breadcrumb, brass take/level pill)"
```

---

### Task 11: Update TransportRow — warm chrome

**Files:**
- Modify: `src/components/TransportRow.tsx`

- [ ] **Step 11.1: Read current implementation**

Run: `cat src/components/TransportRow.tsx`. Note prop interface (likely `bypassOn`, `onToggleBypass`, `onRestart`, `audible`).

- [ ] **Step 11.2: Rewrite to warm chrome**

Replace the entire file (preserve prop names):

```tsx
type Props = {
  bypassOn: boolean;
  onToggleBypass: () => void;
  onRestart: () => void;
  audible: 'source' | 'processed';
};

export function TransportRow({ bypassOn, onToggleBypass, onRestart, audible }: Props) {
  const btnBase = 'rounded-md border border-[var(--color-ink-700)] bg-[var(--color-ink-850)] text-[var(--color-paper-muted)] font-medium uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]';
  return (
    <div className="flex items-center gap-2 mb-3.5">
      <button
        type="button"
        onClick={onToggleBypass}
        aria-pressed={bypassOn}
        className={`${btnBase} px-3.5 py-2.5`}
        style={{
          fontSize: 10.5,
          letterSpacing: '0.20em',
          color: bypassOn ? 'var(--color-brass-300)' : 'var(--color-paper-muted)',
          borderColor: bypassOn ? 'var(--color-brass-400)' : 'var(--color-ink-700)',
          backgroundColor: bypassOn ? 'rgba(232,184,106,0.08)' : 'var(--color-ink-850)',
          transition: 'all 160ms var(--ease-settle)',
        }}
      >bypass</button>
      <button
        type="button"
        onClick={onRestart}
        aria-label="restart loop"
        className={`${btnBase} px-3.5 py-2.5`}
        style={{ fontSize: 10.5, letterSpacing: '0.20em', transition: 'all 160ms var(--ease-settle)' }}
      >↻ restart loop</button>
      <span
        className="ml-auto"
        style={{ fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-paper-faint)' }}
      >
        listening · <em style={{ color: 'var(--color-signal-cyan-400)', fontStyle: 'normal' }}>{audible}</em>
      </span>
    </div>
  );
}
```

- [ ] **Step 11.3: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 11.4: Commit**

```bash
git add src/components/TransportRow.tsx
git commit -m "refactor(components): TransportRow warm chrome buttons + cyan listening status"
```

---

### Task 12: Update StatsStrip — warm chrome

**Files:**
- Modify: `src/components/StatsStrip.tsx`

- [ ] **Step 12.1: Read current implementation**

Run: `cat src/components/StatsStrip.tsx`. Note prop interface (likely `stats`, `onReset`).

- [ ] **Step 12.2: Rewrite to warm chrome**

Replace the entire file:

```tsx
import type { SessionStats } from '../types';

type Props = {
  stats: SessionStats;
  onReset: () => void;
};

export function StatsStrip({ stats, onReset }: Props) {
  const accuracy = stats.taken === 0 ? 0 : Math.round((stats.correct / stats.taken) * 100);
  return (
    <div
      className="border-t pt-2.5 flex justify-between items-center"
      style={{
        borderColor: 'var(--color-ink-700)',
        fontSize: 10,
        letterSpacing: '0.20em',
        textTransform: 'uppercase',
        color: 'var(--color-paper-faint)',
      }}
    >
      <div>
        session{' '}
        <span style={{ color: 'var(--color-paper-muted)', fontFeatureSettings: '"tnum"' }}>
          {String(stats.correct).padStart(2, '0')}/{String(stats.taken).padStart(2, '0')}
        </span>
        <span style={{ margin: '0 8px' }}>·</span>
        accuracy{' '}
        <span style={{ color: 'var(--color-paper-muted)', fontFeatureSettings: '"tnum"' }}>{accuracy}%</span>
        <span style={{ margin: '0 8px' }}>·</span>
        streak{' '}
        <span style={{ color: 'var(--color-paper-muted)', fontFeatureSettings: '"tnum"' }}>
          {String(stats.streak).padStart(2, '0')}
        </span>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="hover:text-[var(--color-paper)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] rounded-sm"
        style={{ color: 'var(--color-paper-faint)' }}
      >reset</button>
    </div>
  );
}
```

- [ ] **Step 12.3: Type check**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 12.4: Commit**

```bash
git add src/components/StatsStrip.tsx
git commit -m "refactor(components): StatsStrip warm chrome footer"
```

---

### Task 13: Update SettingsDrawer + FirstVisitPrimer — warm chrome

**Files:**
- Modify: `src/components/SettingsDrawer.tsx`
- Modify: `src/components/FirstVisitPrimer.tsx`

- [ ] **Step 13.1: Read both files**

Run: `cat src/components/SettingsDrawer.tsx src/components/FirstVisitPrimer.tsx`. Note prop interfaces.

- [ ] **Step 13.2: Update SettingsDrawer**

Open `src/components/SettingsDrawer.tsx`. Replace every legacy color reference following this token map:

| Old | New |
|---|---|
| `bg-console-950` | `bg-[var(--color-ink-950)]` |
| `bg-console-900` | `bg-[var(--color-ink-900)]` |
| `bg-console-850` | `bg-[var(--color-ink-850)]` |
| `bg-console-800` | `bg-[var(--color-ink-800)]` |
| `border-console-800` | `border-[var(--color-ink-700)]` |
| `border-console-700` | `border-[var(--color-ink-700)]` |
| `text-mono-100` | `text-[var(--color-paper)]` |
| `text-mono-300` | `text-[var(--color-paper-muted)]` |
| `text-mono-500` | `text-[var(--color-paper-faint)]` |
| `bg-signal-400` | `bg-[var(--color-brass-400)]` |
| `text-signal-400` | `text-[var(--color-brass-400)]` |
| `ring-signal-400` | `ring-[var(--color-brass-400)]` |
| `ring-offset-console-950` | `ring-offset-[var(--color-ink-900)]` |
| `text-ok-400` | `text-[var(--color-ok-400)]` |

If the file uses keyword colors (like `bg-black`), leave those alone. Apply the substitutions verbatim throughout.

- [ ] **Step 13.3: Update FirstVisitPrimer**

Apply the same token map substitutions to `src/components/FirstVisitPrimer.tsx`.

- [ ] **Step 13.4: Type check + build**

Run: `npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 13.5: Commit**

```bash
git add src/components/SettingsDrawer.tsx src/components/FirstVisitPrimer.tsx
git commit -m "refactor(components): SettingsDrawer + FirstVisitPrimer warm chrome reskin"
```

---

### Task 14: Update Home.tsx — warm shell with Fraunces masthead

**Files:**
- Modify: `src/views/Home.tsx`

- [ ] **Step 14.1: Read current implementation**

Run: `cat src/views/Home.tsx`. Note structure (likely a card grid for effects).

- [ ] **Step 14.2: Apply warm shell**

Replace the entire file (preserve the existing prop signature and card content; substitute styles):

```tsx
import type { EffectId } from '../types';
import { useSession } from '../state/SessionContext';

const ACTIVE_EFFECTS: { id: EffectId; ordinal: string; name: string; tail: string }[] = [
  { id: 'eq',          ordinal: 'i.',  name: 'EQ',          tail: 'match the curve' },
  { id: 'compression', ordinal: 'ii.', name: 'COMPRESSION', tail: 'match the settings' },
];

const COMING_SOON: { ordinal: string; name: string }[] = [
  { ordinal: 'iii.', name: 'REVERB' },
  { ordinal: 'iv.',  name: 'SATURATION' },
];

type Props = {
  onPickEffect: (effect: EffectId) => void;
};

export function Home({ onPickEffect }: Props) {
  const { stats } = useSession();

  return (
    <main
      className="min-h-screen p-8 max-w-[1100px] mx-auto"
      style={{ color: 'var(--color-paper)' }}
    >
      <header className="mb-12 mt-4">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 46, lineHeight: 1.1, color: 'var(--color-paper)', margin: 0 }}>semi-pro-q</h1>
        <p style={{ marginTop: 14, color: 'var(--color-paper-muted)', fontSize: 14, letterSpacing: '0.04em' }}>
          train your engineer's ear. <span style={{ color: 'var(--color-paper-faint)' }}>·</span> pick a drill.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[680px]">
        {ACTIVE_EFFECTS.map(({ id, ordinal, name, tail }) => {
          const s = stats[id];
          const accuracy = s.taken === 0 ? null : Math.round((s.correct / s.taken) * 100);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onPickEffect(id)}
              className="text-left rounded-lg p-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]"
              style={{
                background: 'linear-gradient(180deg, var(--color-ink-850), var(--color-ink-900))',
                border: '1px solid var(--color-ink-700)',
                transitionDuration: '160ms',
                transitionTimingFunction: 'var(--ease-settle)',
              }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--color-brass-400)')}
              onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--color-ink-700)')}
            >
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--color-brass-400)' }}>{ordinal}</div>
              <div style={{ fontSize: 22, color: 'var(--color-paper)', marginTop: 6, letterSpacing: '0.04em' }}>{name}</div>
              <div style={{ fontSize: 11, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper-muted)', marginTop: 4 }}>{tail}</div>
              {accuracy !== null && (
                <div style={{ fontSize: 10, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper-faint)', marginTop: 18, fontFeatureSettings: '"tnum"' }}>
                  best <span style={{ color: 'var(--color-paper-muted)' }}>{accuracy}%</span>
                </div>
              )}
            </button>
          );
        })}
        {COMING_SOON.map(({ ordinal, name }) => (
          <div
            key={name}
            aria-disabled
            className="rounded-lg p-5 cursor-not-allowed"
            style={{
              background: 'var(--color-ink-900)',
              border: '1px solid var(--color-ink-800)',
              opacity: 0.45,
            }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--color-paper-faint)' }}>{ordinal}</div>
            <div style={{ fontSize: 22, color: 'var(--color-paper-muted)', marginTop: 6, letterSpacing: '0.04em' }}>{name}</div>
            <div style={{ fontSize: 11, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper-faint)', marginTop: 4 }}>coming soon</div>
          </div>
        ))}
      </div>
    </main>
  );
}
```

- [ ] **Step 14.3: Type check + build**

Run: `npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 14.4: Commit**

```bash
git add src/views/Home.tsx
git commit -m "refactor(views): Home warm shell with Fraunces masthead and ink-850 cards"
```

---

### Task 15: Update DrillPage — wire new components, page chrome

**Files:**
- Modify: `src/views/DrillPage.tsx`

This task is the integration point. We swap from `CurveDisplay` + `AnswerTile` to `EQPanel` / `CompPanel` + `EQAnswerTile` / `CompAnswerTile`, route compressor / EQ live data appropriately, and update the warm-shell page-level styling.

- [ ] **Step 15.1: Update imports and live-data state**

Open `src/views/DrillPage.tsx`. Replace the imports for `CurveDisplay` and `AnswerTile`:

```tsx
// remove these:
// import { CurveDisplay } from '../components/CurveDisplay';
// import { AnswerTile } from '../components/AnswerTile';

// add these:
import { EQPanel } from '../components/EQPanel';
import { EQAnswerTile, type TileState } from '../components/EQAnswerTile';
import { CompPanel } from '../components/CompPanel';
import { CompAnswerTile } from '../components/CompAnswerTile';
import type { CompParams, EQParams } from '../types';
```

Replace the `[spectrum, setSpectrum]` state with richer live data state. Find:

```tsx
const [spectrum, setSpectrum] = useState<Float32Array | null>(null);
```

Replace with:

```tsx
const [preSpectrum, setPreSpectrum] = useState<Float32Array | null>(null);
const [postSpectrum, setPostSpectrum] = useState<Float32Array | null>(null);
const [preRmsDb, setPreRmsDb] = useState<number | null>(null);
const [postRmsDb, setPostRmsDb] = useState<number | null>(null);
const [staticSpectrum, setStaticSpectrum] = useState<Float32Array | null>(null);
```

In `newTake`, replace the `unsubSpectrumRef.current = eng.onSpectrum(...)` block with:

```tsx
unsubSpectrumRef.current?.();
unsubSpectrumRef.current = eng.onLiveData(d => {
  setPreSpectrum(new Float32Array(d.preSpectrum));
  setPostSpectrum(new Float32Array(d.postSpectrum));
  setPreRmsDb(d.preRmsDb);
  setPostRmsDb(d.postRmsDb);
});
// Poll the static spectrum once it becomes available.
const pollStatic = () => {
  const s = engineRef.current?.getStaticSpectrum();
  if (s) setStaticSpectrum(new Float32Array(s));
  else setTimeout(pollStatic, 100);
};
setStaticSpectrum(null);
setTimeout(pollStatic, 500);
```

- [ ] **Step 15.2: Replace CurveDisplay render with effect-conditional panel**

Find the JSX:

```tsx
<CurveDisplay
  eq={displayedEq}
  spectrum={spectrum}
  sampleRate={sampleRate}
  className="mb-4"
/>
```

Replace with:

```tsx
{effect === 'eq' ? (
  <EQPanel
    eq={displayedEq}
    preSpectrum={preSpectrum}
    postSpectrum={postSpectrum}
    sampleRate={sampleRate}
    className="mb-4"
  />
) : (
  <CompPanel
    comp={(take?.correct ?? { threshold: -14, ratio: 4, attack: 0.01, release: 0.12, makeup: 3 }) as CompParams}
    preRmsDb={preRmsDb}
    postRmsDb={postRmsDb}
    className="mb-4"
  />
)}
```

- [ ] **Step 15.3: Replace AnswerTile render with effect-conditional tiles**

Find the JSX block that maps `take.candidates` to `<AnswerTile ... />`. Replace it with:

```tsx
<div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mb-4">
  {take?.candidates.map((c, i) => {
    let state: TileState = 'idle';
    if (picked !== null) {
      if (i === take.correctIndex) state = 'correct';
      else if (i === picked) state = 'wrong-pick';
      else state = 'dim';
    }
    const letter = LETTERS[i];
    const name = level === 5 ? undefined : take.candidateNames[i];
    if (effect === 'eq') {
      return (
        <EQAnswerTile
          key={i}
          letter={letter}
          name={name}
          eq={c as EQParams}
          staticSpectrum={staticSpectrum}
          sampleRate={sampleRate}
          state={state}
          onClick={() => handlePick(i)}
        />
      );
    }
    return (
      <CompAnswerTile
        key={i}
        letter={letter}
        name={name}
        comp={c as CompParams}
        state={state}
        onClick={() => handlePick(i)}
      />
    );
  })}
</div>
```

- [ ] **Step 15.4: Update the page wrapper styling**

Find the `<main ...>` element. Replace its className/style block with:

```tsx
<main
  className="min-h-screen p-6 max-w-[1100px] mx-auto"
  style={{ color: 'var(--color-paper)' }}
>
```

Find the start-button JSX (`<button onClick={handleStart} ...>▶ start drilling</button>`) and replace its styling:

```tsx
<button
  onClick={handleStart}
  style={{
    background: 'var(--color-brass-400)',
    color: 'var(--color-ink-950)',
    fontWeight: 600,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    fontSize: 14,
    padding: '14px 28px',
    borderRadius: 6,
    border: 'none',
    cursor: 'pointer',
  }}
  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]"
>▶ start drilling</button>
```

Find the prompt text:

```tsx
<div className="text-[10.5px] tracking-[0.22em] uppercase text-mono-300 mb-3 font-semibold">
  which move was applied <em className="not-italic text-mono-500 font-normal mx-2">·</em> click a tile to commit
</div>
```

Replace with:

```tsx
<div
  className="mb-3"
  style={{ fontSize: 10.5, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--color-paper-muted)', fontWeight: 500 }}
>
  which move was applied
  <em style={{ color: 'var(--color-paper-faint)', fontStyle: 'italic', fontWeight: 400, margin: '0 6px' }}>·</em>
  click a tile to commit
</div>
```

In the `FeedbackLine` component at the bottom of the file, replace the color classes (`text-ok-400`, `text-mono-100`, `text-mono-300`, `text-mono-500`, `bg-signal-400`, `text-console-950`, `ring-signal-400`, `ring-offset-console-950`) using the same token map as Task 13.2.

- [ ] **Step 15.5: Type check + build**

Run: `npx tsc --noEmit && npm run build`
Expected: PASS.

- [ ] **Step 15.6: Run all tests**

Run: `npm run test:run`
Expected: All `takeEngine.test.ts`, `curveRender.test.ts`, `compressorMath.test.ts` tests pass (~60 tests).

- [ ] **Step 15.7: Commit**

```bash
git add src/views/DrillPage.tsx
git commit -m "feat(views): DrillPage — wire EQPanel/CompPanel + EQAnswerTile/CompAnswerTile, warm shell"
```

---

### Task 16: Cleanup — delete old components, remove legacy tokens, manual QA

**Files:**
- Delete: `src/components/CurveDisplay.tsx`
- Delete: `src/components/AnswerTile.tsx`
- Modify: `src/components/index.ts`
- Modify: `src/index.css`

- [ ] **Step 16.1: Verify no remaining imports of old components**

Run: `grep -rn "CurveDisplay\|AnswerTile[^a-zA-Z]" src/ --include="*.tsx" --include="*.ts" || echo "no references"`
Expected: Either `no references`, OR matches only inside `src/components/index.ts` and the files about to be deleted.

If references remain elsewhere, fix them before continuing.

- [ ] **Step 16.2: Delete old component files**

Run:
```bash
rm src/components/CurveDisplay.tsx src/components/AnswerTile.tsx
```

- [ ] **Step 16.3: Update components index**

Edit `src/components/index.ts`. Remove any `export ... from './CurveDisplay'` and `export ... from './AnswerTile'` lines. Add:

```ts
export { EQPanel } from './EQPanel';
export { EQAnswerTile, type TileState } from './EQAnswerTile';
export { CompPanel } from './CompPanel';
export { CompAnswerTile } from './CompAnswerTile';
export { PluginPanel, PanelRail, ChipStrip, type Chip } from './PluginPanel';
```

(Preserve other unrelated exports already in the file.)

- [ ] **Step 16.4: Remove legacy tokens from index.css**

Edit `src/index.css`. Inside the `@theme` block, delete the original legacy token block:

```css
  --color-console-950: ...;
  --color-console-900: ...;
  --color-console-850: ...;
  --color-console-800: ...;
  --color-console-700: ...;
  --color-signal-300: ...;
  --color-signal-400: ...;
  --color-mono-100: ...;
  --color-mono-300: ...;
  --color-mono-500: ...;
```

(Leave the new ink/brass/paper/device/signal-cyan/signal-brass tokens intact.)

In the `:root` rule, replace:
- `background: var(--color-console-950);` → `background: var(--color-ink-900);`
- `color: var(--color-mono-100);` → `color: var(--color-paper);`

Remove `font-feature-settings: "tnum", "ss01";` from `:root` (the `tnum` is now applied per-element via `font-feature-settings` style).

In the `::selection` rule, replace `var(--color-signal-400)` → `var(--color-brass-400)` and `var(--color-console-950)` → `var(--color-ink-950)`.

- [ ] **Step 16.5: Verify nothing references the deleted tokens**

Run: `grep -rn "console-9\|console-8\|console-7\|signal-30\|signal-40\|mono-10\|mono-30\|mono-50" src/ --include="*.tsx" --include="*.ts" --include="*.css" || echo "no references"`
Expected: `no references`.

If matches surface, replace each via the token map from Task 13.2.

- [ ] **Step 16.6: Run full test suite + build**

Run: `npm run test:run && npm run build`
Expected: All tests pass, build succeeds.

- [ ] **Step 16.7: Manual QA — start dev server**

Run: `npm run dev`. Open the printed URL.

Walk through the app:

| Check | Expected |
|---|---|
| Home page loads with Fraunces masthead | "semi-pro-q" rendered in serif, brass ordinals on cards |
| Click EQ card | Drill page loads, dark plugin panel visible with grid + axis labels |
| Click "▶ start drilling" | Audio plays, live spectrum bars (dim cyan) appear behind curve area |
| Look at the 4 tiles | 2×2 grid, each shows: name, dark plugin canvas with grid + axis labels + EQ curve + halo'd numbered band point + dim spectrum behind, chip strip with type/freq/gain/q |
| Hover a tile | Brass border + ambient halo, tile lifts ~1px |
| Click a tile | Reveal: non-correct/non-picked tiles fade to ~30% opacity; correct gets ok-green outline; main panel curve appears |
| Toggle bypass | Audio source/processed switches without restart; live spectrum shifts |
| Click "next take →" | New random take loads |
| Go home → click COMPRESSION | Drill page reloads with different panel: scrolling waveform, threshold dashed line, GR meter on right, knee inset top-right |
| Compressor tiles | 2×2 grid, each split horizontally: knee curve (left, brass) + envelope response (right, brass), chip strip with thr/ratio/atk/rel |
| Stats footer | session N/N · accuracy X% · streak NN, brass numbers, paper-faint labels |
| Settings drawer (⚙) | Opens, warm chrome reskin |

Address any visual/functional issues; fix and re-verify before committing.

- [ ] **Step 16.8: Commit**

```bash
git add -A
git commit -m "chore: remove legacy CurveDisplay, AnswerTile, console/mono/signal tokens"
```

---

## Self-Review Notes

**Spec coverage check (against `2026-05-01-design-refinement.md`):**

| Spec section | Implemented in |
|---|---|
| §0 Status | (motivation, no implementation) |
| §1 Concept (plugin-in-warm-room) | Task 1 (CSS structure), Task 4 (PluginPanel), Tasks 6/8 (EQPanel/CompPanel use plugin-panel class) |
| §2.1 Palette | Task 1 |
| §2.2 Typography | Task 1 (Fraunces), all subsequent tasks reference `var(--font-display)` |
| §2.3 Surface ornament (radial glow, plugin-panel shadows, screen-top highlight) | Task 1 |
| §2.4 What we don't do | (negative scope; honored throughout) |
| §3.1 Plugin panel structure | Task 4 |
| §3.2 Rendering primitives | Task 2 |
| §3.3 Sampling density | Tasks 6/7/8/9 (every panel/tile uses ≥240/400/600/0.25ms) |
| §3.4 Compressor math | Task 3 |
| §4.1 EQ page layout | Task 15 |
| §4.2 EQ canvas vocabulary (10 elements) | Task 6 |
| §4.3 EQ tile structure | Task 7 |
| §4.4 EQ reveal state | Task 15 (reveal logic via `state` prop) |
| §5.1 Comp page layout | Task 15 |
| §5.2 Comp canvas vocabulary | Task 8 |
| §5.3 Comp tile structure | Task 9 |
| §5.4 Comp reveal | Task 15 |
| §6 Coupling rules | Task 5 (engine), Task 6 (EQPanel pre/post), Task 7 (static spectrum), Task 8 (live RMS), Task 9 (decoupled math) |
| §7.1 Modify list | Tasks 10–15 |
| §7.2 Add list | Tasks 2/3/4/6/7/8/9 |
| §7.3 Reorganize | Task 16 (delete) |
| §7.4 Tests | Task 2 (curveRender), Task 3 (compressorMath) |
| §8 Non-goals | (negative scope; nothing implemented for these) |

**Type consistency check:** `EQParams`, `CompParams`, `Level`, `EffectId`, `SessionStats` are all imported from `../types` in every file that uses them. `TileState` is defined once in `EQAnswerTile.tsx` and re-exported / re-used in `CompAnswerTile.tsx`. `Chip` is exported from `PluginPanel.tsx` and used by every panel/tile. `LiveData` is exported from `audioEngine.ts` (Task 5) — no consumer references the type by name (callbacks use inline destructuring), so no naming collisions.

**Placeholder scan:** No TBDs or TODOs. Every step has either explicit code or an explicit command. The "read the existing implementation" steps (10.1, 11.1, 12.1, 13.1, 14.1, 15.1) are necessary because the original components' exact prop names / structure aren't fully captured in the system context — these steps direct the implementer to read first, then apply the rewrite (which preserves prop names if they happen to differ from the assumed shape).
