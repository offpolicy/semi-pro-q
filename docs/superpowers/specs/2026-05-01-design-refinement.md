# semi-pro-q — Design Refinement Spec (v2)

> **Amends** `2026-04-30-semi-pro-q-design.md`. The original spec's §0–§1 (concept, audience), §3 (app structure), §4 (drill mechanics), §5 (architecture & content), and §6 (non-goals) all stand. This spec **supersedes** the original §2 (visual language) and **amplifies** §3.2 (drill page) with specific rendering primitives. Where this spec and the original conflict, this spec wins.

## 0. Status

The first implementation pass shipped a working drill that hit the original spec's behavioral targets — generation engine, audio bypass, single-band drilling, level mechanics, template-library naming, level-5 hidden names. But the visual implementation was naive against its own promise: line-segmented curves, no live spectrum, sparse axis treatment, generic "card" answer tiles. The original spec called for "engineer-authentic visuals — drill panels read as real DAW plugin UIs," and that bar wasn't met.

This refinement closes that gap on two fronts simultaneously:

1. **Tonal alignment with sister apps.** The original spec deliberately set semi-pro-q apart with cool console blue and Inter-only ("not warm-and-cozy like attune," "no Fraunces"). That distinction is being reversed: semi-pro-q joins the warm-studio family of attune and rushing-dragging in tone, while keeping its engineering identity through visual contrast inside a smaller surface (see §3).
2. **Rendering fidelity to Pro-Q 4 / Pro-C 2.** The new spec specifies rendering primitives — RBJ biquad math, Catmull-Rom-to-cubic-bezier path generation, multi-pass curve glow, SVG bloom filter, dense sampling, log-frequency math — so the EQ and compressor displays match Pro-Q / Pro-C in *visual register*, not just paradigm.

## 1. Concept: plugin in a warm room

The reconciliation between the warm sister-app shell and the dark-clinical Pro-Q/Pro-C aesthetic is *the* design move:

- **Page chrome** (breadcrumb, level pill, tile heads, transport buttons, footer stats, all surrounding hierarchy) is in the warm sister-app register: ink + brass + paper, Fraunces serif for considered moments, Inter for body, paper-text-color hierarchy, considered surface depth and ambient glow.
- **The drill display itself** — the EQ panel, the compressor panel, and the answer tiles' canvases — is a *dark recessed plugin surface* that reads like a real FabFilter window sitting inside a studio. Inside that surface, Pro-Q / Pro-C visual rules apply: dense logarithmic axis, multi-pass cyan/brass curve glow, halo'd numbered band points, parameter chip strip.

This contrast is deliberate. Two visual languages live on one screen — hardware-warm shell, software-clinical instrument — and that's exactly how DAW plugins look in real life. The user's eye, ear, and motor memory train on a familiar working studio.

## 2. Visual language

### 2.1 Palette

Page surfaces and chrome adopt the sister-app palette. Two new "device" token sets carry the dark plugin interior.

| Token | Hex | Role |
|---|---|---|
| `--ink-950` | `#07060d` | page background base |
| `--ink-900` | `#0e0d18` | default page surface |
| `--ink-850` | `#1a1828` | tile head, raised surface |
| `--ink-800` | `#25223a` | hover, raised |
| `--ink-700` | `#3a3552` | borders, hairlines |
| `--brass-300` | `#f3d59c` | bright brass (highlight) |
| `--brass-400` | `#e8b86a` | **primary accent** (level pill, tile letter, take counter, hover border, focus ring, Pro-C signal line) |
| `--brass-500` | `#cc9846` | hover/active |
| `--brass-600` | `#996f2f` | dim brass for borders |
| `--paper` | `#ece6d7` | primary text |
| `--paper-muted` | `#b0a999` | secondary text |
| `--paper-faint` | `#807a6c` | tertiary, hairline labels |
| `--ok-400` | `#8fbf9c` | correct-answer feedback only — **never decorative** |
| `--device-ink-A` | `#0a0b0e` | plugin-panel surface (top of gradient) |
| `--device-ink-B` | `#060709` | plugin-panel surface (bottom of gradient) |
| `--device-grid-major` | `#1d2230` | emphasized gridline (decade boundaries, 0 dB) |
| `--device-grid-minor` | `#11141a` | minor gridline |
| `--device-grid-half` | `#0d1015` | half-decade gridline |
| `--device-rail-text` | `#5b6573` | panel-rail microcopy |
| `--device-axis-text` | `#a4adb8` | emphasized axis label (1k, 10k, 0 dB) |
| `--signal-cyan-300` | `#a8dcff` | bright cyan (Pro-Q curve mid-stroke) |
| `--signal-cyan-400` | `#6ec1ff` | base cyan (Pro-Q curve halo + spectrum) |
| `--signal-brass-300` | `#f3d59c` | bright brass (Pro-C curve mid-stroke) — alias of `--brass-300` |
| `--signal-brass-400` | `#e8b86a` | base brass (Pro-C curve halo + GR fill) — alias of `--brass-400` |

