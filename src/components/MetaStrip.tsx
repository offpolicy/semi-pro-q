import type { EffectId, Level } from '../types';
import { LEVEL_NAMES } from '../types';

type Props = {
  effect: EffectId;
  takeIndex: number;
  level: Level;
  onHomeClick: () => void;
  onSettingsClick: () => void;
};

const EFFECT_LABEL: Record<EffectId, string> = {
  eq: 'EQ',
  compression: 'COMPRESSION',
};

const MODE_LABEL: Record<EffectId, string> = {
  eq: 'match the curve',
  compression: 'match the settings',
};

export function MetaStrip({ effect, takeIndex, level, onHomeClick, onSettingsClick }: Props) {
  return (
    <div className="flex items-baseline justify-between border-b border-console-850 pb-3.5 mb-4">
      <div className="text-[11px] tracking-[0.18em] uppercase text-mono-500">
        <button onClick={onHomeClick}
                className="text-mono-300 hover:text-mono-100 cursor-pointer underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950">
          semi-pro-q
        </button>
        <span className="mx-2">·</span>
        <span className="text-mono-300 font-semibold">{EFFECT_LABEL[effect]}</span>
        <span className="mx-2">·</span>
        <em className="not-italic text-signal-400 font-medium">{MODE_LABEL[effect]}</em>
      </div>
      <div className="flex gap-5 text-[12px] text-mono-500 items-baseline">
        <span>
          <span className="text-[10px] tracking-[0.18em] uppercase text-mono-500 mr-1.5">take</span>
          <b className="text-mono-100 font-semibold tabular-nums">{String(takeIndex).padStart(2, '0')}</b>
        </span>
        <span>
          <span className="text-[10px] tracking-[0.18em] uppercase text-mono-500 mr-1.5">level</span>
          <b className="text-mono-100 font-semibold tabular-nums">{level}</b>
          <span className="text-signal-400 ml-2 font-medium"> · {LEVEL_NAMES[level]}</span>
        </span>
        <button onClick={onSettingsClick}
                aria-label="settings"
                className="text-mono-500 hover:text-mono-100 cursor-pointer text-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950">⚙</button>
      </div>
    </div>
  );
}
