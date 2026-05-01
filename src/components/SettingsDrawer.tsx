import { useEffect } from 'react';
import { useSession } from '../state/SessionContext';
import type { Level } from '../types';
import { LEVEL_NAMES } from '../types';

const LEVELS: Level[] = [1, 2, 3, 4, 5];

type Props = { open: boolean; onClose: () => void };

export function SettingsDrawer({ open, onClose }: Props) {
  const { level, setLevel } = useSession();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-[var(--color-ink-950)]/70 flex items-center justify-center z-50" onClick={onClose}>
      <div onClick={e => e.stopPropagation()}
           className="bg-[var(--color-ink-900)] border border-[var(--color-ink-700)] rounded-xl p-7 max-w-md w-[92%]">
        <div className="flex justify-between items-baseline mb-5">
          <h2 className="text-[16px] font-semibold">settings</h2>
          <button onClick={onClose} aria-label="close" className="text-[var(--color-paper-faint)] text-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]">✕</button>
        </div>

        <div className="text-[10.5px] tracking-[0.18em] uppercase text-[var(--color-paper-faint)] mb-2">difficulty</div>
        <div className="grid grid-cols-5 gap-1.5">
          {LEVELS.map(lv => {
            const active = lv === level;
            return (
              <button key={lv}
                      onClick={() => setLevel(lv)}
                      className={`rounded p-3 border text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]
                                  ${active ? 'border-[var(--color-brass-400)] bg-[var(--color-ink-850)]' : 'border-[var(--color-ink-800)] hover:border-[var(--color-ink-700)]'}`}>
                <div className="font-bold tabular-nums">{lv}</div>
                <div className="text-[10px] text-[var(--color-paper-faint)] mt-1 truncate">{LEVEL_NAMES[lv]}</div>
              </button>
            );
          })}
        </div>

        <p className="text-[12px] text-[var(--color-paper-faint)] mt-5 leading-relaxed">
          changes apply to the next take. closing this drawer with esc or click-outside both work.
        </p>
      </div>
    </div>
  );
}
