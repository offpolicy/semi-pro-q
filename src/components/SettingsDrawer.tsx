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
    <div className="fixed inset-0 bg-console-950/70 flex items-center justify-center z-50" onClick={onClose}>
      <div onClick={e => e.stopPropagation()}
           className="bg-console-900 border border-console-700 rounded-xl p-7 max-w-md w-[92%]">
        <div className="flex justify-between items-baseline mb-5">
          <h2 className="text-[16px] font-semibold">settings</h2>
          <button onClick={onClose} aria-label="close" className="text-mono-500 text-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950">✕</button>
        </div>

        <div className="text-[10.5px] tracking-[0.18em] uppercase text-mono-500 mb-2">difficulty</div>
        <div className="grid grid-cols-5 gap-1.5">
          {LEVELS.map(lv => {
            const active = lv === level;
            return (
              <button key={lv}
                      onClick={() => setLevel(lv)}
                      className={`rounded p-3 border text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950
                                  ${active ? 'border-signal-400 bg-console-850' : 'border-console-800 hover:border-console-700'}`}>
                <div className="font-bold tabular-nums">{lv}</div>
                <div className="text-[10px] text-mono-500 mt-1 truncate">{LEVEL_NAMES[lv]}</div>
              </button>
            );
          })}
        </div>

        <p className="text-[12px] text-mono-500 mt-5 leading-relaxed">
          changes apply to the next take. closing this drawer with esc or click-outside both work.
        </p>
      </div>
    </div>
  );
}
