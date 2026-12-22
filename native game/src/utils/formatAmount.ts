/**
 * A resource amount short enough for the small top-bar pills:
 * up to 9,999 as it is; then 10.5K / 253K; then 1.25M / 12.5M / 125M; then B.
 */
export function formatAmount(n: number): string {
  const v = Math.max(0, Math.floor(n));
  if (v < 10000) return String(v);
  const unit = (d: number, sfx: string) => {
    const x = v / d;
    // 3 digits at most: 10.5K, 253K, 1.25M
    const dec = x < 10 ? 2 : x < 100 ? 1 : 0;
    const t = Math.floor(x * Math.pow(10, dec)) / Math.pow(10, dec);
    return `${t.toFixed(dec).replace(/\.?0+$/, '')}${sfx}`;
  };
  if (v < 1e6) return unit(1e3, 'K');
  if (v < 1e9) return unit(1e6, 'M');
  return unit(1e9, 'B');
}
