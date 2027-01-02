/**
 * A color ramp as one row of the ramp atlas, and the shader half that reads it back.
 *
 * A ramp with no jump whose stops fall on, or near enough, an even grid is a strip: its color at each of up to
 * `RAMP_WIDTH` even places from texel 0, which a shader reads in one filtered fetch, and its last color on to the
 * row's end, so a place past 1 reads that.
 *
 * Any other row holds the ramp's spans (`rampSpans`), so a jump between two of them stays a jump and a narrow one keeps
 * its width at any zoom. Of `n` spans, in RGBA8 texels:
 *
 *   0 to n - 1      a span: its first color texel in 10 bits, and its steps, one under its color texels, in the rest
 *   n to 2n - 2     where spans 1 to n - 1 start, each a float32's four bytes
 *   2n - 1 on       each span's colors, premultiplied, evenly along it
 *
 * The first span starts at 0 and the last ends at 1. A plain sRGB blend is two colors; any other span is sampled.
 */
import { lerp } from '@weasel-js/geom';
import { colorSampler, rampSpans, type ColorRamp, type RampSpan } from '@weasel-js/paint';

/** Texels across one row. */
export const RAMP_WIDTH = 512;

/**
 * Rows in the atlas, fixed so a row stays where it is until recycled.
 *
 * WebGL2 guarantees `MAX_TEXTURE_SIZE` of at least 2048, so this is available
 * everywhere without a `getParameter` — which the GL recorder would answer with
 * a recording function rather than a number. A cap is also what bounds an
 * animating gradient, which mints a new ramp every frame and would
 * otherwise grow the atlas until it could not grow again.
 */
export const RAMP_ROWS = 1024;

/** Color texels a sampled span takes: as many as its share of this, and no fewer than `MIN_SAMPLES` while they fit. */
const SAMPLES = 256;
const MIN_SAMPLES = 17;

/** The fewest steps of a strip. More than the spans a row holds, 128, so one number says which a row is. */
const MIN_STRIP = SAMPLES - 1;

/** Half of one of a channel's 255 steps. */
const HALF_LEVEL = 0.5;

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

/** One ramp's texels, no more than `RAMP_WIDTH` of them. */
export interface RampRow {
  readonly texels: Uint8ClampedArray;
  /** The steps between the colors of a strip, or 0 for a row of spans. */
  readonly steps: number;
  /** How many spans a row of them holds, or 0 for a strip. */
  readonly spans: number;
}

/** What a shader is handed for `row` at atlas row `y`: that, and its steps or spans, in one number a float32 holds
 *  exactly. */
export const rampPlace = (y: number, { steps, spans }: RampRow): number => y + RAMP_ROWS * (steps || spans);

/**
 * How a place along a ramp maps into the atlas where the row at `place` is a strip, `u = t * scale + offset`, or `null`
 * where it is spans. Outside 0 to 1 it reads the ramp's end colors.
 */
export function stripCoords(place: number): { scale: number; offset: number; v: number } | null {
  const steps = Math.floor(place / RAMP_ROWS);
  return steps < MIN_STRIP ? null : { scale: steps / RAMP_WIDTH, offset: 0.5 / RAMP_WIDTH, v: ((place % RAMP_ROWS) + 0.5) / RAMP_ROWS };
}

/** The color `span` reaches at `f`, premultiplied, in levels. */
function levels(span: RampSpan, f: number): [number, number, number, number] {
  const [r, g, b, a] = span.at(f);
  return [r * a * 255, g * a * 255, b * a * 255, a * 255];
}

function farthest(a: readonly number[], b: readonly number[]): number {
  let most = 0;
  for (let i = 0; i < 4; i++) most = Math.max(most, Math.abs(a[i]! - b[i]!));
  return most;
}

/** How fast `span`'s color moves at its start or end, in levels over the whole ramp. */
function slope(span: RampSpan, end: 0 | 1): number[] {
  const width = span.to - span.from;
  const step = span.even ? 1 : Math.min(1, 1 / (SAMPLES * width));
  const [a, b] = end ? [levels(span, 1 - step), levels(span, 1)] : [levels(span, 0), levels(span, step)];
  return a.map((v, i) => (b[i]! - v) / (step * width));
}

