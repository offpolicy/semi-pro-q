import type { EffectId } from '../types';
import { useSession } from '../state/SessionContext';

type CardSpec = {
  effect: EffectId | null;
  ordinal: string;
  title: string;
  subtitle: string;
};

const CARDS: CardSpec[] = [
  { effect: 'eq',          ordinal: 'i.',   title: 'EQ',          subtitle: 'match the curve' },
  { effect: 'compression', ordinal: 'ii.',  title: 'COMPRESSION', subtitle: 'match the settings' },
  { effect: null,          ordinal: 'iii.', title: 'REVERB',      subtitle: 'coming soon' },
  { effect: null,          ordinal: 'iv.',  title: 'SATURATION',  subtitle: 'coming soon' },
];

type Props = {
  onPick: (effect: EffectId) => void;
};

export function Home({ onPick }: Props) {
  const { stats } = useSession();
  return (
    <main className="bg-console-950 min-h-screen text-mono-100 p-8 max-w-[900px] mx-auto">
      <header className="mb-12 mt-4">
        <h1 className="text-[26px] font-bold tracking-tight">semi-pro-q</h1>
        <p className="text-mono-300 mt-1.5 text-[15px]">train your engineer's ear. pick a drill.</p>
      </header>

      <div className="grid grid-cols-2 gap-4">
        {CARDS.map(c => {
          const disabled = c.effect === null;
          const eff = c.effect;
          const s = eff ? stats[eff] : null;
          const accuracy = s && s.taken > 0 ? `best ${Math.round((s.correct / s.taken) * 100)}%` : null;
          return (
            <button
              key={c.title}
              disabled={disabled}
              onClick={() => eff && onPick(eff)}
              className={`text-left bg-console-850 border border-console-800 rounded-xl p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950
                ${disabled ? 'opacity-40 cursor-default' : 'hover:border-signal-400/40 hover:bg-console-800 cursor-pointer'}`}
            >
              <div className="text-mono-500 text-[12px] tracking-[0.18em] uppercase mb-2">{c.ordinal}</div>
              <div className="text-mono-100 text-[18px] font-bold tracking-tight">{c.title}</div>
              <div className="text-mono-300 text-[13px] mt-0.5 italic">{c.subtitle}</div>
              {accuracy && (
                <div className="text-mono-500 text-[11px] tracking-[0.12em] uppercase mt-3 tabular-nums">{accuracy}</div>
              )}
            </button>
          );
        })}
      </div>
    </main>
  );
}
