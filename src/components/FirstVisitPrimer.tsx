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
    <div className="bg-console-850 border border-console-800 rounded-md px-4 py-2 mb-4 text-[12.5px] text-mono-300 flex items-center">
      <span><b className="text-mono-100 font-semibold">heads up.</b> hear the dry source. toggle bypass to hear it processed. pick the move that was applied.</span>
      <button onClick={dismiss} className="ml-auto text-mono-500 text-[12px] hover:text-mono-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950" aria-label="dismiss">got it ✕</button>
    </div>
  );
}
