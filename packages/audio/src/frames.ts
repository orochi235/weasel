/**
 * The frame a sound booked for `seconds` first sounds on at `sampleRate`: the first frame at or after that time, as a
 * Web Audio source starts and stops. A time within floating-point error of a whole frame is that frame, so `n / rate`
 * is frame `n` and not one late.
 */
export function frameAt(seconds: number, sampleRate: number): number {
  const x = seconds * sampleRate;
  const near = Math.round(x);
  return Math.abs(x - near) <= Math.max(1e-6, Math.abs(x) * 1e-12) ? near : Math.ceil(x);
}
