import type { EQParams } from '../types';
import { freqToNorm } from '../lib/freq';
import { magnitudeDb } from '../lib/biquadResponse';

const VB_W = 1000;
const VB_H = 320;
const PAD_X = 40;
const PAD_TOP = 20;
const PAD_BOTTOM = 60;
const Y_ZERO = (VB_H - PAD_BOTTOM + PAD_TOP) / 2 + PAD_TOP;
const DB_SPAN = 12;

function freqX(hz: number): number {
  return PAD_X + freqToNorm(hz) * (VB_W - PAD_X * 2);
}
function dbY(db: number): number {
  const yTop = PAD_TOP;
  return Y_ZERO - (db / DB_SPAN) * (Y_ZERO - yTop);
}

const X_TICKS: { hz: number; label: string; emphasize?: boolean }[] = [
  { hz: 20, label: '20' },
  { hz: 50, label: '50' },
  { hz: 100, label: '100' },
  { hz: 200, label: '200' },
  { hz: 500, label: '500' },
  { hz: 1000, label: '1k', emphasize: true },
  { hz: 2000, label: '2k' },
  { hz: 5000, label: '5k' },
  { hz: 10000, label: '10k', emphasize: true },
  { hz: 20000, label: '20k' },
];

const Y_TICKS: { db: number; emphasize?: boolean }[] = [
  { db: 12 }, { db: 6 }, { db: 0, emphasize: true }, { db: -6 }, { db: -12 },
];

type Props = {
  /** EQ curve to draw, or null to draw nothing (just spectrum). */
  eq: EQParams | null;
  /** Spectrum bin amplitudes in dB (e.g., from AnalyserNode getFloatFrequencyData). */
  spectrum: Float32Array | null;
  /** Sample rate of the spectrum (used to map bin index → Hz). */
  sampleRate?: number;
  className?: string;
};

export function CurveDisplay({ eq, spectrum, sampleRate = 44100, className }: Props) {
  const curvePath = eq ? buildCurvePath(eq) : null;
  const fillPath = eq ? buildFillPath(eq) : null;
  const bandPoint = eq ? bandPointFor(eq) : null;
  const spectrumPath = spectrum ? buildSpectrumPath(spectrum, sampleRate) : null;

  return (
    <div className={`relative bg-console-900 border border-console-800 rounded-lg overflow-hidden ${className ?? ''}`}>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="block w-full h-[320px]">
        {Y_TICKS.map(t => (
          <line key={`y-${t.db}`}
                x1={PAD_X} y1={dbY(t.db)} x2={VB_W - PAD_X / 2} y2={dbY(t.db)}
                stroke={t.emphasize ? '#303a47' : '#161c25'} strokeWidth="1" />
        ))}
        {X_TICKS.map(t => (
          <line key={`x-${t.hz}`}
                x1={freqX(t.hz)} y1={PAD_TOP} x2={freqX(t.hz)} y2={VB_H - PAD_BOTTOM}
                stroke={t.emphasize ? '#303a47' : '#161c25'} strokeWidth="1" />
        ))}

        {spectrumPath && (
          <path d={spectrumPath} fill="#6ec1ff" fillOpacity="0.10" stroke="none" />
        )}

        {fillPath && <path d={fillPath} fill="#6ec1ff" fillOpacity="0.12" />}

        {curvePath && (
          <>
            <path d={curvePath} stroke="#6ec1ff" strokeOpacity="0.18" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d={curvePath} stroke="#a8dcff" strokeOpacity="0.95" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d={curvePath} stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {bandPoint && (
          <g>
            <circle cx={bandPoint.x} cy={bandPoint.y} r="14" fill="#6ec1ff" fillOpacity="0.22" />
            <circle cx={bandPoint.x} cy={bandPoint.y} r="9" fill="#6ec1ff" stroke="#08090c" strokeWidth="2" />
            <text x={bandPoint.x} y={bandPoint.y + 4} textAnchor="middle"
                  fontFamily="Inter, sans-serif" fontSize="11" fontWeight="700" fill="#08090c">1</text>
          </g>
        )}

        {Y_TICKS.map(t => (
          <text key={`yl-${t.db}`} x={VB_W - 6} y={dbY(t.db) + 3}
                textAnchor="end" fontFamily="Inter" fontSize="9.5"
                fill={t.emphasize ? '#6b7480' : '#4b5563'}>
            {t.db === 0 ? '0 dB' : (t.db > 0 ? `+${t.db}` : `${t.db}`)}
          </text>
        ))}

        {X_TICKS.map(t => (
          <text key={`xl-${t.hz}`} x={freqX(t.hz)} y={VB_H - PAD_BOTTOM + 18}
                textAnchor="middle" fontFamily="Inter" fontSize="9.5"
                fill={t.emphasize ? '#6b7480' : '#4b5563'}>
            {t.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

function buildCurvePath(eq: EQParams): string {
  const N = 120;
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) {
    const n = i / N;
    const x = PAD_X + n * (VB_W - PAD_X * 2);
    const hz = (10 ** (Math.log10(20) + n * (Math.log10(20000) - Math.log10(20))));
    const db = magnitudeDb(eq, hz);
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${dbY(clampDb(db)).toFixed(2)}`);
  }
  return pts.join(' ');
}

function buildFillPath(eq: EQParams): string {
  const N = 120;
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) {
    const n = i / N;
    const x = PAD_X + n * (VB_W - PAD_X * 2);
    const hz = (10 ** (Math.log10(20) + n * (Math.log10(20000) - Math.log10(20))));
    const db = clampDb(magnitudeDb(eq, hz));
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${dbY(db).toFixed(2)}`);
  }
  pts.push(`L ${VB_W - PAD_X} ${dbY(0)} L ${PAD_X} ${dbY(0)} Z`);
  return pts.join(' ');
}

function bandPointFor(eq: EQParams): { x: number; y: number } | null {
  if (eq.type === 'cut-l' || eq.type === 'cut-h') return null;
  return { x: freqX(eq.freq), y: dbY(clampDb(eq.gain)) };
}

function clampDb(db: number): number {
  return Math.max(-DB_SPAN, Math.min(DB_SPAN, db));
}

function buildSpectrumPath(spectrum: Float32Array, sampleRate: number): string {
  const N = spectrum.length;
  const nyquist = sampleRate / 2;
  const pts: string[] = [];
  let firstAdded = false;
  for (let i = 1; i < N; i++) {
    const hz = (i / N) * nyquist;
    if (hz < 20 || hz > 20000) continue;
    const db = spectrum[i];
    const norm = Math.max(0, Math.min(1, (db + 90) / 90));
    const y = (VB_H - PAD_BOTTOM) - norm * (VB_H - PAD_BOTTOM - PAD_TOP);
    const x = freqX(hz);
    pts.push(`${firstAdded ? 'L' : 'M'} ${x.toFixed(2)} ${y.toFixed(2)}`);
    firstAdded = true;
  }
  if (!firstAdded) return '';
  pts.push(`L ${VB_W - PAD_X} ${VB_H - PAD_BOTTOM}`);
  pts.push(`L ${PAD_X} ${VB_H - PAD_BOTTOM} Z`);
  return pts.join(' ');
}
