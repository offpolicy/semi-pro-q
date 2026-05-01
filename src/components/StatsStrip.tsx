import type { SessionStats } from '../types';

type Props = {
  stats: SessionStats;
  onReset: () => void;
};

export function StatsStrip({ stats, onReset }: Props) {
  const accuracy = stats.taken === 0 ? 0 : Math.round((stats.correct / stats.taken) * 100);
  return (
    <div
      className="border-t pt-2.5 flex justify-between items-center"
      style={{
        borderColor: 'var(--color-ink-700)',
        fontSize: 10,
        letterSpacing: '0.20em',
        textTransform: 'uppercase',
        color: 'var(--color-paper-faint)',
      }}
    >
      <div>
        session{' '}
        <span style={{ color: 'var(--color-paper-muted)', fontFeatureSettings: '"tnum"' }}>
          {String(stats.correct).padStart(2, '0')}/{String(stats.taken).padStart(2, '0')}
        </span>
        <span style={{ margin: '0 8px' }}>·</span>
        accuracy{' '}
        <span style={{ color: 'var(--color-paper-muted)', fontFeatureSettings: '"tnum"' }}>{accuracy}%</span>
        <span style={{ margin: '0 8px' }}>·</span>
        streak{' '}
        <span style={{ color: 'var(--color-paper-muted)', fontFeatureSettings: '"tnum"' }}>
          {String(stats.streak).padStart(2, '0')}
        </span>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="hover:text-[var(--color-paper)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] rounded-sm"
        style={{ color: 'var(--color-paper-faint)' }}
      >reset</button>
    </div>
  );
}
