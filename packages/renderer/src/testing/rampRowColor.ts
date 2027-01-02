import type { RampRow } from '../cache/rampRow';

/** What `RAMP_COLOR_GLSL` reads at `t` out of a row, 0..255 premultiplied. */
export function rampRowColor({ texels, steps: strip, spans: n }: RampRow, t: number): [number, number, number, number] {
  const held = Math.fround(Math.min(1, Math.max(0, t)));
  const between = (first: number, along: number, steps: number): [number, number, number, number] => {
    const i = Math.min(Math.floor(along), steps - 1);
    const channel = (c: number) => {
      const a = texels[(first + i) * 4 + c]!, b = texels[(first + i + 1) * 4 + c]!;
      return a + (b - a) * (along - i);
    };
    return [channel(0), channel(1), channel(2), channel(3)];
  };
  if (strip > 0) return between(0, held * strip, strip);
  const view = new DataView(texels.buffer, texels.byteOffset);
  const uint = (x: number) => view.getUint32(x * 4, true);
  let lo = 0;
  while (lo + 1 < n && view.getFloat32((n + lo) * 4, true) <= held) lo++;
  const from = lo === 0 ? 0 : view.getFloat32((n + lo - 1) * 4, true);
  const to = lo + 1 < n ? view.getFloat32((n + lo) * 4, true) : 1;
  const steps = uint(lo) >>> 10;
  return between(uint(lo) & 1023, ((held - from) / Math.max(to - from, 1e-30)) * steps, steps);
}
