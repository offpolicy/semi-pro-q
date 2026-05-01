import { useEffect, useState } from 'react';

const KEY = 'spq.primerSeen';

export function FirstVisitPrimer() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (!sessionStorage.getItem(KEY)) setShow(true);
    } catch {}
  }, []);

  function dismiss() {
    setShow(false);
    try { sessionStorage.setItem(KEY, '1'); } catch {}
  }

  if (!show) return null;
  return (
    <div className="bg-[var(--color-ink-850)] border border-[var(--color-ink-800)] rounded-md px-4 py-2 mb-4 text-[12.5px] text-[var(--color-paper-muted)] flex items-center">
      <span><b className="text-[var(--color-paper)] font-semibold">heads up.</b> hear the dry source. toggle bypass to hear it processed. pick the move that was applied.</span>
      <button onClick={dismiss} className="ml-auto text-[var(--color-paper-faint)] text-[12px] hover:text-[var(--color-paper)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brass-400)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-ink-900)]" aria-label="dismiss">got it ✕</button>
    </div>
  );
}
