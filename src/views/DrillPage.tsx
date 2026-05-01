import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClipMeta, CompParams, EffectId, EffectParams, EQParams, Take } from '../types';
import { generateTake } from '../takes/takeEngine';
import { AudioEngine } from '../audio/audioEngine';
import { CurveDisplay } from '../components/CurveDisplay';
import { AnswerTile } from '../components/AnswerTile';
import { MetaStrip, TransportRow, StatsStrip } from '../components/';
import { SettingsDrawer } from '../components/SettingsDrawer';
import { FirstVisitPrimer } from '../components/FirstVisitPrimer';
import { useSession } from '../state/SessionContext';

type Props = {
  effect: EffectId;
  clips: ClipMeta[];
  clipBaseUrl: string;
  onHome: () => void;
};

const LETTERS: ('a' | 'b' | 'c' | 'd')[] = ['a', 'b', 'c', 'd'];

export function DrillPage({ effect, clips, clipBaseUrl, onHome }: Props) {
  const { level, stats, recordTake, resetStats } = useSession();
  const [takeIndex, setTakeIndex] = useState(1);
  const [take, setTake] = useState<Take | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [bypassOn, setBypassOn] = useState(false);
  const [spectrum, setSpectrum] = useState<Float32Array | null>(null);
  const [started, setStarted] = useState(false);
  const [sampleRate, setSampleRateState] = useState<number>(44100);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const engineRef = useRef<AudioEngine | null>(null);
  const takeGenRef = useRef(0);
  const unsubSpectrumRef = useRef<(() => void) | null>(null);

  const ensureEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new AudioEngine();
    return engineRef.current;
  }, []);

  const newTake = useCallback(async () => {
    if (clips.length === 0) return;
    const gen = ++takeGenRef.current;
    const clip = clips[Math.floor(Math.random() * clips.length)];
    const t = generateTake(effect, level, clip, Math.random);
    setTake(t);
    setPicked(null);
    setBypassOn(false);

    const eng = ensureEngine();
    await eng.loadClip(`${clipBaseUrl}${clip.filename}`);
    if (gen !== takeGenRef.current) return;
    eng.applyEffect(effect, t.correct);
    await eng.startLoop();
    if (gen !== takeGenRef.current) return;
    eng.setBypass(false);
    unsubSpectrumRef.current?.();
    unsubSpectrumRef.current = eng.onSpectrum(bins => setSpectrum(new Float32Array(bins)));
    const sr = eng.sampleRate;
    if (sr !== null) setSampleRateState(sr);
  }, [clips, effect, level, clipBaseUrl, ensureEngine]);

  const handleStart = useCallback(async () => {
    setStarted(true);
    await newTake();
  }, [newTake]);

  useEffect(() => {
    return () => {
      unsubSpectrumRef.current?.();
      unsubSpectrumRef.current = null;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleBypass = useCallback(() => {
    setBypassOn(prev => {
      const next = !prev;
      engineRef.current?.setBypass(next);
      return next;
    });
  }, []);

  const handleRestart = useCallback(() => {
    void engineRef.current?.restartLoop();
  }, []);

  const handlePick = useCallback((idx: number) => {
    if (!take || picked !== null) return;
    setPicked(idx);
    try { sessionStorage.setItem('spq.primerSeen', '1'); } catch {}
    const correct = idx === take.correctIndex;
    recordTake(effect, correct);
  }, [take, picked, effect, recordTake]);

  const handleNext = useCallback(() => {
    setTakeIndex(i => i + 1);
    void newTake();
  }, [newTake]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!started) return;
      if (e.key === 'b') { e.preventDefault(); handleToggleBypass(); }
      if (e.key === 'r') { e.preventDefault(); handleRestart(); }
      if (picked === null && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        handlePick(parseInt(e.key, 10) - 1);
      }
      if (picked !== null && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        handleNext();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, picked, handleToggleBypass, handleRestart, handlePick, handleNext]);

  const showCurve = picked !== null && take !== null;
  const displayedEq: EQParams | null = useMemo(() => {
    if (!showCurve) return null;
    if (effect !== 'eq') return null;
    return take!.correct as EQParams;
  }, [showCurve, effect, take]);

  return (
    <main className="bg-console-950 min-h-screen text-mono-100 p-6 max-w-[1100px] mx-auto">
      <FirstVisitPrimer />
      <MetaStrip
        effect={effect}
        takeIndex={takeIndex}
        level={level}
        onHomeClick={onHome}
        onSettingsClick={() => setSettingsOpen(true)}
      />

      {!started ? (
        <div className="flex items-center justify-center min-h-[420px]">
          <button
            onClick={handleStart}
            className="bg-signal-400 text-console-950 font-semibold tracking-[0.18em] uppercase text-sm px-7 py-3.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950"
          >▶ start drilling</button>
        </div>
      ) : (
        <>
          <CurveDisplay
            eq={displayedEq}
            spectrum={spectrum}
            sampleRate={sampleRate}
            className="mb-4"
          />

          <TransportRow
            bypassOn={bypassOn}
            onToggleBypass={handleToggleBypass}
            onRestart={handleRestart}
            audible={bypassOn ? 'source' : 'processed'}
          />

          <div className="text-[10.5px] tracking-[0.22em] uppercase text-mono-300 mb-3 font-semibold">
            which move was applied <em className="not-italic text-mono-500 font-normal mx-2">·</em> click a tile to commit
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            {take?.candidates.map((c, i) => {
              let state: Parameters<typeof AnswerTile>[0]['state'] = 'idle';
              if (picked !== null) {
                if (i === take.correctIndex) state = 'correct';
                else if (i === picked) state = 'wrong-pick';
                else state = 'dim';
              }
              return (
                <AnswerTile
                  key={i}
                  effect={effect}
                  letter={LETTERS[i]}
                  params={c}
                  name={level === 5 ? undefined : take.candidateNames[i]}
                  state={state}
                  onClick={() => handlePick(i)}
                />
              );
            })}
          </div>

          {picked !== null && take && (
            <FeedbackLine effect={effect} take={take} pickedIndex={picked} onNext={handleNext} />
          )}

          <StatsStrip stats={stats[effect]} onReset={() => resetStats(effect)} />
        </>
      )}
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </main>
  );
}

function FeedbackLine({
  effect, take, pickedIndex, onNext,
}: { effect: EffectId; take: Take; pickedIndex: number; onNext: () => void }) {
  const correct = pickedIndex === take.correctIndex;
  const close = !correct && isClose(effect, take.candidates[pickedIndex], take.correct);
  const correctLabel = `${take.correctName} · ${describe(effect, take.correct)}`;
  const pickedLabel = `${take.candidateNames[pickedIndex]} · ${describe(effect, take.candidates[pickedIndex])}`;
  return (
    <div className="my-4 flex items-center gap-4">
      <span className="text-[14px]" aria-live="polite">
        {correct ? <span className="text-ok-400">✓ </span> : <span className="text-mono-300">✗ </span>}
        {correct
          ? <span className="text-mono-100">{correctLabel}</span>
          : <span className="text-mono-300">
              you picked {pickedLabel}
              <span className="mx-2 text-mono-500">·</span>
              actual: <span className="text-mono-100">{correctLabel}</span>
              {close && <span className="ml-2 text-mono-500">· close</span>}
            </span>}
      </span>
      <button
        onClick={onNext}
        className="ml-auto bg-signal-400 text-console-950 font-semibold tracking-[0.16em] uppercase text-xs px-4 py-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950"
      >next take →</button>
    </div>
  );
}

function isClose(effect: EffectId, picked: EffectParams, correct: EffectParams): boolean {
  if (effect === 'eq') {
    const p = picked as EQParams;
    const c = correct as EQParams;
    if (p.type !== c.type) return false;
    if (Math.sign(p.gain) !== Math.sign(c.gain)) return false;
    if (Math.abs(Math.log(p.freq / c.freq)) >= Math.log(1.5)) return false;
    return true;
  }
  const p = picked as CompParams;
  const c = correct as CompParams;
  return Math.abs(p.ratio - c.ratio) / c.ratio < 0.2
    && Math.abs(p.threshold - c.threshold) < 2;
}

function describe(effect: EffectId, p: EffectParams): string {
  if (effect === 'eq') {
    const eq = p as EQParams;
    const f = eq.freq < 1000
      ? `${Math.round(eq.freq)} Hz`
      : `${(eq.freq / 1000).toFixed(eq.freq >= 10000 ? 0 : 1)} kHz`;
    if (eq.type === 'cut-l') return `low cut · ${f}`;
    if (eq.type === 'cut-h') return `high cut · ${f}`;
    const sign = eq.gain >= 0 ? '+' : '−';
    return `${sign}${Math.abs(eq.gain).toFixed(1)} dB · ${f} · Q ${eq.q.toFixed(1)}`;
  }
  const c = p as CompParams;
  return `${c.ratio.toFixed(1)}:1 · ${Math.round(c.threshold)} dB · ${Math.round(c.attack * 1000)}/${Math.round(c.release * 1000)} ms`;
}