Single-accent rule still holds for the page (brass). The cyan tokens are **only** valid inside the plugin-panel surface for Pro-Q signal rendering. Brass is dual-purpose: page accent outside the panel, Pro-C signal line inside the compressor panel.

### 2.2 Typography

| Use | Family | Weight | Notes |
|---|---|---|---|
| Display moments — breadcrumb home, tile letter, mode title in feedback line | **Fraunces** | 400–500 | small considered serif moments only; not body |
| UI body, prompts, button labels, panel-rail microcopy, axis labels | **Inter** | 400–600 | |
| Numerical readouts (chips, freq, dB, ratio, ms, percentages, take counter) | **Inter** | 500 | always with `font-feature-settings: "tnum"` |

Italic is reserved for the breadcrumb separator (a low-emphasis `·` between segments) and for the listening-status word ("listening · *processed*"). Otherwise no italic for English emphasis.

Drop the `ss01` feature setting from the existing `:root`. Add `@fontsource/fraunces/{400,400-italic,500}.css` imports.

### 2.3 Surface ornament

- Page background: solid `--ink-900` plus a subtle warm radial glow from top-center (`radial-gradient(ellipse 80% 60% at 50% 0%, color-mix(in oklch, var(--brass-600) 8%, transparent) 0%, transparent 60%)`), echoing rushing-dragging.
- Page chrome surfaces (tiles, transport buttons, settings drawer): `linear-gradient(180deg, var(--ink-850), var(--ink-900))` with `1px solid var(--ink-700)` border.
- **Plugin panel** surface (the dark recessed instrument, see §3): `radial-gradient(ellipse at 50% 0%, rgba(110,193,255,0.05), transparent 55%), linear-gradient(180deg, var(--device-ink-A), var(--device-ink-B))` with `1px solid #1a1d24` border and combined inner-top highlight + inner-bottom shadow + outer drop shadow:
  ```css
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.04),
    inset 0 -1px 0 rgba(0,0,0,0.7),
    0 14px 30px -16px rgba(0,0,0,0.85);
  ```
- The plugin panel canvas also gets a 1px screen-top highlight via `::before` pseudo-element: `linear-gradient(90deg, transparent, rgba(255,255,255,0.06), transparent)`. This is the gentle "screen reflection" that makes the surface feel like glass over phosphor.
- Named easing `--ease-settle: cubic-bezier(0.4, 0, 0.2, 1)` shared across hover, pick, and reveal transitions.

### 2.4 What we don't do (revised)

- No notation glyphs, no staff lines (those are sister-app territory). Keep this from the original spec.
- No exclamation marks, no badges, no XP, no streak animations. Keep this.
- ~~"No Fraunces" rule from original spec — **dropped**~~. Fraunces is now in scope for considered display moments.
- ~~"Cool electric blue rather than amber" — **revised**~~. Brass is the page accent. Cyan is reserved for Pro-Q signal rendering inside the plugin panel.
- ~~Per-band rainbow colors~~ stay out of scope (single-band v1).

## 3. Plugin panel architecture

