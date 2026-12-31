import { lerp } from '@weasel-js/geom';
import { getOwn, hasOwnKey, setOwn } from '@weasel-js/registry';
import { lerpHueDeg } from '@weasel-js/paint';
import { DEFAULT_CONSTRAINTS, generate, type Anchor, type Constraints } from '../color/generate.ts';
import { solidHex, toHex, toLch } from '../color/oklch.ts';

/** A lightness ramp with every `by` and seed already settled. See {@link lightnessRamp}. */
export interface LightnessParams {
  readonly steps: readonly string[];
  readonly lightness: readonly [number, number];
  readonly curve: number;
  readonly hue: number;
  readonly peak: number;
  /** Lifts the first step's chroma off zero, as `darkBias` lifts the last. Default 0. */
  readonly lightBias?: number;
  readonly darkBias: number;
  readonly anchor?: Readonly<Record<string, string>>;
}

// Above anything sRGB holds, so the gamut clamp in toHex decides.
const MAX_CHROMA = 0.4;
/** Below this OKLCH chroma an anchor is a neutral: white, black, or a gray. */
const ACHROMATIC = 1e-4;
const chromatic = (C: number) => C >= ACHROMATIC;

/**
 * Whether a lightness ramp's `anchor` map leaves its `hue` and `peak` unused: true once one anchor is an opaque color
 * with chroma, false for none or only neutrals (white, black, grays), which take `hue` and `peak` from the ramp.
 * Anything not an opaque hex color counts for nothing, as `derive` rejects it.
 */
export function anchorSetsHueAndPeak(anchor: Readonly<Record<string, unknown>>): boolean {
  return Object.values(anchor).some((v) => {
    const hex = typeof v === 'string' ? solidHex(v) : undefined;
    return hex !== undefined && chromatic(toLch(hex).C);
  });
}

/**
 * A ramp generator answering a repeat of a recent call from memory. Both generators are pure, and the editor derives the
 * same theme many times over with only a semantic changed (each candidate rule it judges, at each selection), so the
 * palette search, the costliest step of a derive, would otherwise run again for every one. Each hit is a fresh copy.
 */
function remembered<A extends unknown[], R>(make: (...args: A) => R, copy: (r: R) => R, size = 64): (...args: A) => R {
  const held = new Map<string, R>();
  return (...args) => {
    const key = JSON.stringify(args);
    let r = held.get(key);
    if (r === undefined) {
      r = make(...args);
      if (held.size >= size) held.delete(held.keys().next().value!);
    } else held.delete(key);
    // Most recently used last, so the oldest is the first key.
    held.set(key, r);
    return copy(r);
  };
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);
const envelope = (t: number, lightBias: number, darkBias: number) => Math.sin(Math.PI * t) + lightBias * (1 - t) + darkBias * t;

function envelopeMax(lightBias: number, darkBias: number): number {
  let max = 0;
  for (let i = 0; i <= 1000; i += 1) max = Math.max(max, envelope(i / 1000, lightBias, darkBias));
  return max;
}

/**
 * Step name → hex. Lightness walks from `lightness[0]` to `lightness[1]`, `curve` blending an even walk toward a
 * smoothstep; chroma is `peak` scaled by the envelope `sin(πt) + lightBias·(1−t) + darkBias·t` normalized to a maximum of 1.
 *
 * An anchored step emits its anchor exactly, and the anchor replaces `hue` and `peak`: its OKLCH hue becomes the hue and
 * its chroma becomes the peak, unscaled by the envelope. With several anchors, both blend linearly by step between
 * consecutive anchors, hue along the shorter arc; steps before the first anchor or after the last take that anchor's.
 * A neutral anchor (white, black, a gray) says nothing of the ramp's color: it takes its nearest chromatic anchor's hue
 * and peak, or `hue` and `peak`.
 */
export const lightnessRamp: (p: LightnessParams) => Record<string, string> = remembered(makeLightnessRamp, (r) => ({ ...r }));

function makeLightnessRamp(p: LightnessParams): Record<string, string> {
  const n = p.steps.length;
  const at = (i: number) => (n === 1 ? 0 : i / (n - 1));
  const lightBias = p.lightBias ?? 0;
  const max = envelopeMax(lightBias, p.darkBias);

  const measured = p.steps.flatMap((s, i) => {
    const hex = getOwn(p.anchor ?? {}, s);
    if (hex === undefined) return [];
    const { C, H } = toLch(hex);
    return [{ i, hue: H, peak: C }];
  });
  const colored = measured.filter((a) => chromatic(a.peak));
  const anchors = measured.map((a) => {
    if (chromatic(a.peak)) return a;
    const near = colored.reduce<(typeof a) | undefined>((best, b) => (best && Math.abs(best.i - a.i) <= Math.abs(b.i - a.i) ? best : b), undefined);
    return { ...a, hue: near?.hue ?? p.hue, peak: near?.peak ?? p.peak };
  });
  const hueAndPeak = (i: number): { hue: number; peak: number } => {
    if (anchors.length === 0) return p;
    const next = anchors.findIndex((a) => a.i >= i);
    if (next === 0) return anchors[0];
    if (next === -1) return anchors[anchors.length - 1];
    const a = anchors[next - 1];
    const b = anchors[next];
    const f = (i - a.i) / (b.i - a.i);
    return { hue: lerpHueDeg(a.hue, b.hue, f), peak: lerp(a.peak, b.peak, f) };
  };

  const out: Record<string, string> = {};
  p.steps.forEach((step, i) => {
    const fixed = getOwn(p.anchor ?? {}, step);
    if (fixed !== undefined) {
      setOwn(out, step, fixed.toLowerCase());
      return;
    }
    const t = at(i);
    const L = lerp(p.lightness[0], p.lightness[1], lerp(t, smoothstep(t), p.curve));
    const { hue, peak } = hueAndPeak(i);
    setOwn(out, step, toHex(L, Math.min((peak * envelope(t, lightBias, p.darkBias)) / max, MAX_CHROMA), hue));
  });
  return out;
}

/**
 * Step name → hex from the palette generator: an anchor fills the step its name names, and the other swatches fill the
 * remaining steps in palette order. Anchors past the last step are left out. `feasible` is false when no palette met
 * the gates; the colors are then the palette that came closest to them.
 */
export const categoricalRamp: (
  steps: readonly string[],
  gates: Partial<Constraints>,
  given: readonly Anchor[],
) => { colors: Record<string, string>; feasible: boolean } = remembered(makeCategoricalRamp, (r) => ({ colors: { ...r.colors }, feasible: r.feasible }));

function makeCategoricalRamp(
  steps: readonly string[],
  gates: Partial<Constraints>,
  given: readonly Anchor[],
): { colors: Record<string, string>; feasible: boolean } {
  const anchors = given.slice(0, steps.length);
  const palette = generate({ ...DEFAULT_CONSTRAINTS, ...gates, count: steps.length, anchors });
  // An anchor fills its named step unless an earlier anchor named it first, as `rampColors` reports.
  const claims = anchors.map((a, i) => steps.includes(a.name) && anchors.findIndex((b) => b.name === a.name) === i);
  const colors: Record<string, string> = {};
  const rest: string[] = [];
  for (const swatch of palette.swatches) {
    const hex = swatch.hex.toLowerCase();
    if (swatch.anchor !== undefined && claims[swatch.anchor]) setOwn(colors, anchors[swatch.anchor].name, hex);
    else rest.push(hex);
  }
  steps.filter((step) => !hasOwnKey(colors, step)).forEach((step, i) => {
    setOwn(colors, step, rest[i]);
  });
  return { colors, feasible: palette.feasible };
}
