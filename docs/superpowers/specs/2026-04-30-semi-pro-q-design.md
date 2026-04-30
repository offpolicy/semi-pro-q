# semi-pro-q — Design Spec (v1)

> Sister project to **attune** (pitch ear-training) and **rushing-dragging** (timing ear-training). Same family — browser-only, no accounts, GitHub Pages — different room.

## 0. Concept

**semi-pro-q** is an audio-engineering ear-training app for hobbyist-to-professional producers. The user hears a clean source clip, then the same clip processed through an EQ or compressor, and picks which of four moves was applied.

The defining design move: drill panels visually mirror the de facto DAW EQ/compressor paradigm — Pro-Q-style for the EQ drill, Pro-C-style for the compressor drill. The user's ear, eye, and motor memory train on the same UI patterns they reach for in real production. The pedagogical reflex it builds is the one that matters at the mix stage:

> *"I hear that boxiness in the low-mids → I'd cut around 300 Hz, narrow Q, ~3 dB."*

We'll call v1 a success when a producer can take a drill, find out whether they were right, and want to go again.

### Three pillars

1. **Engineer-authentic visuals.** Drill panels read as real DAW plugin UIs — log frequency axis, live spectrum analyzer, numbered colored band points, multi-pass curve rendering. Not a cute abstraction.
2. **Single skill per take.** Each round drills one move (one EQ band, or one compressor configuration). No multi-band chains in v1.
3. **No accounts, browser-only, instant.** Open the URL, take a drill in seconds. Scores live in the tab; closing it resets everything.

### Important non-copy boundary

We match the **paradigm** of widely-used DAW EQ/compressor plugins (dark spectrum-analyzer view, log frequency axis, numbered band points, knobs-with-readouts compressor layout) — that paradigm is the de facto standard across many products and is the pedagogical point. We do **not** copy proprietary assets, icons, or branding from any specific commercial product. Anyone working on the visual implementation: redraw from scratch in our token system; reference the *category*, not specific products.

## 1. Audience & voice

### 1.1 Audience

**Hobbyist / bedroom producers through working professionals.** Knows what EQ and compression do, has used a DAW EQ before, but can't reliably name a frequency by ear or estimate compression amount in dB. Comfortable with engineer vocabulary (Q, ratio, attack, makeup gain). Appreciates onboarding hints but doesn't need a primer on what "EQ" means.

The five-level difficulty ladder serves the full range: level 1 is approachable for someone who's just downloaded their first DAW; level 5 ("golden ears") drills at the limits — 1.5 dB moves, narrow Q, in the difficult midrange — and is intended to challenge working engineers.

### 1.2 Voice & mood

**Clinical, focused, console-side** — the moment a working engineer is listening to a mix and deciding what to do next. Not warm-and-cozy like attune's kitchen-table mood. Not theatrical like rushing-dragging's brass-stage-light drama. The mood is *console at low light, monitors at low volume, ears tuned in*.

### 1.3 Vocabulary

Real DAW terms throughout. Borrow what producers actually say:

| Concept | Label | Coded as |
|---|---|---|
| A single drill question | **take** ("take 3") | studio |
| The audio comparison | **bypass** | engineer move |
| Reveal phase after answer | **gain match · reveal** | engineer move |
| Difficulty levels (1–5) | `rough · production · mix · master · golden ears` | mix workflow |

Level names appear as a small subtitle under a numeric level indicator (`level 3 · mix`), never as the primary control.

### 1.4 Voice anti-patterns

- No exclamation marks anywhere. No "Awesome!", no "Nailed it!"
- No DAW jargon turned into puns ("let's *compress* your skills")
- No TikTok-speak, no slang dated in two years
- No fireworks, badges, XP, mascots, streak animations. Stats live quietly in a footer strip — same gamification budget as both sister projects.

### 1.5 Feedback voice

Short, neutral, one line:

- Correct: `✓ +5.0 dB · 1.5 kHz · Q 1.0`
- Wrong: `✗ you picked +6.0 · 800 Hz · Q 1.5  ·  actual: +5.0 · 1.5 kHz · Q 1.0`

## 2. Visual language

### 2.1 Mood

Console at low light. Cool, technical, restrained. Black is for letting the spectrum analyzer breathe.

### 2.2 Palette

Dark only for v1. Light mode is deferred. Single-accent rule still holds; the accent is different from sister projects (cool electric blue rather than amber).

