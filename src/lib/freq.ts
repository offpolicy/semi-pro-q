const F_MIN = 20;
const F_MAX = 20000;

const LOG_MIN = Math.log10(F_MIN);
const LOG_MAX = Math.log10(F_MAX);

export function freqToNorm(hz: number): number {
  const clamped = Math.max(F_MIN, Math.min(F_MAX, hz));
  return (Math.log10(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN);
}

export function normToFreq(n: number): number {
  const clamped = Math.max(0, Math.min(1, n));
  return 10 ** (LOG_MIN + clamped * (LOG_MAX - LOG_MIN));
}

// 1/3-octave-friendly snap grid: ..., 25, 31, 40, 50, 63, 80, 100, 125, ...
const SNAP_GRID = (() => {
  const grid: number[] = [];
  const seeds = [10, 12.5, 16, 20, 25, 31.5, 40, 50, 63, 80];
  for (let oct = 0; oct < 4; oct++) {
    for (const s of seeds) {
      grid.push(s * 10 ** oct);
    }
  }
  grid.push(20000);
  return grid;
})();

export function snapFreq(hz: number): number {
  let best = SNAP_GRID[0];
  let bestDist = Math.abs(Math.log(hz) - Math.log(best));
  for (const g of SNAP_GRID) {
    const d = Math.abs(Math.log(hz) - Math.log(g));
    if (d < bestDist) { best = g; bestDist = d; }
  }
  return Math.round(best);
}
