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

type Sample = { t: number; inDb: number; gr: number };

export function CompPanel({ comp, preRmsDb, postRmsDb, className }: Props) {
  const ringRef = useRef<Sample[]>([]);
  const [, forceRender] = useState(0);

  useEffect(() => {
    if (preRmsDb === null || postRmsDb === null) return;
    const now = performance.now();
    const gr = Math.max(0, preRmsDb - postRmsDb);
    ringRef.current.push({ t: now, inDb: preRmsDb, gr });
    const cutoff = now - TIME_WINDOW_MS;
    while (ringRef.current.length > 0 && ringRef.current[0].t < cutoff) ringRef.current.shift();
    forceRender(n => n + 1);
  }, [preRmsDb, postRmsDb]);

  const xMin = PAD_L, xMax = W - PAD_R;
  const yTop = PAD_T, yBottom = H - PAD_B;
  const yThr = ySpec(comp.threshold, yTop, yBottom);
  const samples = ringRef.current;

  type PathData = { d: string; firstX: number; lastX: number };
  let inputPathData: PathData | null = null;
  let grPathData: PathData | null = null;

  if (samples.length >= 2) {
    const tNow = samples[samples.length - 1].t;
    const tStart = tNow - TIME_WINDOW_MS;
    const xs = samples.map(s => xMin + ((s.t - tStart) / TIME_WINDOW_MS) * (xMax - xMin));
    const inputPts = samples.map((s, i) => [xs[i], ySpec(s.inDb, yTop, yBottom)] as [number, number]);
    const grPts = samples.map((s, i) => [xs[i], yGr(s.gr, yTop, yBottom)] as [number, number]);
    const firstX = xs[0];
    const lastX = xs[xs.length - 1];
    inputPathData = { d: smoothPath(inputPts), firstX, lastX };
    grPathData = { d: smoothPath(grPts), firstX, lastX };
  }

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
  }, [comp.threshold, comp.ratio]);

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
            <line key={`tg-${s}`} x1={xMin + (s / 2) * (xMax - xMin)} y1={yTop} x2={xMin + (s / 2) * (xMax - xMin)} y2={yBottom}
              stroke="var(--color-device-grid-minor)" strokeWidth={1} />
          ))}
          {/* dB gridlines */}
          {[-12, -24, -36, -48].map(db => (
            <line key={`dg-${db}`} x1={xMin} y1={ySpec(db, yTop, yBottom)} x2={xMax} y2={ySpec(db, yTop, yBottom)}
              stroke="var(--color-device-grid-minor)" strokeWidth={1} />
          ))}

          {/* Threshold line */}
          <line x1={xMin} y1={yThr} x2={xMax} y2={yThr}
            stroke="var(--color-signal-cyan-300)" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="4 4" />
          <text x={xMin + 6} y={yThr - 4} fill="var(--color-signal-cyan-300)" fillOpacity={0.65}
            fontSize={9} fontFamily="Inter">thr {comp.threshold.toFixed(0)}</text>

          {/* Input envelope (smooth path with closed area) */}
          {inputPathData && <>
            <path d={`${inputPathData.d} L ${inputPathData.lastX} ${yBottom} L ${inputPathData.firstX} ${yBottom} Z`} fill="url(#cp-inputFill)" />
            <path d={inputPathData.d} stroke="var(--color-signal-cyan-300)" strokeOpacity={0.85} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>}

          {/* GR fill descending from top (rectangle baseline at yTop) */}
          {grPathData && <>
            <path d={`${grPathData.d} L ${grPathData.lastX} ${yTop} L ${grPathData.firstX} ${yTop} Z`} fill="url(#cp-grFill)" />
            <path d={grPathData.d} stroke="var(--color-signal-brass-400)" strokeOpacity={0.30} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#bloom-cp-main)" />
            <path d={grPathData.d} stroke="var(--color-signal-brass-300)" strokeWidth={1.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path d={grPathData.d} stroke="#fff5dc" strokeOpacity={0.50} strokeWidth={0.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>}

          {/* Knee inset (top-right corner) */}
          <rect x={inX} y={inY} width={inW} height={inH} fill="#06070a" stroke="#1a1d24" strokeWidth={1} rx={4} />
          <path d={`M ${kx(-kneeRange)} ${ky(-kneeRange)} L ${kx(0)} ${ky(0)}`}
            stroke="var(--color-paper-faint)" strokeOpacity={0.4} strokeWidth={1} strokeDasharray="2 3" />
          <path d={kneePath} stroke="var(--color-signal-brass-400)" strokeOpacity={0.25} strokeWidth={4}
            fill="none" strokeLinecap="round" strokeLinejoin="round" filter="url(#bloom-cp-main)" />
          <path d={kneePath} stroke="var(--color-signal-brass-300)" strokeWidth={1.4}
            fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={kneePath} stroke="#fff5dc" strokeOpacity={0.50} strokeWidth={0.5}
            fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={kx(comp.threshold)} cy={ky(comp.threshold)} r={3} fill="var(--color-signal-brass-400)" />
          <text x={inX + 8} y={inY + 14} fill="var(--color-device-rail-text)" fontSize={8}
            fontFamily="Inter" letterSpacing="0.5">KNEE</text>

          {/* GR meter (right edge) */}
          <rect x={meterX} y={yTop} width={22} height={yBottom - yTop} fill="#06070a" stroke="#1a1d24" strokeWidth={1} rx={2} />
          <rect x={meterX + 1} y={yTop + 1} width={20} height={Math.max(0, meterFillY - yTop - 1)}
            fill="var(--color-signal-brass-400)" fillOpacity={0.65} />
          {[0, -6, -12, -18].map(db => {
            const y = yTop + (-db / GR_MAX) * (yBottom - yTop);
            return <text key={`gm-${db}`} x={meterX + 30} y={y + 3} fill="var(--color-device-rail-text)"
              fontSize={8} fontFamily="Inter">{db}</text>;
          })}
          <text x={meterX + 30} y={yBottom + 14} fill="var(--color-device-rail-text)" fontSize={8}
            fontFamily="Inter" letterSpacing="0.5">GR</text>

          {/* Time labels */}
          {([['−2.0 s', 0], ['−1.0 s', 1], ['now', 2]] as const).map(([lbl, s]) => (
            <text key={`tl-${s}`} x={xMin + (s / 2) * (xMax - xMin)} y={H - 10} textAnchor="middle"
              fill="var(--color-device-rail-text)" fontSize={9} fontFamily="Inter">{lbl}</text>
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