| Token | Hex | Use |
|---|---|---|
| `--console-950` | `#08090c` | Page background — near-black with slight blue undertone |
| `--console-900` | `#0d1014` | Default surface — cool dark slate |
| `--console-850` | `#161b22` | Card surface (answer tiles, raised panels) |
| `--console-800` | `#202833` | Hover, raised |
| `--console-700` | `#303a47` | Borders, gridlines |
| `--signal-400` | `#6ec1ff` | **Primary accent** — cool electric blue (curve color, focus rings, live spectrum) |
| `--signal-300` | `#a8dcff` | Highlight on accent (curve mid-stroke) |
| `--ok-400`     | `#6fd99a` | Correct-answer feedback only — never decorative |
| `--mono-100`   | `#e7eaef` | Primary text (cool off-white) |
| `--mono-300`   | `#a4adb8` | Secondary text |
| `--mono-500`   | `#5b6573` | Tertiary, hairlines |

**Per-band colors** (reserved for future multi-band drills): standard EQ-rainbow per FabFilter / iZotope / Logic conventions — red, orange, yellow, green, cyan, magenta. Not in scope for v1's single-band drill.

### 2.3 Rules

- One accent (`signal`). No secondary brand color.
- `ok` is reserved for "correct" — never decorative.
- Grid and panel surfaces use very subtle gradients for depth (e.g., display panel `linear-gradient(180deg, #0c1015, #080b10)`). Subtle, not theatrical.
- Borders are `--console-700` at 1px. Use sparingly.

### 2.4 Typography

| Use | Family | Weight | Notes |
|---|---|---|---|
| UI / body | **Inter** | 400–600 | |
| Numerical readouts (Hz, dB, Q, ratio, ms) | **Inter** with `tnum`, tabular nums | 500 | Always tabular |
| Display / screen titles | **Inter** | 700, slightly tracked | |

**No Fraunces** (that's attune's voice — would feel out of place here). No serifs anywhere. No italic for English emphasis. Italic is reserved for parameter shorthand in caption strings (e.g., *Q 0.7*).

### 2.5 Layout

The drill page is **wide and flat like a DAW window** — gone is the 720 px score-page column from attune. Drill page splits horizontally: spectrum/curve display on top (~50% of vertical space), controls and answer tiles below. Content stretches near edge-to-edge on desktop. Mobile collapses vertically (see §6.7 — mobile is responsive but not the primary target).

### 2.6 Curve rendering

The single most distinctive visual element. Multi-pass strokes give the "phosphor on dark" glow that real DAW EQs have:

- **Outer halo:** 6 px stroke at opacity 0.18 (`--signal-400`)
- **Mid stroke:** 2.5 px at opacity 0.95 (`--signal-300`)
- **Core highlight:** 1 px at opacity 0.5 (white)
- **Fill below curve:** vertical gradient, `--signal-400` at 0.28 opacity at peak fading to 0 at 0 dB

Numbered band points sit at parameter peaks: 9 px filled circle in `--signal-400`, 14 px halo behind, white-on-dark numeral inside.

### 2.7 Spectrum analyzer

Live, behind the curve. Many fine vertical bars at log-spaced positions with soft fade gradient. A dim peak-hold trace overlays. Universal in modern DAW EQs — including this is what makes the drill page *read* as a real plugin.

### 2.8 What we don't do

No notation glyphs. No warm-light ornament. No paper texture. No staff lines. No spotlight, no radial glow. Save those for the sister projects. The aesthetic is *flat, measured, illuminated by the screen itself*.

## 3. App structure & screens

Three screens, in order of appearance.

### 3.1 Home

Full-bleed dark page. Single-axis card grid. Each card represents one effect drill.

```
+──────────────── semi-pro-q ──────────────────+
|                                              |
|   train your engineer's ear.                 |
|   pick a drill.                              |
|                                              |
|   ┌─────────────┐ ┌─────────────┐            |
|   │  i.         │ │  ii.        │            |
|   │  EQ         │ │  COMPRESSION│            |
|   │  match the  │ │  match the  │            |
|   │  curve      │ │  settings   │            |
|   │  best 67%   │ │  best 41%   │            |
|   └─────────────┘ └─────────────┘            |
|                                              |
|   ┌─────────────┐ ┌─────────────┐            |
|   │ iii. (soon) │ │ iv. (soon)  │            |
|   │  REVERB     │ │  SATURATION │            |
|   └─────────────┘ └─────────────┘            |
|                                              |
+──────────────────────────────────────────────+
```

- **Active cards** show ordinal, effect name, mode subtitle, and (after first session) a `best X%` stat line.
- **Coming-soon cards** are dimmed, no hover, no stat line. The matrix shape is the point — it signals roadmap visually. (Same disabled-card pattern attune uses.)
- One short masthead line. No long onboarding copy. Primer/explainer is on the *drill page*, not home.

