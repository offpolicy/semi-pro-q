type Props = {
  bypassOn: boolean;
  onToggleBypass: () => void;
  onRestart: () => void;
  audible: 'source' | 'processed';
};

export function TransportRow({ bypassOn, onToggleBypass, onRestart, audible }: Props) {
  const btnBase = 'rounded-md border border-[var(--color-ink-700)] bg-[var(--color-ink-850)] text-[var(--color-paper-muted)] font-medium uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]';
  return (
    <div className="flex items-center gap-2 mb-3.5">
      <button
        type="button"
        onClick={onToggleBypass}
        aria-pressed={bypassOn}
        className={`${btnBase} px-3.5 py-2.5`}
        style={{
          fontSize: 10.5,
          letterSpacing: '0.20em',
          color: bypassOn ? 'var(--color-brass-300)' : 'var(--color-paper-muted)',
          borderColor: bypassOn ? 'var(--color-brass-400)' : 'var(--color-ink-700)',
          backgroundColor: bypassOn ? 'rgba(232,184,106,0.08)' : 'var(--color-ink-850)',
          transition: 'all 160ms var(--ease-settle)',
        }}
      >bypass</button>
      <button
        type="button"
        onClick={onRestart}
        aria-label="restart loop"
        className={`${btnBase} px-3.5 py-2.5`}
        style={{ fontSize: 10.5, letterSpacing: '0.20em', transition: 'all 160ms var(--ease-settle)' }}
      >↻ restart loop</button>
      <span
        className="ml-auto"
        style={{ fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--color-paper-faint)' }}
      >
        listening · <em style={{ color: 'var(--color-signal-cyan-400)', fontStyle: 'normal' }}>{audible}</em>
      </span>
    </div>
  );
}
