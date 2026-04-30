import type { SessionStats } from '../types';

type Props = {
  stats: SessionStats;
  onReset: () => void;
};

export function StatsStrip({ stats, onReset }: Props) {
  const accuracy = stats.taken === 0 ? 0 : Math.round((stats.correct / stats.taken) * 100);
  return (
    <div className="flex gap-7 items-baseline border-t border-console-850 pt-3.5 text-[10.5px] tracking-[0.18em] uppercase text-mono-500 font-medium">
      <span>session <b className="text-mono-300 ml-1.5 font-semibold tabular-nums normal-case tracking-normal text-[13px]">{stats.correct} / {stats.taken}</b></span>
      <span>accuracy <b className="text-mono-300 ml-1.5 font-semibold tabular-nums normal-case tracking-normal text-[13px]">{accuracy}%</b></span>
      <span>streak <b className="text-mono-300 ml-1.5 font-semibold tabular-nums normal-case tracking-normal text-[13px]">{String(stats.streak).padStart(2, '0')}</b></span>
      <button onClick={onReset}
              className="ml-auto text-mono-500 cursor-pointer normal-case tracking-normal text-[11px] border-b border-dotted border-console-700 hover:text-mono-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950">reset session</button>
    </div>
  );
}