The reusable "plugin panel" is the centerpiece component. EQ and compressor drills both render their main display and their answer tiles as instances of this structure.

### 3.1 Structure

```
PluginPanel
├── PanelRail        (8px tall info strip)
│   ├── left:  panel ID — e.g. "eq · single band · pre + post spectrum"
│   └── right: live indicator — "● live" with cyan dot for EQ, brass for comp
├── PanelCanvas      (the SVG render area, dark recessed surface)
│   └── <svg shape-rendering="geometricPrecision">
└── ChipStrip        (equal-width parameter cells, optional)
    └── <chip>{label}<value>{value}</value></chip> × N
```

Tiles use the same structure but smaller, with the canvas split horizontally for compressor (knee + envelope) or unified for EQ.

### 3.2 Rendering primitives (`src/lib/curveRender.ts`)

```ts
/** Generate a smooth Catmull-Rom-to-cubic-bezier path through points. */
export function smoothPath(pts: [number, number][], tension?: number): string;

/** Produce the three SVG `<path>` elements for a multi-pass glow stroke. */
export function multiPassStroke(d: string, opts: {
  haloColor: string;       // e.g. var(--signal-cyan-400)
  haloOpacity?: number;    // default 0.20
  haloWidth?: number;      // default 6–7
  midColor: string;        // e.g. var(--signal-cyan-300)
  midWidth?: number;       // default 2 (main) / 1.8 (tile) / 1.4 (envelope)
  coreColor?: string;      // default white
  coreOpacity?: number;    // default 0.5
  coreWidth?: number;      // default 0.7
  bloomFilterId?: string;  // attach feGaussianBlur+feMerge to halo pass
}): { halo: JSX.Element; mid: JSX.Element; core: JSX.Element };

/** Emit the SVG `<defs>` for a soft bloom filter on bright strokes. */
export function bloomFilter(uid: string, stdDeviation?: number): JSX.Element;

/** Linear-in-log frequency mapper. */
export function logFreqMap(opts: {
  xMin: number; xMax: number;
  hzMin?: number;  // default 20
  hzMax?: number;  // default 20000
}): (hz: number) => number;

/** dB-to-y mapper (centered at 0 dB). */
export function dbY(opts: {
  yTop: number; yBottom: number;
  dbSpan: number;  // ±dbSpan around 0
}): (db: number) => number;

/** Bidirectional curve fill: positive area fills up to curve, negative down. */
export function bidirectionalFillPath(pts: [number, number][], yZero: number): string;
```

`smoothPath` is the primary fix for segmented lines. It converts a sequence of densely-sampled points into a single SVG path made of cubic-bezier segments with C¹ continuity. Tension defaults to 1 (standard Catmull-Rom). With ≥240 sample points across the visible range the result is visually indistinguishable from a continuous mathematical curve.

`multiPassStroke` produces the "phosphor on dark" glow Pro-Q has on its yellow curve, layered into 3 passes. The `bloomFilterId` parameter optionally applies an SVG `feGaussianBlur` + `feMerge` filter to the halo pass for the soft glow Pro-C has on its bright detector trace — see §5.

### 3.3 Sampling density

These are **lower bounds**, not targets:

- Main EQ curve and tile EQ curves: ≥400 points across the log-frequency range
- Tile preview EQ curves (compact mode): ≥240 points
- Spectrum (live, pre/post): ≥220 frequency bins mapped from `AnalyserNode.frequencyBinCount`
- Knee curves (main inset and tile): ≥600 points across the dB range (typically -60 to 0)
- Envelope follower output (tile): timestep ≤0.25 ms across the visualization window
- Main compressor scrolling waveform: ≥1200 points across 2 s window

All SVGs MUST set `shape-rendering="geometricPrecision"` and use `stroke-linecap="round"` + `stroke-linejoin="round"` on every visible stroke.

### 3.4 Compressor math (`src/lib/compressorMath.ts`)

