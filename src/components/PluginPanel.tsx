import type { ReactNode } from 'react';

type PanelProps = {
  className?: string;
  children: ReactNode;
};

/** Reusable plugin-panel wrapper. Applies the .plugin-panel CSS layer (recessed dark surface). */
export function PluginPanel({ className, children }: PanelProps) {
  return <div className={`plugin-panel ${className ?? ''}`}>{children}</div>;
}

type RailProps = {
  left: ReactNode;
  liveLabel?: string;          // e.g. "live" — shown with bullet
  liveColor?: 'cyan' | 'brass'; // default cyan
};

export function PanelRail({ left, liveLabel = 'live', liveColor = 'cyan' }: RailProps) {
  return (
    <div className="plugin-rail">
      <div>{left}</div>
      <div className={`live ${liveColor === 'brass' ? 'brass' : ''}`}>{liveLabel}</div>
    </div>
  );
}

export type Chip = {
  label: string;
  value: string;
  dim?: boolean;
};

type ChipStripProps = {
  chips: Chip[];
  /** Tile-style chips have smaller type. */
  variant?: 'panel' | 'tile';
};

export function ChipStrip({ chips, variant = 'panel' }: ChipStripProps) {
  const cls = variant === 'tile' ? 'tile-chips' : 'chip-strip';
  return (
    <div className={cls}>
      {chips.map((c, i) => (
        <div key={i} className={`chip ${c.dim ? 'dim' : ''}`}>
          {c.label}
          <span className="v">{c.value}</span>
        </div>
      ))}
    </div>
  );
}
