import { useMemo, useRef } from 'react';
import type { EQParams } from '../types';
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

  const peakBinsRef = useRef<Float32Array | null>(null);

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

  // Peak-hold: running max of post bins with linear decay (~1.5 s @ 60 fps).
  if (postSpectrum) {
    if (!peakBinsRef.current || peakBinsRef.current.length !== postSpectrum.length) {
      peakBinsRef.current = new Float32Array(postSpectrum.length);
      peakBinsRef.current.fill(-100);
    }
    const peaks = peakBinsRef.current;
    const decayDb = 0.45;  // empirical: drop 0.45 dB/frame for ~1.5 s decay from typical -18 dB
    for (let i = 0; i < peaks.length; i++) {
      const v = postSpectrum[i];
      peaks[i] = v > peaks[i] ? v : peaks[i] - decayDb;
    }
  }
  const peakD = spectrumStrokePath(peakBinsRef.current, sampleRate, fx, yBottom, yTop);

  const chips: Chip[] = eq
    ? [
        { label: 'band 1', value: eqTypeLabel(eq.type) },
        { label: 'freq', value: fmtFreq(eq.freq) },
        {
          label: 'gain',
          value: eq.type === 'cut-l' || eq.type === 'cut-h' ? '—' : fmtGain(eq.gain),
          dim: eq.type === 'cut-l' || eq.type === 'cut-h',
        },
        { label: 'q', value: eq.q.toFixed(1) },
        {
          label: 'slope',
          value: eq.type === 'cut-l' || eq.type === 'cut-h' ? '12 dB/oct' : '—',
          dim: !(eq.type === 'cut-l' || eq.type === 'cut-h'),
        },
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
            <line key={`h-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom}
              stroke="var(--color-device-grid-half)" strokeWidth={1} />
          ))}
          {/* Decade gridlines */}
          {DECADES.map(hz => (
            <line key={`d-${hz}`} x1={fx(hz)} y1={yTop} x2={fx(hz)} y2={yBottom}
              stroke={EMPHASIZED.has(hz) ? 'var(--color-device-grid-major)' : 'var(--color-device-grid-minor)'} strokeWidth={1} />
          ))}
          {/* dB gridlines */}
          {[12, 6, -6, -12].map(db => (
            <line key={`dB-${db}`} x1={xMin} y1={fy(db)} x2={xMax} y2={fy(db)}
              stroke="var(--color-device-grid-minor)" strokeWidth={1} />
          ))}
          {/* 0 dB emphasized */}
          <line x1={xMin} y1={yZero} x2={xMax} y2={yZero} stroke="var(--color-device-grid-major)" strokeWidth={1} />

          {/* Pre-spectrum (dim) */}
          {preD && <path d={preD} fill="url(#eq-preFill)" />}
          {/* Post-spectrum (brighter) */}
          {postD && <path d={postD} fill="url(#eq-postFill)" />}

          {/* Peak-hold trace */}
          {peakD && <path d={peakD} stroke="var(--color-signal-cyan-300)" strokeOpacity={0.32} strokeWidth={0.7} fill="none" strokeLinecap="round" strokeLinejoin="round" />}

          {/* EQ curve fill */}
          {curveData?.fillD && <path d={curveData.fillD} fill="url(#eq-curveFill)" />}

          {/* EQ curve glow stack */}
          {curveData && <>
            <path d={curveData.d} stroke="var(--color-signal-cyan-400)" strokeOpacity={0.20} strokeWidth={7}
              fill="none" strokeLinecap="round" strokeLinejoin="round"
              filter="url(#bloom-eq-main)" />
            <path d={curveData.d} stroke="var(--color-signal-cyan-300)" strokeWidth={2.2}
              fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d={curveData.d} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={0.8}
              fill="none" />
          </>}

          {/* Numbered band point (only for peak / shelf — cuts have no band-point) */}
          {curveData && eq && (eq.type === 'peak' || eq.type === 'shelf-l' || eq.type === 'shelf-h') && <>
            <circle cx={curveData.bandX} cy={curveData.bandY} r={14}
              fill="var(--color-signal-cyan-400)" fillOpacity={0.18} />
            <circle cx={curveData.bandX} cy={curveData.bandY} r={8} fill="var(--color-signal-cyan-400)" />
            <text x={curveData.bandX} y={curveData.bandY + 3} textAnchor="middle"
              fill="#020617" fontSize={9} fontWeight={700}>1</text>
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
  for (let i = 0; i < bins.length; i++) {
    const hz = (i * sampleRate) / (2 * bins.length);
    if (hz < 20) continue;
    if (hz > 20000) break;
    const t = Math.max(0, Math.min(1, (bins[i] - dbFloor) / (dbCeil - dbFloor)));
    pts.push([fx(hz), yBottom - t * (yBottom - yTop)]);
  }
  if (pts.length === 0) return null;
  const path = smoothPath(pts);
  return `${path} L ${pts[pts.length - 1][0].toFixed(3)} ${yBottom.toFixed(3)} L ${pts[0][0].toFixed(3)} ${yBottom.toFixed(3)} Z`;
}

function spectrumStrokePath(
  bins: Float32Array | null,
  sampleRate: number,
  fx: (hz: number) => number,
  yBottom: number,
  yTop: number,
): string | null {
  if (!bins || bins.length === 0) return null;
  const dbCeil = 0, dbFloor = -60;
  const pts: [number, number][] = [];
  for (let i = 0; i < bins.length; i++) {
    const hz = (i * sampleRate) / (2 * bins.length);
    if (hz < 20) continue;
    if (hz > 20000) break;
    const t = Math.max(0, Math.min(1, (bins[i] - dbFloor) / (dbCeil - dbFloor)));
    pts.push([fx(hz), yBottom - t * (yBottom - yTop)]);
  }
  if (pts.length === 0) return null;
  return smoothPath(pts);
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
