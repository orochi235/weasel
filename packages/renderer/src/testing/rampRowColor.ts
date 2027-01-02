/** What `RAMP_COLOR_GLSL` reads at `t` out of a row's texels, 0..255 premultiplied. */
export function rampRowColor(texels: Uint8ClampedArray, t: number): [number, number, number, number] {
  const view = new DataView(texels.buffer, texels.byteOffset);
  const uint = (x: number) => view.getUint32(x * 4, true);
  const held = Math.fround(Math.min(1, Math.max(0, t)));
  const n = uint(0) & 1023;
  let lo = 0;
  while (lo + 1 < n && view.getFloat32((n + lo) * 4, true) <= held) lo++;
  const from = lo === 0 ? 0 : view.getFloat32((n + lo - 1) * 4, true);
  const to = lo + 1 < n ? view.getFloat32((n + lo) * 4, true) : 1;
  const first = (uint(lo) >>> 10) & 1023, steps = uint(lo) >>> 20;
  const along = ((held - from) / Math.max(to - from, 1e-30)) * steps;
  const i = Math.min(Math.floor(along), steps - 1);
  const channel = (c: number) => {
    const a = texels[(first + i) * 4 + c]!, b = texels[(first + i + 1) * 4 + c]!;
    return a + (b - a) * (along - i);
  };
  return [channel(0), channel(1), channel(2), channel(3)];
}
