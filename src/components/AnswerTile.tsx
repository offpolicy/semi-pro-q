import type { CompParams, EffectId, EffectParams, EQParams } from '../types';
import { magnitudeDb } from '../lib/biquadResponse';
import { freqToNorm } from '../lib/freq';

const TILE_W = 240;
const TILE_H = 100;
const TILE_PAD = 4;

function tileFreqX(hz: number): number {
  return TILE_PAD + freqToNorm(hz) * (TILE_W - TILE_PAD * 2);
}

function tileDbY(db: number): number {
  const span = 12;
  const center = TILE_H / 2;
  const half = TILE_H / 2 - 8;
  return center - (Math.max(-span, Math.min(span, db)) / span) * half;
}

type Props = {
  effect: EffectId;
  letter: 'a' | 'b' | 'c' | 'd';
  params: EffectParams;
  name?: string;
  state: 'idle' | 'selected' | 'correct' | 'wrong-pick' | 'dim';
  onClick?: () => void;
};

export function AnswerTile({ effect, letter, params, name, state, onClick }: Props) {
  const stateClasses: Record<typeof state, string> = {
    idle:           'border-console-800 hover:border-signal-400/55 hover:bg-console-850/80 cursor-pointer',
    selected:       'border-signal-400/80 bg-console-850',
    correct:        'border-ok-400 bg-console-850',
    'wrong-pick':   'border-mono-500 bg-console-850/70',
    dim:            'border-console-800 opacity-30',
  };

  return (
    <button
      type="button"
      onClick={state === 'idle' ? onClick : undefined}
      disabled={state !== 'idle'}
      className={`relative bg-console-850 border rounded-md p-3 transition ${stateClasses[state]}${state === 'idle' ? ' focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950' : ''}`}
      aria-label={`option ${letter.toUpperCase()}`}
    >
      <span className="absolute top-1.5 left-2.5 text-[12px] text-signal-400 font-semibold tabular-nums lowercase">{letter}</span>

      {name && (
        <div className="text-center text-[10px] tracking-[0.18em] uppercase text-mono-200 font-semibold pt-0.5 truncate" title={name}>{name}</div>
      )}

      {effect === 'eq'
        ? <EQTilePreview eq={params as EQParams} />
        : <CompTilePreview comp={params as CompParams} />}

      <div className="text-center text-[11px] text-mono-300 mt-2 tabular-nums">
        {effect === 'eq' ? formatEQChip(params as EQParams) : formatCompChip(params as CompParams)}
      </div>
    </button>
  );
}

function EQTilePreview({ eq }: { eq: EQParams }) {
  const N = 80;
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) {
    const n = i / N;
    const hz = 10 ** (Math.log10(20) + n * (Math.log10(20000) - Math.log10(20)));
    const x = TILE_PAD + n * (TILE_W - TILE_PAD * 2);
    const y = tileDbY(magnitudeDb(eq, hz));
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const d = pts.join(' ');
  const showBand = eq.type !== 'cut-l' && eq.type !== 'cut-h';
  return (
    <svg viewBox={`0 0 ${TILE_W} ${TILE_H}`} className="w-full h-[78px] mt-2">
      <line x1="0" y1={TILE_H / 2} x2={TILE_W} y2={TILE_H / 2} stroke="#1f2630" strokeDasharray="2 4" />
      <path d={d} stroke="#6ec1ff" strokeOpacity="0.18" strokeWidth="3" fill="none" />
      <path d={d} stroke="#a8dcff" strokeWidth="1.6" fill="none" />
      {showBand && (
        <circle cx={tileFreqX(eq.freq)} cy={tileDbY(eq.gain)} r="3.5" fill="#6ec1ff" />
      )}
    </svg>
  );
}

function CompTilePreview({ comp }: { comp: CompParams }) {
  const xLo = -54, xHi = 0;
  const path: string[] = [];
  const xs = 80;
  for (let i = 0; i <= xs; i++) {
    const inDb = xLo + (i / xs) * (xHi - xLo);
    const outDb = inDb < comp.threshold
      ? inDb
      : comp.threshold + (inDb - comp.threshold) / comp.ratio;
    const x = TILE_PAD + (i / xs) * (TILE_W - TILE_PAD * 2);
    const y = TILE_H - 8 - ((outDb - xLo) / (xHi - xLo)) * (TILE_H - 16);
    path.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return (
    <svg viewBox={`0 0 ${TILE_W} ${TILE_H}`} className="w-full h-[78px] mt-2">
      <line x1={TILE_PAD} y1={TILE_H - 8} x2={TILE_W - TILE_PAD} y2="8" stroke="#1f2630" strokeDasharray="2 4" />
      <path d={path.join(' ')} stroke="#6ec1ff" strokeOpacity="0.18" strokeWidth="3" fill="none" />
      <path d={path.join(' ')} stroke="#a8dcff" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

function formatEQChip(eq: EQParams): string {
  const f = eq.freq < 1000 ? `${Math.round(eq.freq)} Hz` : `${(eq.freq / 1000).toFixed(eq.freq >= 10000 ? 0 : 1)} kHz`;
  if (eq.type === 'cut-l') return `low cut · ${f}`;
  if (eq.type === 'cut-h') return `high cut · ${f}`;
  const sign = eq.gain >= 0 ? '+' : '−';
  const mag = Math.abs(eq.gain).toFixed(1);
  return `${sign}${mag} dB · ${f} · Q ${eq.q.toFixed(1)}`;
}

function formatCompChip(c: CompParams): string {
  return `${c.ratio.toFixed(1)}:1 · ${Math.round(c.threshold)} dB · ${Math.round(c.attack * 1000)} / ${Math.round(c.release * 1000)} ms`;
}