```ts
/** Soft-knee compression transfer function. Returns output dB for a given input dB. */
export function kneeOutput(opts: {
  inDb: number;
  threshold: number;   // dB (negative)
  ratio: number;       // ≥1
  kneeWidth: number;   // dB (0 = hard knee)
}): number;

/** Discrete-time envelope follower with attack/release time constants. */
export function envelopeFollower(opts: {
  signalDbAtMs: (ms: number) => number;
  threshold: number;
  ratio: number;
  kneeWidth: number;
  attackMs: number;
  releaseMs: number;
  durationMs: number;
  timestepMs?: number;  // default 0.25
}): { ms: number; gr: number; targetGr: number }[];
```

The knee transfer function uses the standard piecewise formula: linear unity below `threshold − knee/2`, linear compressed slope above `threshold + knee/2`, smooth quadratic transition between them (C¹ continuous at boundaries). The envelope follower uses one-pole exponential attack/release ballistics.

These are the same formulas used by `kneeOutput` in the visual layer and by the parameter-derived envelope visualization in tiles. The follower is **not** what Web Audio's `DynamicsCompressorNode` runs internally (see §6); it is a parameter-faithful model of the compressor's static and dynamic behavior, used for visualization only.

## 4. EQ drill panel

### 4.1 Page layout (top to bottom)

1. **Crumb row** — `home (Fraunces, brass) · effect mode · — match the curve` on the left; `take 07 · level 3 · mix · ⚙` on the right.
2. **Status sub-line** — uppercase tracked, paper-faint: e.g. `listening — toggle bypass to hear the move` or `reveal — A/B with the answer in front of you`.
3. **Plugin panel** (main display)
   - Rail: `eq · single band · pre + post spectrum` | `● live` (cyan dot)
   - Canvas (~880 × 280 desktop, scales down responsively to ~620 × 220 on tablet)
   - Chip strip: `band 1 · type` / `freq` / `gain` / `q` / `slope` (slope dimmed unless cut filter)
4. **Transport row** — `bypass`, `↻ restart loop` buttons; right-aligned listening status `listening · processed`.
5. **Prompt** — uppercase tracked, paper-muted: `which move was applied · click a tile to commit`.
6. **Tile grid** — 2×2 mini-Pro-Q tiles (see §4.3).
7. **Stats footer** — `session 07/09 · accuracy 78% · streak 03` and a `reset` link.

### 4.2 Main canvas vocabulary

In z-order (back to front):

1. **Decade and half-decade gridlines** — vertical at 30, 50, 70, 100, 150, 200, 300, 500, 700, 1k, 1.5k, 2k, 3k, 5k, 7k, 10k, 15k Hz; emphasized at 100/1k/10k.
2. **dB gridlines** — horizontal at ±12, ±6, with emphasized 0 dB line.
3. **Pre-spectrum** — dim cyan filled area (dim gradient `--signal-cyan-400` 0.10 → 0), tapped from `AnalyserNode.getFloatFrequencyData()` on the pre-effect signal branch.
4. **Post-spectrum** — brighter cyan filled area (gradient `--signal-cyan-300` 0.22 → 0), tapped from a second `AnalyserNode` on the post-effect signal branch. The visible "lift" at the boost frequency is the audible difference made visible.
5. **Peak-hold trace** — running max of post-spectrum, ~0.7px stroke at low opacity, decay over 1.5 s.
6. **EQ curve fill** — `bidirectionalFillPath` of the curve points, gradient `--signal-cyan-400` 0.32 → 0, drawn behind the curve stroke.
7. **EQ curve stroke** — three passes via `multiPassStroke`: halo (`--signal-cyan-400` @ opacity 0.20, 7 px), mid (`--signal-cyan-300` @ 2.2 px), white core (opacity 0.55, 0.8 px).
8. **Numbered band point** — only renders if a band is shown (during reveal or on the correct curve). 14 px halo (cyan, 0.18 opacity), 8 px filled circle (`--signal-cyan-400`), white-on-dark numeral (Inter, weight 700, size 9).
9. **Frequency labels** — Inter 9px at the bottom edge: 50, 200, 500, 1k, 2k, 5k, 10k. Emphasized at 100/1k/10k via `--device-axis-text`.
10. **dB labels** — Inter 9px at the right edge (outside the canvas, ~22 px clearance): +12, +6, 0, −6, −12. 0 dB label uses `--device-axis-text`.

