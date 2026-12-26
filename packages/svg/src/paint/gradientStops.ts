/** A gradient element's own `<stop>`s, read as SVG resolves them, and written so they read back. */
import type { GradStop } from '@weasel-js/core';
import { resolveCurrentColor } from '../cascade/cascade';
import { ownOf, ownRaw } from '../cascade/own';
import { styleAt } from '../cascade/styleAt';
import { readProperty } from '../properties/properties';
import { trimNumber } from '../geometry/transform';
import { escapeAttr } from '@weasel-js/registry';
import {
  byteHex, hexBlend, isEase, isPolar, placedStops, plainSamples, rampBlend, rgbaToHex, sampleColorRamp,
  type ColorRamp, type ColorSpace, type HueInterpolation,
} from '@weasel-js/paint';
import { tagOf, WEASEL_NS_PREFIX, weaselAttr } from '../read/svgTag';

/** Parse a `stop-opacity` / offset value that may carry a `%` suffix. */
export function parseRatio(raw: string): number {
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return NaN;
  return raw.trimEnd().endsWith('%') ? n / 100 : n;
}

export function readStops(el: Element, onWarn?: (m: string) => void): GradStop[] {
  const stops: GradStop[] = [];
  let floor = 0;
  for (let i = 0; i < el.children.length; i++) {
    const c = el.children[i];
    if (tagOf(c) !== 'stop') continue;
    const offsetRaw = parseRatio(c.getAttribute('offset') ?? '0');
    // SVG clamps an offset to 0..1 and raises one below an earlier stop's to
    // it; the kit sorts its stops, which would put that one first instead.
    const offset = Math.max(floor, Math.min(1, Number.isFinite(offsetRaw) ? offsetRaw : 0));
    floor = offset;
    const own = ownRaw(c, 'stop', 'stop-color') ?? '#000000';
    const colorAttr = /currentcolor/i.test(own) ? resolveCurrentColor(own, styleAt(c)) ?? own : own;
    const parsed = readProperty('stop-color', colorAttr, onWarn);
    const ease = readEase(c, onWarn);
    // SVG paints a stop-color it cannot read as its initial black, at the stop's own opacity.
    if (!parsed) onWarn?.(`gradient stop has unrecognized stop-color: ${colorAttr}`);
    const color = parsed?.color ?? '#000000';
    const alpha = (ownOf(c, 'stop', 'stop-opacity') ?? 1) * (parsed?.alpha ?? 1);
    stops.push({ offset, color: alpha < 1 ? applyAlpha(color, alpha) : color, ...ease });
  }
  return stops;
}

/** The `wzl:ease` of a stop, where it holds one that can be drawn. */
function readEase(stop: Element, onWarn?: (m: string) => void): Pick<GradStop, 'ease'> {
  const raw = weaselAttr(stop, 'ease');
  if (raw === null) return {};
  try {
    const ease: unknown = JSON.parse(raw);
    if (isEase(ease)) return { ease };
  } catch { /* not JSON: warned below */ }
  onWarn?.(`gradient stop has an unreadable ${WEASEL_NS_PREFIX}:ease: ${raw}`);
  return {};
}

function applyAlpha(hex: string, alpha: number): string {
  // Pack alpha into an 8-digit hex so it round-trips through weasel's
  // string-color storage. This is non-standard CSS hex but parses cleanly
  // back via our color.ts parser.
  return `${hex}${byteHex(alpha * 255)}`;
}

/** A gradient's ramp as a file states it: its stops in order and inside 0..1, and its blend by name. */
export interface WrittenRamp {
  readonly stops: readonly GradStop[];
  readonly interpolate: ColorSpace;
  readonly hue: HueInterpolation;
}

/**
 * `ramp` as SVG reads it back into the one the kit paints. SVG clamps an offset to 0..1 and raises one below an
 * earlier stop's, so a stop past either end is replaced by the color the ramp has there. Half of a span that is eased,
 * or whose hue goes the longer way around, is no span of its own, so a ramp cut in one is written sampled instead.
 */
export function writtenRamp(ramp: ColorRamp): WrittenRamp {
  const blend = rampBlend(ramp);
  const as = { interpolate: blend.space, hue: blend.hue };
  const stops = placedStops(ramp.stops);
  const outside = ({ offset }: GradStop): boolean => offset < 0 || offset > 1;
  if (!stops.some(outside)) return { ...as, stops };
  const cut = stops.some((to, i) => i > 0 && bends(to, as) && [0, 1].some((end) => stops[i - 1]!.offset < end && to.offset > end));
  if (cut) return { interpolate: as.interpolate, hue: 'shorter', stops: sampledStops(stops, as) };
  const at = (offset: number): GradStop => ({ offset, color: sampleColorRamp({ ...as, stops }, offset) });
  return { ...as, stops: [
    ...(stops[0]!.offset < 0 ? [at(0)] : []),
    ...stops.filter((stop) => !outside(stop)),
    ...(stops.at(-1)!.offset > 1 ? [at(1)] : []),
  ] };
}

/** Whether the way into `to` is one that no two plain stops can state a part of. */
const bends = (to: GradStop, { interpolate, hue }: Omit<WrittenRamp, 'stops'>): boolean =>
  to.ease !== undefined || (hue === 'longer' && isPolar(interpolate));

/** The spans of `stops` inside 0..1, as stops a plain blend in the same space draws alike. */
function sampledStops(stops: readonly GradStop[], blend: Omit<WrittenRamp, 'stops'>): GradStop[] {
  const out: GradStop[] = [];
  const add = (offset: number, color: string): void => {
    const last = out.at(-1);
    if (last?.offset !== offset || last.color !== color) out.push({ offset, color });
  };
  for (let i = 1; i < stops.length; i++) {
    const span = [stops[i - 1]!, stops[i]!];
    const [from, to] = [Math.max(0, span[0]!.offset), Math.min(1, span[1]!.offset)];
    // A hard stop inside 0..1 changes color there, both of which the ramp shows: the far one may start no span.
    if (to === from && span[0]!.offset === span[1]!.offset) {
      for (const stop of span) add(from, sampleColorRamp({ ...blend, stops: [stop] }, from));
    }
    if (to <= from) continue;
    const steps = bends(span[1]!, blend) ? undefined : 1;
    for (const { t, before, after } of plainSamples({ ...blend, stops: span }, hexBlend(blend.interpolate), [from, to], steps)) {
      add(t, rgbaToHex(before));
      add(t, rgbaToHex(after));
    }
  }
  return out;
}

export const stopsXml = (stops: readonly GradStop[]): string => stops.map(stopXml).join('');

/** A placed stop's `ease`, which is in its plain form, as an attribute. */
const easeAttr = (ease: GradStop['ease']): string => (ease === undefined ? '' : ` ${WEASEL_NS_PREFIX}:ease="${escapeAttr(JSON.stringify(ease))}"`);

function stopXml(s: GradStop): string {
  // Detect packed-alpha hex (#rrggbbaa) and split out stop-opacity.
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(s.color);
  if (m) {
    const alpha = parseInt(m[2], 16) / 255;
    return `<stop offset="${trimNumber(s.offset)}" stop-color="#${m[1].toLowerCase()}" stop-opacity="${trimNumber(alpha)}"${easeAttr(s.ease)}/>`;
  }
  return `<stop offset="${trimNumber(s.offset)}" stop-color="${escapeAttr(s.color)}"${easeAttr(s.ease)}/>`;
}