### 3.2 Drill page

Layout, top to bottom:

1. **Meta strip** — breadcrumb (`semi-pro-q · EQ · match the curve`), take counter, level indicator with subtitle (`level 2 · production`)
2. **Spectrum + curve display** — main visual, ~50% of vertical space
3. **Transport row** — bypass button, restart-loop button, listening-status indicator
4. **Answer prompt + four tiles** (A / B / C / D)
5. **Footer stats strip** — session score, accuracy, streak, reset link

**Settings drawer.** Level selector and source-clip type filter live in a small gear icon → drawer in the meta strip, out of the way. Defaults are sensible enough that most users never open it.

**Navigation back to home.** The `semi-pro-q` segment of the breadcrumb is a link back to home. No additional back button — the breadcrumb is the navigation, matching attune's pattern.

**First-visit primer.** A thin top strip the first time a user opens any effect drill: *"Hear the dry source. Toggle bypass to hear it processed. Pick the move that was applied."* Auto-dismisses after the first take, never returns. (Echoes rushing-dragging's primer pattern.)

### 3.3 Reveal state

Not a separate page — the same drill page transitions through a brief reveal phase after the user commits an answer:

- Non-selected, non-correct tiles fade to ~30% opacity (200ms).
- Correct tile gets a faint `--ok-400` outline.
- User's pick (if wrong) gets a muted outline. **No red.** Wrong-answer signaling stays neutral; we follow attune's rule that color isn't the only signal — feedback always has a glyph (✓/✗) and a text line.
- The correct EQ curve renders into the **main display** with the same multi-pass glow (replacing the listening-state spectrum-only view).
- Bypass remains live. The user can A/B with the answer in front of them and *feel* the move.
- Single button: `next take →` (also bound to `space` and `enter`).

The reveal is **educational**, not a verdict — the listener can re-A/B with the parameters now visible.

## 4. Drill mechanics

### 4.1 Take generation

Each take is a `(source clip, effect parameters, candidate set)` triple, generated client-side at random within the bounds of the current level.

**1. Pick a source clip.** Random from the clip library, mixing single-instrument and mix-snippet clips across takes. Each clip carries metadata (see §5.4) declaring its useful EQ frequency range and dynamic range, so the take generator only picks moves that are *audible* on this material (e.g., never put a 200 Hz cut on a hi-hat).

**2. Pick the correct effect parameters.** Bounded by level.

For EQ (matching the five `type` values in `EQParams`, §5.2):
- **Move type** — peak (boost or cut), low shelf (boost or cut), high shelf (boost or cut), low cut (HP filter, no gain), high cut (LP filter, no gain). Boost vs. cut is the sign of `gain`, not a separate type.
- **Frequency** — sampled within a level-appropriate range (edges at low levels, midrange at high levels, since 1–4 kHz is hardest to ear-train)
- **Gain** — level controls magnitude:
  - level 1 (`rough`): ±10 to ±12 dB
  - level 2 (`production`): ±6 to ±8 dB
  - level 3 (`mix`): ±3 to ±5 dB
  - level 4 (`master`): ±2 to ±3 dB
  - level 5 (`golden ears`): ±1.5 to ±2 dB
- **Q** — level controls width:
  - level 1: 0.5–1.0 (wide bell)
  - level 5: 3–6 (narrow bell)

For compression:
- **Threshold** — sampled relative to the clip's RMS (so absolute dB values vary with content)
- **Ratio** — level 1: 6:1 to 10:1; level 5: 1.3:1 to 1.8:1
- **Attack / release** — fixed at low levels (typical mid values), sampled at high levels
- **Auto-makeup gain** — always applied so loudness match isn't the trick

**3. Generate three plausible distractors.** This is the heart of drill quality.
- At low difficulty: distractors share the same move *type family* as the correct answer (so the user picks parameter values within a category).
- At high difficulty: types are mixed (so the family itself becomes part of the question).
- **At least one distractor is the opposite-sign version** of the correct move (e.g., a cut at the same frequency the correct move boosts) — a classic ear-trap.

**4. Shuffle.** Correct answer is randomly assigned to one of A / B / C / D so position carries no information.

### 4.2 Audio playback

Web Audio API graph for a single drill page:

```
HTMLAudioElement (looping source clip)
    │
    ▼
MediaElementAudioSourceNode
    │
    ├──► (when bypassed) ─────► AudioContext.destination
    │
    └──► EffectChainNode  ────► AudioContext.destination
                                (BiquadFilterNode for EQ
                                 / DynamicsCompressorNode for compression)
```

**Bypass swaps which path is connected to the destination — same playhead.** The audio doesn't restart on toggle; the user hears the parameter difference, not "loop restart with parameter X" → "loop restart with parameter Y". This is the universal engineer A/B technique and is the main reason this app is pedagogically faithful to real workflow.

Loop length is short (4–8 seconds typical) so the listener can sit with one moment.

A `restart loop` button is available for cases where the user wants to re-hear from the top.

### 4.3 Answer & reveal flow

1. User clicks a tile to commit. **No "are you sure" dialog** — clicks are confident.
2. All tiles freeze (no more clicks).
3. Reveal animation runs (200 ms): non-selected, non-correct tiles fade to 30%; correct tile gets `--ok-400` outline; user's pick (if wrong) gets a muted outline.
4. Correct curve renders into the main display.
5. Bypass remains live so the user can re-A/B.
6. Feedback line shows.
7. `next take →` button is the only forward control. Space / enter advance.

### 4.4 Round / session model

- **Open-ended sessions.** No "10 take" set; the user plays until they stop. (Same as attune.)
- **Running stats live in the footer**: `session 12/18 · accuracy 67% · streak 04`.
- **Optional teaching beat.** When a wrong pick is "close" to the correct answer (same frequency band, opposite sign; or same sign within ±20% of the correct gain), append a short phrase like `close — only 200 Hz off` to the feedback line. Only on close-misses; ordinary wrong answers get the plain feedback.
- **Tab-only persistence.** Score and streak live in the current tab. Closing it clears everything.

## 5. Architecture & content

### 5.1 Tech stack

Same family as sister projects:

- **React 19 + TypeScript** for the UI
- **Vite** for dev/build
- **Tailwind CSS v4** (`@tailwindcss/vite`) with `console-*` / `signal-*` / `mono-*` palette tokens declared at the root
- **Web Audio API** for all real-time audio processing — no Tone.js (rushing-dragging) or smplr (attune); neither fits here. We're not generating notes or driving sample-based instruments; we're processing pre-recorded clips through real-time effects. The Web Audio standard nodes (`BiquadFilterNode`, `DynamicsCompressorNode`, `AnalyserNode`) cover what's needed.
- **State**: lightweight React state + Context for the current session. No Redux/Zustand — session state is small (current take, score, streak, level, last reveal).
- **Persistence**: in-tab only via `useState`/Context. Settings (level, source-type filter) persisted to `sessionStorage` so they survive a reload but not a tab close — mirrors rushing-dragging's pattern.

### 5.2 Audio engine module (`src/audio`)

A single module wrapping the Web Audio graph. Public interface:

```ts
type EffectId = 'eq' | 'compression';

type EQParams = {
  type: 'peak' | 'shelf-l' | 'shelf-h' | 'cut-l' | 'cut-h';
  freq: number;   // Hz
  gain: number;   // dB (ignored for cut filters)
  q: number;
};

type CompParams = {
  threshold: number;  // dB
  ratio: number;
  attack: number;     // s
  release: number;    // s
  makeup: number;     // dB (auto-calculated)
};

audioEngine.loadClip(url: string): Promise<void>;
audioEngine.applyEffect(effect: EffectId, params: EQParams | CompParams): void;
audioEngine.setBypass(on: boolean): void;
audioEngine.play(): void;
audioEngine.stop(): void;
audioEngine.onSpectrum(cb: (bins: Float32Array) => void): Unsubscribe;
```

EQ uses `BiquadFilterNode` directly (the standard supports peaking, lowshelf, highshelf, lowpass, highpass — exactly the move types we need). Compression uses `DynamicsCompressorNode` with auto-makeup gain calculated from the clip's pre-effect RMS. Spectrum data comes from an `AnalyserNode` tapped post-effect.

**One audio engine instance per drill page**, created on mount, torn down on unmount.

### 5.3 Take engine module (`src/takes`)

A pure-function module, no audio knowledge. Public interface:

```ts
type Take = {
  clipId: string;
  correct: EQParams | CompParams;
  candidates: (EQParams | CompParams)[];  // length 4, includes correct
  correctIndex: 0 | 1 | 2 | 3;
};

generateTake(
  level: 1 | 2 | 3 | 4 | 5,
  effect: EffectId,
  clipMeta: ClipMeta,
  rng: () => number
): Take;
```

Pure function = trivially unit-testable. Distractor heuristics (§4.1) live here, not in any UI code.

### 5.4 Source clip library

- **Format**: MP3 at 192 kbps, mono, 4–8 seconds, looped seamlessly. (MP3 over WAV for bundle size; 192 kbps is well above the threshold where EQ training is meaningful.)
- **Volume**: clips loudness-normalized to −18 LUFS so EQ/compression moves are reliably audible without surprises.
- **Bundling**: clips live in `public/clips/` and ship with the static site.
- **Manifest**: `public/clips/clips.json` lists each clip with:

```ts
type ClipMeta = {
  id: string;
  filename: string;
  family: 'drum-kick' | 'drum-snare' | 'drum-hat' | 'drum-loop'
        | 'vocal' | 'guitar-electric' | 'guitar-acoustic'
        | 'bass' | 'piano' | 'synth-pad' | 'synth-lead' | 'mix';
  usefulFreqRange: [number, number];   // Hz; take generator stays in this range
  dynamicRange: number;                // dB; compression generator uses this
  loopLengthSec: number;
};
```

Take engine filters by `family` and `usefulFreqRange`.

- **v1 target: ~25 clips** — roughly a dozen single-instrument and a dozen mix snippets. Enough for hours of variation given parameter randomization.
- **Sourcing**: CC0 / public-domain stems (Freesound, public-domain sample packs). License attribution lives in `public/clips/LICENSES.md`. **No copyrighted material.** Distributing licensed audio in a public GitHub Pages site is a trap to avoid.

### 5.5 Repository structure

```
semi-pro-q/
├── public/
│   ├── clips/               # source audio (MP3) + clips.json + LICENSES.md
│   └── favicon.svg
├── src/
│   ├── audio/               # audioEngine (Web Audio graph)
│   ├── takes/               # takeEngine (pure parameter generation)
│   ├── components/          # UI building blocks (CurveDisplay, AnswerTile, ...)
│   ├── views/               # Home, DrillPage
│   ├── state/               # session state context
│   ├── lib/                 # log-frequency math, color tokens, helpers
│   ├── types.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css            # Tailwind imports + token definitions
├── docs/
│   └── superpowers/specs/   # design docs (this file)
├── index.html
├── package.json
├── vite.config.ts           # base: '/semi-pro-q/' on build, for GitHub Pages
└── tsconfig.json
```

### 5.6 Deployment

- **GitHub Pages**, same pattern as attune: `base: '/semi-pro-q/'` on `command === 'build'` in `vite.config.ts`.
- **GitHub Actions workflow** to build on push to `main` and publish via the Pages-from-Actions model — same pattern attune already has under `.github/workflows`.
- **No backend**, no analytics, no tracking.

### 5.7 Accessibility

- All text ≥ 4.5:1 against its background. `--mono-300` on `--console-900` is the lower bound — verify, don't assume.
- Focus rings on every interactive element. Never `outline: none` without a replacement.
- Keyboard: every action reachable. Shortcuts: `space`/`enter` to commit/advance, `1`–`4` to pick a tile, `b` to toggle bypass. Documented in a footer hint that fades after first use.
- `prefers-reduced-motion` respected: durations collapse to 0; opacity transitions remain.
- ARIA: announce feedback line as a polite live region so screen readers hear correct/wrong without taking focus.
- Color is never the only signal. Feedback always has a glyph (✓/✗) and a text line.

## 6. Non-goals for v1

The list of things we are *not* doing matters as much as the list we are.

- **Multi-band / chained EQ moves.** v1 is single-band only. Two or three simultaneous moves is qualitatively a different drill and earns a separate "chain mode" gate in v2 — not a knob on the level slider.
- **User-uploaded audio.** A real feature, but its own problem (file pipeline, browser memory, license disclaimer for the user's own clips). v2.
- **Reverb, saturation, modulation, delay.** Architecture supports them — `EffectId` is an enum the take engine and audio engine both use — but v1 ships only EQ + compression. Other effects appear on home as `coming soon` cards, dimmed, no hover.
- **Cross-session persistence, accounts, leaderboards.** Tab-only, like sister projects. No server.
- **Adaptive difficulty.** Level is set explicitly. No "the app is reading your accuracy and dialing levels."
- **Mobile-first design.** Responsive (drill page collapses vertically on narrow viewports) but the drill is intended for a desk. Engineers train at desks.
- **Built-in ear-priming course.** No theory lessons, no "learn what 1 kHz sounds like" walkthrough. The drill itself is the teacher.
- **Native apps.** Browser-only. Forever.
- **Pixel-for-pixel copy of any commercial plugin's UI.** We match the *paradigm*. Proprietary assets, icons, and branding are off-limits — see §0.