During the **listening phase**, only spectrum + peak hold + grid + axes render. The curve and band point appear only after the user picks (reveal phase).

### 4.3 Tile structure (EQ)

Each tile is a structurally complete mini-Pro-Q (~440 × 200 desktop):

```
Tile (<button>)
├── TileHead    (linear-gradient, 1px bottom border)
│   ├── letter (Fraunces 14px, brass)
│   └── name   (Inter 10px tracked uppercase, paper)
├── TileCanvas  (recessed plugin surface)
│   └── <svg> with the same 10-element vocabulary as §4.2 above (no live data — see §6 for what's static):
│       1. gridlines (decade only at 100/1k/10k, plus minor)
│       2. dB gridlines ±12 / ±6 / 0
│       3. pre-spectrum (clip's static pre-loaded analysis)
│       4. post-spectrum (pre + this tile's filter math)
│       5. peak-hold trace
│       6. EQ curve fill (bidirectional)
│       7. EQ curve stroke (multi-pass + bloom on halo)
│       8. numbered band point (always shown — it's the answer this tile represents)
│       9. freq labels (100, 1k, 10k only)
│       10. dB labels (full ±12, ±6, 0 set, smaller font 7.5–8px)
└── TileChipStrip  (4 cells: type / freq / gain / q)
```

Tile interaction states (driven by `state: 'idle' | 'correct' | 'wrong-pick' | 'dim'`):

- **idle** (pre-pick): brass border on hover, 1 px brass focus ring + `0 18px 40px -22px rgba(232,184,106,0.55)` ambient halo, transform `translateY(-1px)`, all transitions via `--ease-settle` 160 ms.
- **correct**: ok-400 outline, undimmed.
- **wrong-pick**: paper-muted outline, undimmed (no red).
- **dim**: opacity 0.30, no hover.

### 4.4 Reveal state

After a pick:

1. Non-selected, non-correct tiles fade to `dim` over 200 ms.
2. Correct tile takes `correct` outline.
3. User's pick (if wrong) takes `wrong-pick` outline.
4. **Main canvas** transitions: the EQ curve fades in over 200 ms, drawn over the still-live spectrum. The numbered band point appears.
5. Bypass remains live; the user can A/B with the curve in view.
6. Feedback line below the prompt: glyph (✓ or ✗) + Fraunces move name + Inter parameter chip. Wrong picks include `you picked … · actual …` and an optional `· close` modifier when within the close-miss heuristic.
7. `next take →` button right-aligned next to the feedback line; bound to `space` and `enter`.

## 5. Compressor drill panel

Same warm shell, same `PluginPanel` architecture, but the canvas vocabulary is Pro-C 2-faithful.

### 5.1 Page layout

Identical structure to §4.1 with breadcrumb mode `COMPRESSION — match the move`.

### 5.2 Main canvas vocabulary

Canvas dimensions ~880 × 280 desktop. 2-second scrolling window. In z-order:

1. **Time gridlines** — vertical at every 0.5 s.
2. **dB gridlines** — horizontal at −12, −24, −36, −48 dB (mapped against a −60 to 0 dB display range).
3. **Threshold line** — dashed cyan at the threshold dB level (`--signal-cyan-300` @ 0.35 opacity, dashed 4–4), with a small `thr −14` label at the left edge.
4. **Input envelope filled area** — dim cyan gradient (`--signal-cyan-300` 0.20 → 0), drawn from the bottom up to the input envelope curve. Tapped from the AnalyserNode on the pre-comp branch (RMS detector with ~10 ms window, smoothed).
5. **Input envelope stroke** — `--signal-cyan-300` @ 0.85 opacity, 1.2 px, smooth bezier path.
6. **GR fill** — yellow-brass gradient (`--brass-400` 0.42 → 0.04) descending from the top of the canvas to the GR curve. Computed live as the dB difference between pre-comp RMS and post-comp RMS.
7. **GR stroke** — three passes: halo (`--brass-400` @ 0.30, 4 px) **with bloom filter applied**, bright (`--brass-300` @ 1.5 px), white core (0.50 opacity, 0.6 px).
8. **Knee curve inset** — top-right corner, ~130 × 90 px:
   - Inset `<rect>` background `#06070a`, 1 px border `#1a1d24`, 4 px radius
   - Unity diagonal (45°): dashed `--paper-faint` @ 0.4 opacity
   - Knee curve via `kneeOutput` sampled across full dB range, multi-pass brass with bloom
   - 3 px solid brass dot at `(threshold, threshold)` — the knee corner anchor
   - Small `KNEE` label at the top-left of the inset
