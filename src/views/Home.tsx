import type { EffectId } from '../types';
import { useSession } from '../state/SessionContext';

const ACTIVE_EFFECTS: { id: EffectId; ordinal: string; name: string; tail: string }[] = [
  { id: 'eq',          ordinal: 'i.',  name: 'EQ',          tail: 'match the curve' },
  { id: 'compression', ordinal: 'ii.', name: 'COMPRESSION', tail: 'match the move' },
];

const COMING_SOON: { ordinal: string; name: string }[] = [
  { ordinal: 'iii.', name: 'REVERB' },
  { ordinal: 'iv.',  name: 'SATURATION' },
];

type Props = {
  onPick: (effect: EffectId) => void;
};

export function Home({ onPick }: Props) {
  const { stats } = useSession();

  return (
    <main
      className="min-h-screen p-8 max-w-[1100px] mx-auto"
      style={{ color: 'var(--color-paper)' }}
    >
      <header className="mb-12 mt-4">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 46, lineHeight: 1.1, color: 'var(--color-paper)', margin: 0 }}>semi-pro-q</h1>
        <p style={{ marginTop: 14, color: 'var(--color-paper-muted)', fontSize: 14, letterSpacing: '0.04em' }}>
          train your engineer's ear. <span style={{ color: 'var(--color-paper-faint)' }}>·</span> pick a drill.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-[680px]">
        {ACTIVE_EFFECTS.map(({ id, ordinal, name, tail }) => {
          const s = stats[id];
          const accuracy = s.taken === 0 ? null : Math.round((s.correct / s.taken) * 100);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onPick(id)}
              className="text-left rounded-lg p-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]"
              style={{
                background: 'linear-gradient(180deg, var(--color-ink-850), var(--color-ink-900))',
                border: '1px solid var(--color-ink-700)',
                transitionDuration: '160ms',
                transitionTimingFunction: 'var(--ease-settle)',
              }}
              onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--color-brass-400)')}
              onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--color-ink-700)')}
            >
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--color-brass-400)' }}>{ordinal}</div>
              <div style={{ fontSize: 22, color: 'var(--color-paper)', marginTop: 6, letterSpacing: '0.04em' }}>{name}</div>
              <div style={{ fontSize: 11, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper-muted)', marginTop: 4 }}>{tail}</div>
              {accuracy !== null && (
                <div style={{ fontSize: 10, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper-faint)', marginTop: 18, fontFeatureSettings: '"tnum"' }}>
                  best <span style={{ color: 'var(--color-paper-muted)' }}>{accuracy}%</span>
                </div>
              )}
            </button>
          );
        })}
        {COMING_SOON.map(({ ordinal, name }) => (
          <div
            key={name}
            aria-disabled
            className="rounded-lg p-5 cursor-not-allowed"
            style={{
              background: 'var(--color-ink-900)',
              border: '1px solid var(--color-ink-800)',
              opacity: 0.45,
            }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, color: 'var(--color-paper-faint)' }}>{ordinal}</div>
            <div style={{ fontSize: 22, color: 'var(--color-paper-muted)', marginTop: 6, letterSpacing: '0.04em' }}>{name}</div>
            <div style={{ fontSize: 11, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'var(--color-paper-faint)', marginTop: 4 }}>coming soon</div>
          </div>
        ))}
      </div>
    </main>
  );
}