/**
 * The fewest even steps, `MIN_STRIP` or more, that draw `spans` as they are, or 0 where a row has too few. None draw a
 * jump. Where two spans meet between two texels the strip cuts the corner, by the turn in slope there times
 * `f (1 - f) / steps`, `f` being how far between them it is; that may reach half a level, which no 8-bit color shows.
 */
function stripSteps(spans: readonly RampSpan[]): number {
  let fewest = MIN_STRIP;
  const turns: { at: number; by: number }[] = [];
  for (const [i, span] of spans.entries()) {
    fewest = Math.max(fewest, Math.ceil((span.even ? 1 : MIN_SAMPLES - 1) / (span.to - span.from)));
    if (!(fewest < RAMP_WIDTH)) return 0;
    const before = spans[i - 1];
    if (!before) continue;
    if (farthest(levels(before, 1), levels(span, 0)) > HALF_LEVEL) return 0;
    turns.push({ at: span.from, by: farthest(slope(before, 1), slope(span, 0)) });
  }
  const draws = (steps: number): boolean => turns.every(({ at, by }) => {
    const f = (at * steps) % 1;
    return (by * f * (1 - f)) / steps <= HALF_LEVEL;
  });
  for (let steps = fewest; steps < RAMP_WIDTH; steps++) if (draws(steps)) return steps;
  return 0;
}

/** `spans` read at `steps + 1` even places, then their last color. */
function strip(spans: readonly RampSpan[], steps: number): RampRow {
  const texels = new Uint8ClampedArray(RAMP_WIDTH * 4);
  let k = 0;
  for (const [i, span] of spans.entries()) {
    const width = span.to - span.from;
    const ends = span.even ? [levels(span, 0), levels(span, 1)] as const : null;
    for (; k <= steps && (k / steps < span.to || i === spans.length - 1); k++) {
      const f = Math.min(1, Math.max(0, (k / steps - span.from) / width));
      if (ends) {
        for (let c = 0; c < 4; c++) texels[k * 4 + c] = lerp(ends[0][c]!, ends[1][c]!, f);
        continue;
      }
      const color = span.at(f), alpha = color[3] * 255;
      for (let c = 0; c < 3; c++) texels[k * 4 + c] = color[c]! * alpha;
      texels[k * 4 + 3] = alpha;
    }
  }
  new Uint32Array(texels.buffer).fill(new Uint32Array(texels.buffer)[steps]!, steps + 1);
  return { texels, steps, spans: 0 };
}

/** `ramp` as its row. One with more jumps than a row holds keeps those at its stops, and with too many stops is sampled
 *  evenly. Throws naming a color it cannot read. */
export function encodeRampRow(ramp: ColorRamp): RampRow {
  let spans = distinctSpans(ramp, true);
  const even = stripSteps(spans);
  if (even > 0) return strip(spans, even);
  let counts = colorCounts(spans);
  if (!counts) counts = colorCounts(spans = distinctSpans(ramp, false));
  if (!counts) return strip([{ from: 0, to: 1, even: false, at: colorSampler(ramp) }], RAMP_WIDTH - 1);
  const n = spans.length;
  let first = texelsBefore(n);
  const texels = new Uint8ClampedArray((first + counts.reduce((sum, c) => sum + c, 0)) * 4);
  const view = new DataView(texels.buffer);
  for (const [i, span] of spans.entries()) {
    const steps = counts[i]! - 1;
    view.setUint32(i * 4, first | (steps << 10), true);
    if (i > 0) view.setFloat32((n + i - 1) * 4, span.from, true);
    for (let k = 0; k <= steps; k++) texels.set(levels(span, k / steps), (first + k) * 4);
    first += steps + 1;
  }
  return { texels, steps: 0, spans: n };
}

/** GLSL for `rampPlaceOf`, a `row` taken apart for `rampAt`: for a strip its steps and row as texture coordinates, and for
 *  spans their count, negative, and the row's index. A vertex stage may take it ahead and pass it on flat. */
export const RAMP_PLACE_GLSL = /* glsl */ `
vec2 rampPlaceOf(float row) {
  highp int place = int(row + 0.5);
  highp int held = place / ${RAMP_ROWS};
  highp int y = place - held * ${RAMP_ROWS};
  return held >= ${MIN_STRIP} ? vec2(float(held) / ${RAMP_WIDTH}.0, (float(y) + 0.5) / ${RAMP_ROWS}.0) : vec2(-held, y);
}
`;

