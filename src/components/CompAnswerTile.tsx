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

  const chips: Chip[] = [
    { label: 'thr', value: `${comp.threshold.toFixed(0)} dB` },
    { label: 'ratio', value: `${comp.ratio.toFixed(1)}:1` },
    { label: 'atk', value: `${(comp.attack * 1000).toFixed(comp.attack < 0.01 ? 1 : 0)} ms` },
    { label: 'rel', value: `${Math.round(comp.release * 1000)} ms` },
  ];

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
      <div className="tile-canvas brass" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        <div style={{ borderRight: '1px solid #14171c' }}><KneePane comp={comp} /></div>
        <EnvelopePane comp={comp} />
      </div>
      <ChipStrip chips={chips} variant="tile" />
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
  }, [comp.threshold, comp.ratio]);

  const uid = useMemo(() => `knee-${Math.random().toString(36).slice(2, 9)}`, []);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} shapeRendering="geometricPrecision" style={{ display: 'block', width: '100%', height: H }}>
      <defs dangerouslySetInnerHTML={{ __html: bloomFilterDef(uid, 0.85) }} />
      {[-12, -24, -36, -48].map(db => <g key={`g-${db}`}>
        <line x1={xMin} y1={fy(db)} x2={xMax} y2={fy(db)} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
        <line x1={fx(db)} y1={yTop} x2={fx(db)} y2={yBottom} stroke="var(--color-device-grid-minor)" strokeWidth={1} />
      </g>)}
      <path d={`M ${fx(-range)} ${fy(-range)} L ${fx(0)} ${fy(0)}`}
        stroke="var(--color-device-rail-text)" strokeWidth={1} strokeDasharray="3 4" />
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
    const signalDbAtMs = (ms: number) =>
      baseDb + (peakDb - baseDb) * (ss((ms - peakStart) / edge) * (1 - ss((ms - peakEnd) / edge)));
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
  }, [comp.threshold, comp.ratio, comp.attack, comp.release]);

  const uid = useMemo(() => `env-${Math.random().toString(36).slice(2, 9)}`, []);
  const { envD, targD, fillD } = useMemo(() => {
    const pts: [number, number][] = trace.map(s => [fx(s.ms), fy(s.gr)]);
    const targetPts: [number, number][] = trace.map(s => [fx(s.ms), fy(s.targetGr)]);
    const envD = smoothPath(pts);
    const targD = smoothPath(targetPts);
    const fillD = pts.length > 0
      ? `M ${pts[0][0].toFixed(3)} ${yTop.toFixed(3)} ${envD.replace(/^M /, 'L ')} L ${pts[pts.length - 1][0].toFixed(3)} ${yTop.toFixed(3)} Z`
      : '';
    return { envD, targD, fillD };
  }, [trace, yTop]);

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
