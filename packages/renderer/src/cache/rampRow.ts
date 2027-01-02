/**
 * A color ramp as one row of the ramp atlas, and the shader half that reads it back.
 *
 * A row holds the ramp's spans (`rampSpans`), so a jump between two of them stays a jump and a narrow one keeps its
 * width at any zoom. Of `n` spans, in RGBA8 texels:
 *
 *   0 to n - 1      a span: `n` in 10 bits, its first color texel in 10, and its steps, one under its color texels, in 12
 *   n to 2n - 2     where spans 1 to n - 1 start, each a float32's four bytes
 *   2n - 1 on       each span's colors, premultiplied, evenly along it
 *
 * The first span starts at 0 and the last ends at 1, so a ramp of one span is read in three fetches. A plain sRGB blend
 * is two colors; any other span is sampled.
 */
import { colorSampler, rampSpans, type ColorRamp, type RampSpan } from '@weasel-js/paint';

/** Texels across one row. */
export const RAMP_WIDTH = 512;

/** Color texels a sampled span takes: as many as its share of this, and no fewer than `MIN_SAMPLES` while they fit. */
const SAMPLES = 256;
const MIN_SAMPLES = 17;

const texelsBefore = (spans: number): number => 2 * spans - 1;

/** The color texels each of `spans` takes, or `null` where a row cannot hold them all. */
function colorCounts(spans: readonly RampSpan[]): number[] | null {
  const room = RAMP_WIDTH - texelsBefore(spans.length);
  if (2 * spans.length > room) return null;
  const wanted = spans.map(({ from, to, even }) => (even ? 2 : Math.max(MIN_SAMPLES, Math.ceil((to - from) * (SAMPLES - 1)) + 1)));
  const total = wanted.reduce((sum, n) => sum + n, 0);
  if (total <= room) return wanted;
  const extra = (room - 2 * spans.length) / (total - 2 * spans.length);
  return wanted.map((n) => 2 + Math.floor((n - 2) * extra));
}

/** The spans of `ramp` whose starts a float32 tells apart. */
function distinctSpans(ramp: ColorRamp, corners: boolean): RampSpan[] {
  return rampSpans(ramp, corners).filter(({ from, to }) => from === 1 || Math.fround(from) < Math.fround(to));
}

/** `ramp` as the texels of its row, no more than `RAMP_WIDTH` of them. A ramp with more jumps than a row holds keeps the
 *  ones at its stops, and with too many stops is sampled evenly. Throws naming a color it cannot read. */
export function encodeRampRow(ramp: ColorRamp): Uint8ClampedArray {
  let spans = distinctSpans(ramp, true), counts = colorCounts(spans);
  if (!counts) counts = colorCounts(spans = distinctSpans(ramp, false));
  if (!counts) {
    spans = [{ from: 0, to: 1, even: false, at: colorSampler(ramp) }];
    counts = [RAMP_WIDTH - 1];
  }
  const n = spans.length;
  let first = texelsBefore(n);
  const texels = new Uint8ClampedArray((first + counts.reduce((sum, c) => sum + c, 0)) * 4);
  const view = new DataView(texels.buffer);
  for (const [i, span] of spans.entries()) {
    const steps = counts[i]! - 1;
    view.setUint32(i * 4, (n | (first << 10) | (steps << 20)) >>> 0, true);
    if (i > 0) view.setFloat32((n + i - 1) * 4, span.from, true);
    for (let k = 0; k <= steps; k++) {
      const [r, g, b, a] = span.at(k / steps);
      texels.set([r * a * 255, g * a * 255, b * a * 255, a * 255], (first + k) * 4);
    }
    first += steps + 1;
  }
  return texels;
}

/**
 * GLSL for the color of a ramp, premultiplied, at `t` along it: `rampColor(atlas, row, t)`, over the atlas and row a
 * paint kind's `ramp` hands back. `t` is held to 0..1. It takes no derivative, so it may run inside a branch.
 */
export const RAMP_COLOR_GLSL = /* glsl */ `
// A texel's four bytes as one number; packUnorm4x8 is not in GLSL ES 3.00.
highp uint rampBits(vec4 texel) {
  highp uvec4 bytes = uvec4(texel * 255.0 + 0.5);
  return bytes.x | (bytes.y << 8) | (bytes.z << 16) | (bytes.w << 24);
}
vec4 rampColor(sampler2D atlas, float row, float t) {
  int y = int(row + 0.5);
  t = clamp(t, 0.0, 1.0);
  highp uint head = rampBits(texelFetch(atlas, ivec2(0, y), 0));
  int n = int(head & 1023u);
  int lo = 0;
  int hi = n;
  float from = 0.0;
  float to = 1.0;
  while (hi - lo > 1) {
    int mid = (lo + hi) / 2;
    float at = uintBitsToFloat(rampBits(texelFetch(atlas, ivec2(n - 1 + mid, y), 0)));
    if (at <= t) { lo = mid; from = at; } else { hi = mid; to = at; }
  }
  highp uint span = lo == 0 ? head : rampBits(texelFetch(atlas, ivec2(lo, y), 0));
  int first = int((span >> 10) & 1023u);
  int steps = int(span >> 20);
  float along = (t - from) / max(to - from, 1e-30) * float(steps);
  int i = clamp(int(along), 0, steps - 1);
  return mix(texelFetch(atlas, ivec2(first + i, y), 0), texelFetch(atlas, ivec2(first + i + 1, y), 0), along - float(i));
}
`;

/** {@link RAMP_COLOR_GLSL} in WGSL. */
export const RAMP_COLOR_WGSL = /* wgsl */ `
fn rampColor(atlas: texture_2d<f32>, row: f32, place: f32) -> vec4f {
  let y = i32(row + 0.5);
  let t = saturate(place);
  let head = pack4x8unorm(textureLoad(atlas, vec2i(0, y), 0));
  let n = i32(head & 1023u);
  var lo = 0;
  var hi = n;
  var start = 0.0;
  var end = 1.0;
  while (hi - lo > 1) {
    let mid = (lo + hi) / 2;
    let at = bitcast<f32>(pack4x8unorm(textureLoad(atlas, vec2i(n - 1 + mid, y), 0)));
    if (at <= t) { lo = mid; start = at; } else { hi = mid; end = at; }
  }
  var span = head;
  if (lo != 0) { span = pack4x8unorm(textureLoad(atlas, vec2i(lo, y), 0)); }
  let first = i32((span >> 10u) & 1023u);
  let steps = i32(span >> 20u);
  let along = (t - start) / max(end - start, 1e-30) * f32(steps);
  let i = clamp(i32(along), 0, steps - 1);
  return mix(textureLoad(atlas, vec2i(first + i, y), 0), textureLoad(atlas, vec2i(first + i + 1, y), 0), along - f32(i));
}
`;