9. **GR meter** — right edge, ~22 × full-canvas-height, 2 px radius, bg `#06070a`, 1 px border `#1a1d24`. Brass fill (0.65 opacity) descends from the top by the current GR amount. Scale labels (0, −6, −12, −18) to the right of the meter; small `GR` label at the bottom.
10. **Time axis labels** — Inter 9px: `−2.0 s`, `−1.0 s`, `now` from left to right.

Chip strip: `threshold` / `ratio` / `attack` / `release` / `knee` / `makeup`.

During the **listening phase**, all elements render live (input envelope, GR, threshold marker, knee inset, GR meter). Unlike EQ, the compressor's main display is pedagogically useful *during* listening because the GR fill itself is the audible information — the user is learning to recognize how compression squashes peaks.

### 5.3 Tile structure (compressor)

```
Tile (<button>)
├── TileHead    (letter + name)
├── TileCanvas  (recessed plugin surface, split horizontally)
│   ├── KneePane (left half, ~210 × 200)
│   │   ├── grid (dB gridlines at -12/-24/-36/-48 both axes)
│   │   ├── unity diagonal (dashed paper-faint)
│   │   ├── knee curve (multi-pass brass + bloom, three-pass stroke)
│   │   ├── threshold dot (halo'd brass circle at the corner)
│   │   ├── axis labels: OUT dB (top-left), IN dB (bottom-right), 0 / −30 dB ticks
│   ├── EnvPane (right half, ~210 × 200)
│   │   ├── grid (time at 50/100/150/200 ms; GR at 3/6/9/12 dB)
│   │   ├── target GR curve (dashed paper-faint, dim)
│   │   ├── envelope follower output (multi-pass brass + bloom)
│   │   ├── axis labels: GR dB (top-left), TIME ms (bottom-right), 0 / 150 ms ticks
└── TileChipStrip  (4 cells: thr / ratio / atk / rel)
```

The `EnvPane` shows the GR-over-time response to a synthesized step input: −3 dB peak from 0 to 50 ms, smoothstep edges over ~1.5 ms, then dropping to −30 dB. The envelope follower runs against this synthetic input using the tile's threshold/ratio/knee/attack/release. This lets the user read attack and release directly off the curve shape — a 1 ms attack causes near-instant snap; a 30 ms attack lets the transient through.

Tile interaction states identical to §4.3.

### 5.4 Reveal state

Same logic as EQ §4.4. The main panel's knee inset already shows the live state, so reveal doesn't change much in the main panel — but the wrong-pick tile's GR meter and pane parameters become directly comparable to the correct one. Feedback line shows compressor-formatted parameters: `4.0:1 · −14 dB · 10/120 ms`.

## 6. Visual / audio coupling rules

This is a **strict** rule, not a guideline. Every renderable element must be classified.

