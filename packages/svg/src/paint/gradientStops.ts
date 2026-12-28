/** A gradient element's own `<stop>`s, read as SVG resolves them, and written so they read back. */
import type { GradStop } from '@weasel-js/core';
import { resolveCurrentColor } from '../cascade/cascade';
import { ownOf, ownRaw } from '../cascade/own';
import { styleAt } from '../cascade/styleAt';
import { readProperty } from '../properties/properties';
import { readRatio } from '../properties/propertyLengths';
import { trimNumber } from '../geometry/transform';
import { escapeAttr } from '@weasel-js/registry';
import { byteHex, isEase, tryParseColor } from '@weasel-js/paint';
import type { WrittenStop } from './straightStops';
import { tagOf, WEASEL_NS_PREFIX, weaselAttr } from '../read/svgTag';

export function readStops(el: Element, onWarn?: (m: string) => void): WrittenStop[] {
  const stops: WrittenStop[] = [];
  let floor = 0;
  for (let i = 0; i < el.children.length; i++) {
    const c = el.children[i];
    if (tagOf(c) !== 'stop') continue;
    // SVG clamps an offset to 0..1 and raises one below an earlier stop's to
    // it; the kit sorts its stops, which would put that one first instead.
    const offset = Math.max(floor, readRatio(c.getAttribute('offset')?.trim() ?? '') ?? 0);
    floor = offset;
    const own = ownRaw(c, 'stop', 'stop-color') ?? '#000000';
    const colorAttr = /currentcolor/i.test(own) ? resolveCurrentColor(own, styleAt(c)) ?? own : own;
    const parsed = readProperty('stop-color', colorAttr, onWarn);
    const ease = readEase(c, onWarn);
    // SVG paints a stop-color it cannot read as its initial black, at the stop's own opacity.
    if (!parsed) onWarn?.(`gradient stop has unrecognized stop-color: ${colorAttr}`);
    const color = parsed?.color ?? '#000000';
    const alpha = (ownOf(c, 'stop', 'stop-opacity') ?? 1) * (parsed?.alpha ?? 1);
    stops.push({ offset, color: alpha < 1 ? applyAlpha(color, alpha) : color, ...ease, ...readMarks(c, alpha) });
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

/** What the writer marked a stop with ({@link WrittenStop}). A color is kept for a transparent stop alone, so one made
 *  opaque since has a color of its own. */
function readMarks(stop: Element, alpha: number): Pick<WrittenStop, 'added' | 'kitColor'> {
  const kitColor = alpha === 0 ? weaselAttr(stop, 'color') : null;
  return {
    ...(weaselAttr(stop, 'added') === 'true' ? { added: true } : {}),
    ...(kitColor !== null && tryParseColor(kitColor) ? { kitColor } : {}),
  };
}

function applyAlpha(hex: string, alpha: number): string {
  // Pack alpha into an 8-digit hex so it round-trips through weasel's
  // string-color storage. This is non-standard CSS hex but parses cleanly
  // back via our color.ts parser.
  return `${hex}${byteHex(alpha * 255)}`;
}

export const stopsXml = (stops: readonly WrittenStop[]): string => stops.map(stopXml).join('');

/** A stop's attributes in weasel's namespace: its `ease`, which is in its plain form, and what it is to a reader of the kit's own. */
const privateAttrs = ({ ease, added, kitColor }: WrittenStop): string =>
  (ease === undefined ? '' : ` ${WEASEL_NS_PREFIX}:ease="${escapeAttr(JSON.stringify(ease))}"`)
  + (kitColor === undefined ? '' : ` ${WEASEL_NS_PREFIX}:color="${escapeAttr(kitColor)}"`)
  + (added ? ` ${WEASEL_NS_PREFIX}:added="true"` : '');

function stopXml(s: WrittenStop): string {
  // Detect packed-alpha hex (#rrggbbaa) and split out stop-opacity.
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(s.color);
  if (m) {
    const alpha = parseInt(m[2], 16) / 255;
    return `<stop offset="${trimNumber(s.offset)}" stop-color="#${m[1].toLowerCase()}" stop-opacity="${trimNumber(alpha)}"${privateAttrs(s)}/>`;
  }
  return `<stop offset="${trimNumber(s.offset)}" stop-color="${escapeAttr(s.color)}"${privateAttrs(s)}/>`;
}
