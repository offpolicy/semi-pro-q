import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { EffectId, Level, SessionStats } from '../types';
import { EMPTY_STATS } from '../types';

type EffectStats = Record<EffectId, SessionStats>;

type SessionState = {
  level: Level;
  setLevel: (lv: Level) => void;
  stats: EffectStats;
  recordTake: (effect: EffectId, correct: boolean) => void;
  resetStats: (effect?: EffectId) => void;
};

const Ctx = createContext<SessionState | null>(null);

const EMPTY_EFFECT_STATS: EffectStats = { eq: EMPTY_STATS, compression: EMPTY_STATS };

const LEVEL_KEY = 'spq.level';

function loadInitialLevel(): Level {
  try {
    const v = sessionStorage.getItem(LEVEL_KEY);
    if (v && /^[1-5]$/.test(v)) return Number(v) as Level;
  } catch {}
  return 2;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [level, setLevelState] = useState<Level>(() => loadInitialLevel());
  const [stats, setStats] = useState<EffectStats>(EMPTY_EFFECT_STATS);

  const setLevel = useCallback((lv: Level) => {
    setLevelState(lv);
    try { sessionStorage.setItem(LEVEL_KEY, String(lv)); } catch {}
  }, []);

  const recordTake = useCallback((effect: EffectId, correct: boolean) => {
    setStats(prev => {
      const cur = prev[effect];
      const nextStreak = correct ? cur.streak + 1 : 0;
      return {
        ...prev,
        [effect]: {
          taken: cur.taken + 1,
          correct: cur.correct + (correct ? 1 : 0),
          streak: nextStreak,
          bestStreak: Math.max(cur.bestStreak, nextStreak),
        },
      };
    });
  }, []);

  const resetStats = useCallback((effect?: EffectId) => {
    setStats(prev => {
      if (!effect) return EMPTY_EFFECT_STATS;
      return { ...prev, [effect]: EMPTY_STATS };
    });
  }, []);

  const value = useMemo(() => ({ level, setLevel, stats, recordTake, resetStats }),
    [level, setLevel, stats, recordTake, resetStats]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside <SessionProvider>');
  return v;
}