| Element | Coupling | Source of truth |
|---|---|---|
| Live spectrum (EQ main) | **coupled** | `AnalyserNode.getFloatFrequencyData()` on pre and post branches |
| Peak-hold trace (EQ main) | **coupled** (derived) | running max of post-spectrum with 1.5 s decay |
| EQ curve overlay (main, reveal) | **decoupled, math-equivalent** | RBJ peaking biquad in JS, same params as `BiquadFilterNode` |
| Tile EQ curve | **decoupled** | same RBJ biquad math, denser sampling |
| Tile pre-spectrum | **static** | clip's pre-loaded spectrum (FFT analysis cached at clip load) |
| Tile post-spectrum | **static, math-equivalent** | clip pre-spectrum + tile's filter response |
| Compressor input envelope (main) | **coupled** | RMS detector on input AnalyserNode (~10 ms window, smoothed) |
| Compressor GR fill (main) | **coupled** | difference between pre-comp RMS and post-comp RMS |
| Compressor threshold line (main) | **static** | from current params |
| Compressor knee inset (main) | **decoupled, math-equivalent** | `kneeOutput` from `compressorMath.ts` |
| Compressor GR meter (main) | **coupled** (derived) | latest sample of GR fill |
| Tile knee curve | **decoupled, math-equivalent** | `kneeOutput` |
| Tile envelope response | **decoupled, math-equivalent** | `envelopeFollower` against smoothstep step input |

### 6.1 Caveat

Web Audio's `DynamicsCompressorNode` has an opaque internal envelope detector. Its exact attack/release ballistics are not part of the spec and may differ from `envelopeFollower` in `compressorMath.ts`. Therefore:

- **Tile envelope visuals are an accurate model** of what the parameters describe — they faithfully render the standard one-pole follower response. They are not a frame-by-frame replay of Web Audio's internal state.
- **Main panel input envelope and GR fill are coupled** — they reflect what the actual `DynamicsCompressorNode` is doing in real time, because they are tapped from real `AnalyserNode` instances on either side of the compressor.
- **The audible compression and the visual representation will agree at the parameter level**: the user hears Web Audio's compression with these threshold/ratio/attack/release values, and sees an accurate parameter-based static representation in the tiles. The user is learning to recognize parameter values, not bit-match a specific algorithm.

Bit-exact coupling between the visual model and the audio engine would require implementing compression in an `AudioWorklet` so we own the algorithm. This is **deferred to v2**. For v1, the model-based tile visuals are pedagogically sufficient.

## 7. Component impact

### 7.1 Modify

