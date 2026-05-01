import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClipMeta, CompParams, EffectId, EffectParams, EQParams, Take } from '../types';
import { generateTake } from '../takes/takeEngine';
import { AudioEngine } from '../audio/audioEngine';
import { EQPanel } from '../components/EQPanel';
import { EQAnswerTile, type TileState } from '../components/EQAnswerTile';
import { CompPanel } from '../components/CompPanel';
import { CompAnswerTile } from '../components/CompAnswerTile';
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
  const [preSpectrum, setPreSpectrum] = useState<Float32Array | null>(null);
  const [postSpectrum, setPostSpectrum] = useState<Float32Array | null>(null);
  const [preRmsDb, setPreRmsDb] = useState<number | null>(null);
  const [postRmsDb, setPostRmsDb] = useState<number | null>(null);
  const [staticSpectrum, setStaticSpectrum] = useState<Float32Array | null>(null);
  const [started, setStarted] = useState(false);
  const [sampleRate, setSampleRateState] = useState<number>(44100);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const engineRef = useRef<AudioEngine | null>(null);
  const takeGenRef = useRef(0);
  const unsubLiveRef = useRef<(() => void) | null>(null);
  const staticPollRef = useRef<number | null>(null);

  const ensureEngine = useCallback(() => {
    if (!engineRef.current) engineRef.current = new AudioEngine();
    return engineRef.current;
  }, []);

  const newTake = useCallback(async () => {
    if (clips.length === 0) return;
    const gen = ++takeGenRef.current;

    // Clear the previous take's poll + live-data subscription BEFORE awaits,
    // so they cannot write the previous take's data into the new take's state.
    if (staticPollRef.current !== null) {
      window.clearInterval(staticPollRef.current);
      staticPollRef.current = null;
    }
    unsubLiveRef.current?.();
    unsubLiveRef.current = null;

    const clip = clips[Math.floor(Math.random() * clips.length)];
    const t = generateTake(effect, level, clip, Math.random);
    setTake(t);
    setPicked(null);
    setBypassOn(false);
    setStaticSpectrum(null);

    const eng = ensureEngine();
    await eng.loadClip(`${clipBaseUrl}${clip.filename}`);
    if (gen !== takeGenRef.current) return;
    eng.applyEffect(effect, t.correct);
    await eng.startLoop();
    if (gen !== takeGenRef.current) return;
    eng.setBypass(false);

    unsubLiveRef.current = eng.onLiveData(d => {
      setPreSpectrum(new Float32Array(d.preSpectrum));
      setPostSpectrum(new Float32Array(d.postSpectrum));
      setPreRmsDb(d.preRmsDb);
      setPostRmsDb(d.postRmsDb);
    });

    const sr = eng.sampleRate;
    if (sr !== null) setSampleRateState(sr);

    // Poll the static spectrum until it becomes available (~400 ms after startLoop).
    staticPollRef.current = window.setInterval(() => {
      const s = engineRef.current?.getStaticSpectrum();
      if (s) {
        setStaticSpectrum(new Float32Array(s));
        if (staticPollRef.current !== null) {
          window.clearInterval(staticPollRef.current);
          staticPollRef.current = null;
        }
      }
    }, 100);
  }, [clips, effect, level, clipBaseUrl, ensureEngine]);

  const handleStart = useCallback(async () => {
    setStarted(true);
    await newTake();
  }, [newTake]);

  useEffect(() => {
    return () => {
      unsubLiveRef.current?.();
      unsubLiveRef.current = null;
      if (staticPollRef.current !== null) {
        window.clearInterval(staticPollRef.current);
        staticPollRef.current = null;
      }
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

  const displayedComp: CompParams | null = useMemo(() => {
    if (effect === 'compression' && take) return take.correct as CompParams;
    return null;
  }, [effect, take]);

  return (
    <main
      className="min-h-screen p-6 max-w-[1100px] mx-auto"
      style={{ color: 'var(--color-paper)' }}
    >
      <FirstVisitPrimer />
      <MetaStrip
        effect={effect}
        takeIndex={takeIndex}
        level={level}
        onHomeClick={onHome}
        onSettingsClick={() => setSettingsOpen(true)}
      />

      {started && (
        <div
          className="mb-3.5"
          style={{
            fontSize: 10.5,
            letterSpacing: '0.22em',
            textTransform: 'uppercase',
            color: 'var(--color-paper-faint)',
            fontWeight: 500,
          }}
        >
          {picked === null
            ? 'listening — toggle bypass to hear the move'
            : 'reveal — A/B with the answer in front of you'}
        </div>
      )}

      {!started ? (
        <div className="flex items-center justify-center min-h-[420px]">
          <button
            onClick={handleStart}
            style={{
              background: 'var(--color-brass-400)',
              color: 'var(--color-ink-950)',
              fontWeight: 600,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              fontSize: 14,
              padding: '14px 28px',
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
            }}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]"
          >▶ start drilling</button>
        </div>
      ) : (
        <>
          {effect === 'eq' ? (
            <EQPanel
              eq={displayedEq}
              preSpectrum={preSpectrum}
              postSpectrum={postSpectrum}
              sampleRate={sampleRate}
              className="mb-4"
            />
          ) : displayedComp && (
            <CompPanel
              comp={displayedComp}
              preRmsDb={preRmsDb}
              postRmsDb={postRmsDb}
              className="mb-4"
            />
          )}

          <TransportRow
            bypassOn={bypassOn}
            onToggleBypass={handleToggleBypass}
            onRestart={handleRestart}
            audible={bypassOn ? 'source' : 'processed'}
          />

          <div
            className="mb-3"
            style={{ fontSize: 10.5, letterSpacing: '0.22em', textTransform: 'uppercase', color: 'var(--color-paper-muted)', fontWeight: 500 }}
          >
            which move was applied
            <em style={{ color: 'var(--color-paper-faint)', fontStyle: 'italic', fontWeight: 400, margin: '0 6px' }}>·</em>
            click a tile to commit
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mb-4">
            {take?.candidates.map((c, i) => {
              let tileState: TileState = 'idle';
              if (picked !== null) {
                if (i === take.correctIndex) tileState = 'correct';
                else if (i === picked) tileState = 'wrong-pick';
                else tileState = 'dim';
              }
              const letter = LETTERS[i];
              const name = level === 5 ? undefined : take.candidateNames[i];
              if (effect === 'eq') {
                return (
                  <EQAnswerTile
                    key={i}
                    letter={letter}
                    name={name}
                    eq={c as EQParams}
                    staticSpectrum={staticSpectrum}
                    sampleRate={sampleRate}
                    state={tileState}
                    onClick={() => handlePick(i)}
                  />
                );
              }
              return (
                <CompAnswerTile
                  key={i}
                  letter={letter}
                  name={name}
                  comp={c as CompParams}
                  state={tileState}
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
        {correct
          ? <span style={{ color: 'var(--color-ok-400)' }}>✓ </span>
          : <span style={{ color: 'var(--color-paper-muted)' }}>✗ </span>}
        {correct
          ? <span style={{ color: 'var(--color-paper)' }}>{correctLabel}</span>
          : <span style={{ color: 'var(--color-paper-muted)' }}>
              you picked {pickedLabel}
              <span style={{ margin: '0 8px', color: 'var(--color-paper-faint)' }}>·</span>
              actual: <span style={{ color: 'var(--color-paper)' }}>{correctLabel}</span>
              {close && <span style={{ marginLeft: 8, color: 'var(--color-paper-faint)' }}>· close</span>}
            </span>}
      </span>
      <button
        onClick={onNext}
        style={{
          marginLeft: 'auto',
          background: 'var(--color-brass-400)',
          color: 'var(--color-ink-950)',
          fontWeight: 600,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          fontSize: 12,
          padding: '8px 16px',
          borderRadius: 6,
          border: 'none',
          cursor: 'pointer',
        }}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]"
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
