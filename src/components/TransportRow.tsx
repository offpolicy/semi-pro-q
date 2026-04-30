type Props = {
  bypassOn: boolean;
  onToggleBypass: () => void;
  onRestart: () => void;
  audible: 'source' | 'processed';
};

export function TransportRow({ bypassOn, onToggleBypass, onRestart, audible }: Props) {
  return (
    <div className="flex items-center gap-3 pb-4 mb-4 border-b border-console-850">
      <button
        onClick={onToggleBypass}
        className="inline-flex items-center gap-2.5 bg-gradient-to-b from-[#1a2230] to-[#11161e] border border-signal-400 text-signal-400 text-[11px] tracking-[0.22em] px-4 py-2.5 rounded font-bold uppercase shadow-[0_0_22px_rgba(110,193,255,0.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950"
        aria-pressed={bypassOn}
      >
        <span className="w-2 h-2 rounded-full bg-signal-400 shadow-[0_0_8px_#6ec1ff]" />
        bypass<span className="text-mono-100 font-medium tracking-[0.12em] ml-2">{bypassOn ? 'on' : 'off'}</span>
      </button>

      <button
        onClick={onRestart}
        className="text-mono-300 text-[12px] py-2 px-3.5 rounded border border-console-700 hover:border-console-700 hover:bg-console-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-console-950"
      >↻ restart loop</button>

      <div className="ml-auto text-[10.5px] tracking-[0.18em] uppercase text-mono-500">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-signal-400 shadow-[0_0_8px_#6ec1ff] mr-2 animate-pulse"></span>
        listening · <b className="text-signal-400 font-semibold tracking-[0.16em]">{audible}</b>
      </div>
    </div>
  );
}