- `src/index.css` — replace `console-*` / `signal-*` / `mono-*` tokens with `ink-*` / `brass-*` / `paper-*` / `device-*` / `signal-cyan-*` / `signal-brass-*`; import `@fontsource/fraunces/{400,400-italic,500}.css`; add tactile component classes (`.plugin-panel`, `.plugin-rail`, `.plugin-canvas`, `.chip-strip`, `.chip`, `.tile-head`, `.tile-canvas`); add `--ease-settle`; add page warm-radial-glow body background.
- `src/views/Home.tsx` — apply warm shell; Fraunces masthead title; ink-850 cards with brass hover border; paper-muted disabled cards (matching attune's pattern).
- `src/views/DrillPage.tsx` — restructure layout into the §4.1 / §5.1 vertical sequence; switch from `CurveDisplay` to per-effect `EQPanel` / `CompPanel`; switch from generic `AnswerTile` to per-effect `EQAnswerTile` / `CompAnswerTile`; refactor reveal phase transitions to use `--ease-settle`.
- `src/components/CurveDisplay.tsx` → **rename to** `EQPanel.tsx` and rewrite to use `PluginPanel` wrapper + `curveRender.ts` primitives + dual `AnalyserNode` taps for pre/post spectrum + chip strip rail.
- `src/components/AnswerTile.tsx` → **split into** `EQAnswerTile.tsx` and `CompAnswerTile.tsx`; both 2×2 mini-panels; both use `curveRender.ts`; `CompAnswerTile` uses `compressorMath.ts`.
- `src/components/MetaStrip.tsx` — Fraunces breadcrumb home link; brass take counter (`tnum`); brass level pill with subtitle; settings cog right-aligned; warm chrome.
- `src/components/TransportRow.tsx` — warm ink-850 buttons; brass active state for bypass; cyan listening dot; Inter tracked uppercase labels.
- `src/components/StatsStrip.tsx` — uppercase tracked, paper-muted; brass numbers; reset link in paper-faint.
- `src/components/SettingsDrawer.tsx` — warm reskin; ink-850 surface; brass focus rings; Inter throughout.
- `src/components/FirstVisitPrimer.tsx` — warm reskin; Fraunces accent if any; auto-dismiss unchanged.

### 7.2 Add

- `src/lib/curveRender.ts` — `smoothPath`, `multiPassStroke`, `bloomFilter`, `logFreqMap`, `dbY`, `bidirectionalFillPath` (signatures in §3.2)
- `src/lib/compressorMath.ts` — `kneeOutput`, `envelopeFollower` (signatures in §3.4)
- `src/components/PluginPanel.tsx` — shared `<PanelRail>`, `<PanelCanvas>`, `<ChipStrip>` building blocks
- `src/components/CompPanel.tsx` — main compressor display (input envelope, GR fill, threshold marker, knee inset, GR meter)
- `src/components/CompAnswerTile.tsx` — per §5.3
- `src/components/EQAnswerTile.tsx` — per §4.3
- Public asset addition: `@fontsource/fraunces` package dependency

### 7.3 Reorganize

- `src/lib/biquadResponse.ts` (existing) — **kept**. It owns biquad audio math (`magnitudeDb` for `peak`/`shelf-l`/`shelf-h`/`cut-l`/`cut-h`). `curveRender.ts` imports `magnitudeDb` from it. This separates concerns: `biquadResponse.ts` = audio math, `curveRender.ts` = SVG rendering primitives.
- Inline SVG generation in existing `CurveDisplay.tsx` and `AnswerTile.tsx` — **deleted**. Moved to `curveRender.ts` primitives consumed by the new `EQPanel` / `EQAnswerTile` / `CompPanel` / `CompAnswerTile` components.

### 7.4 Tests

- `src/lib/curveRender.test.ts` — Catmull-Rom continuity smoke test (path is C¹ across boundaries), `logFreqMap` inverse round-trip, `bidirectionalFillPath` produces valid closed sub-paths for mixed-sign curves.
- `src/lib/compressorMath.test.ts` — `kneeOutput` continuity at threshold ± knee/2 boundaries, monotonicity, asymptotic slope = 1/ratio above knee; `envelopeFollower` convergence to target GR within ~5τ of attack, decay to 0 within ~5τ of release.
- `src/views/DrillPage.test.tsx` — rendering tests for the warm shell + plugin panel structure (no visual regression yet, but DOM presence assertions for `.plugin-panel`, `.chip-strip`, etc).

## 8. Non-goals

- **Per-band rainbow colors.** v1 is single-band — see original spec §6. Multi-band is v2.
- **Pro-C Style selector** (Clean / Classic / Opto / Vocal / Mastering / Bus / Punch / Pumping). We use `DynamicsCompressorNode`'s single algorithm.
- **Sidechain, mid-side, parallel compression.** Single-channel single-move drill.
- **Draggable bands or knobs.** Drill is read-only — the user listens and picks. Tiles do not animate or respond to anything except hover/pick.
- **AudioWorklet compressor** for bit-exact visual/audio coupling. Deferred to v2.
- **Light mode.** Dark only, sister-app pattern.
- **Mobile-first.** Responsive but desk-oriented (engineers train at desks).
- **Pixel-for-pixel copy of any specific commercial plugin's UI.** We render to the *paradigm* (log axis, multi-pass curve glow, knee transfer function, GR fill descending from top), not the proprietary chrome of any one product.

---

## Out-of-scope sections (deferred to original spec)

- §0 — concept and pillars: stand
- §1 — audience and voice: stand (voice tightens to be slightly less "console clinical" and more "studio engineer warm" but still no exclamation marks, no theatrics; rephrasings are an editorial pass during implementation, not a spec section)
- §3 — app structure: stands (Home / Drill / Reveal)
- §4 — drill mechanics: stands
- §5 — architecture: stands; this spec specifies presentation, not generation
- §6 — non-goals (those not relisted in §8 above): stand

End of refinement spec.
