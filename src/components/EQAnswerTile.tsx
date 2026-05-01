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
  /** Static pre-spectrum from the source clip; if null, no spectrum is rendered. */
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

  const preD = useMemo(
    () => staticSpectrum ? staticSpectrumPath(staticSpectrum, sampleRate, fx, yBottom, yTop) : null,
    [staticSpectrum, sampleRate, fx, yBottom, yTop],
  );
  const postD = useMemo(
    () => staticSpectrum ? shiftedSpectrumPath(staticSpectrum, sampleRate, fx, yBottom, yTop, eq) : null,
    [staticSpectrum, sampleRate, fx, yBottom, yTop, eq],
  );

  const uid = useMemo(() => `tile-${Math.random().toString(36).slice(2, 9)}`, []);

  const chips: Chip[] = [
    { label: 'type', value: eqTypeLabel(eq.type) },
    { label: 'freq', value: fmtFreq(eq.freq) },
    {
      label: 'gain',
      value: eq.type === 'cut-l' || eq.type === 'cut-h' ? '—' : fmtGain(eq.gain),
      dim: eq.type === 'cut-l' || eq.type === 'cut-h',
    },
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
      className={`bg-[linear-gradient(180deg,var(--color-ink-850),var(--color-ink-900))] border rounded-lg overflow-hidden transition text-left w-full ${stateClasses[state]} ${interactive ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]' : ''}`}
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
          {HALF_DEC.map(hz => <line key={`h-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-half)" strokeWidth={1} />)}
          {MINOR_DEC.map(hz => <line key={`m-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-minor)" strokeWidth={1} />)}
          {DECADES.map(hz => <line key={`d-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom} stroke="var(--color-device-grid-major)" strokeWidth={1} />)}
          {[12, 6, -6, -12].map(db => <line key={`y-${db}`} x1={xMin} y1={fy(db)} x2={xMax} y2={fy(db)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />)}
          <line x1={xMin} y1={yZero} x2={xMax} y2={yZero} stroke="var(--color-device-grid-major)" strokeWidth={1} />

          {/* Pre + post spectrum (dim) */}
          {preD && <path d={preD} fill={`url(#${uid}-preFill)`} />}
          {postD && <path d={postD} fill={`url(#${uid}-postFill)`} />}

          {/* EQ curve fill */}
          {curve.fillD && <path d={curve.fillD} fill={`url(#${uid}-curveFill)`} />}

          {/* Curve glow stack */}
          <path d={curve.d} stroke="var(--color-signal-cyan-400)" strokeOpacity={0.20} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" filter={`url(#bloom-${uid})`} />
          <path d={curve.d} stroke="var(--color-signal-cyan-300)" strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={curve.d} stroke="#ffffff" strokeOpacity={0.45} strokeWidth={0.6} fill="none" />

          {/* Numbered band point — peak / shelf only */}
          {(eq.type === 'peak' || eq.type === 'shelf-l' || eq.type === 'shelf-h') && <>
            <circle cx={bandX} cy={bandY} r={11} fill="var(--color-signal-cyan-400)" fillOpacity={0.18} />
            <circle cx={bandX} cy={bandY} r={6.5} fill="var(--color-signal-cyan-400)" />
            <text x={bandX} y={bandY + 2.8} textAnchor="middle" fill="#020617" fontSize={8} fontWeight={700}>1</text>
          </>}

          {/* Frequency labels */}
          {DECADES.map(hz => (
            <text key={`fl-${hz}`} x={fx(hz)} y={H - 8} textAnchor="middle" fill="var(--color-device-rail-text)" fontSize={8} fontFamily="Inter">{FREQ_LABELS[hz]}</text>
          ))}
          {/* dB labels (right) */}
          {DB_TICKS.map(([db, lbl]) => (
            <text key={`yl-${db}`} x={W - PAD_R + 20} y={fy(db) + 3} textAnchor="end"
              fill={db === 0 ? 'var(--color-device-axis-text)' : 'var(--color-device-rail-text)'}
              fontSize={7.5} fontFamily="Inter">{lbl}</text>
          ))}
        </svg>
      </div>
      <ChipStrip chips={chips} variant="tile" />
    </button>
  );
}

function staticSpectrumPath(
  bins: Float32Array,
  sampleRate: number,
  fx: (hz: number) => number,
  yBottom: number,
  yTop: number,
): string | null {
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
  return `${(hz / 1000).toFixed(hz >= 9950 ? 0 : 2)} kHz`;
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
