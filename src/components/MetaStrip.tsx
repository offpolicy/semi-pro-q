import type { EffectId, Level } from '../types';
import { LEVEL_NAMES } from '../types';

const EFFECT_LABELS: Record<EffectId, string> = {
  eq: 'EQ',
  compression: 'COMPRESSION',
};
const EFFECT_TAILS: Record<EffectId, string> = {
  eq: 'match the curve',
  compression: 'match the move',
};

type Props = {
  effect: EffectId;
  takeIndex: number;
  level: Level;
  onHomeClick: () => void;
  onSettingsClick: () => void;
};

export function MetaStrip({ effect, takeIndex, level, onHomeClick, onSettingsClick }: Props) {
  return (
    <div className="flex items-baseline justify-between mb-1">
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: 'var(--color-paper)' }}>
        <button
          type="button"
          onClick={onHomeClick}
          className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)] rounded-sm"
          style={{ color: 'var(--color-brass-400)' }}
        >
          semi-pro-q
        </button>
        <span style={{ color: 'var(--color-paper-faint)', margin: '0 8px', fontStyle: 'italic', fontWeight: 300 }}>·</span>
        <span style={{ color: 'var(--color-paper)' }}>{EFFECT_LABELS[effect]}</span>
        <span style={{ color: 'var(--color-paper-faint)', margin: '0 8px', fontStyle: 'italic', fontWeight: 300 }}>— {EFFECT_TAILS[effect]}</span>
      </div>
      <div className="flex items-center gap-3" style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-paper-muted)' }}>
        <span>
          take <span style={{ color: 'var(--color-brass-400)', fontFeatureSettings: '"tnum"' }}>{String(takeIndex).padStart(2, '0')}</span>
        </span>
        <span style={{ color: 'var(--color-paper-faint)' }}>·</span>
        <span>level {level} · {LEVEL_NAMES[level]}</span>
        <button
          type="button"
          onClick={onSettingsClick}
          aria-label="settings"
          className="ml-1 hover:text-[var(--color-brass-400)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)] rounded-sm"
          style={{ color: 'var(--color-paper-muted)' }}
        >⚙</button>
      </div>
    </div>
  );
}