/** GLSL for `rampAt(atlas, rampPlaceOf(row), t)`, which {@link RAMP_COLOR_GLSL} wraps. */
export const RAMP_AT_GLSL = /* glsl */ `
// A texel's four bytes as one number; packUnorm4x8 is not in GLSL ES 3.00.
highp uint rampBits(vec4 texel) {
  highp uvec4 bytes = uvec4(texel * 255.0 + 0.5);
  return bytes.x | (bytes.y << 8) | (bytes.z << 16) | (bytes.w << 24);
}
vec4 rampAt(sampler2D atlas, vec2 place, float t) {
  t = clamp(t, 0.0, 1.0);
  if (place.x > 0.0) return textureLod(atlas, vec2(t * place.x + ${0.5 / RAMP_WIDTH}, place.y), 0.0);
  int n = int(0.5 - place.x);
  int y = int(place.y + 0.5);
  int lo = 0;
  int hi = n;
  float from = 0.0;
  float to = 1.0;
  while (hi - lo > 1) {
    int mid = (lo + hi) / 2;
    float at = uintBitsToFloat(rampBits(texelFetch(atlas, ivec2(n - 1 + mid, y), 0)));
    if (at <= t) { lo = mid; from = at; } else { hi = mid; to = at; }
  }
  highp uint span = rampBits(texelFetch(atlas, ivec2(lo, y), 0));
  float along = clamp((t - from) / max(to - from, 1e-30), 0.0, 1.0) * float(span >> 10);
  return textureLod(atlas, vec2((float(span & 1023u) + along + 0.5) / ${RAMP_WIDTH}.0, (place.y + 0.5) / ${RAMP_ROWS}.0), 0.0);
}
`;

/**
 * GLSL for the color of a ramp, premultiplied, at `t` along it: `rampColor(atlas, row, t)`, over the atlas and row a
 * paint kind's `ramp` hands back, the row reaching the fragment stage whole: a uniform or a flat varying, never an
 * interpolated one. `t` is held to 0..1. It takes no derivative, so it may run inside a branch.
 */
export const RAMP_COLOR_GLSL = /* glsl */ `${RAMP_PLACE_GLSL}${RAMP_AT_GLSL}
vec4 rampColor(sampler2D atlas, float row, float t) {
  return rampAt(atlas, rampPlaceOf(row), t);
}
`;

/** {@link RAMP_COLOR_GLSL} in WGSL, which takes the atlas's sampler too: `rampColor(atlas, atlas_sampler, row, t)`. */
export const RAMP_COLOR_WGSL = /* wgsl */ `
fn rampPlaceOf(row: f32) -> vec2f {
  let place = i32(row + 0.5);
  let held = place / ${RAMP_ROWS};
  let y = f32(place - held * ${RAMP_ROWS});
  if (held >= ${MIN_STRIP}) { return vec2f(f32(held) / ${RAMP_WIDTH}.0, (y + 0.5) / ${RAMP_ROWS}.0); }
  return vec2f(-f32(held), y);
}
fn rampAt(atlas: texture_2d<f32>, atlasSampler: sampler, place: vec2f, along01: f32) -> vec4f {
  let t = saturate(along01);
  if (place.x > 0.0) { return textureSampleLevel(atlas, atlasSampler, vec2f(t * place.x + ${0.5 / RAMP_WIDTH}, place.y), 0.0); }
  let n = i32(0.5 - place.x);
  let y = i32(place.y + 0.5);
  var lo = 0;
  var hi = n;
  var start = 0.0;
  var end = 1.0;
  while (hi - lo > 1) {
    let mid = (lo + hi) / 2;
    let at = bitcast<f32>(pack4x8unorm(textureLoad(atlas, vec2i(n - 1 + mid, y), 0)));
    if (at <= t) { lo = mid; start = at; } else { hi = mid; end = at; }
  }
  let span = pack4x8unorm(textureLoad(atlas, vec2i(lo, y), 0));
  let along = saturate((t - start) / max(end - start, 1e-30)) * f32(span >> 10u);
  return textureSampleLevel(atlas, atlasSampler,
    vec2f((f32(span & 1023u) + along + 0.5) / ${RAMP_WIDTH}.0, (place.y + 0.5) / ${RAMP_ROWS}.0), 0.0);
}
fn rampColor(atlas: texture_2d<f32>, atlasSampler: sampler, row: f32, t: f32) -> vec4f {
  return rampAt(atlas, atlasSampler, rampPlaceOf(row), t);
}
`;
