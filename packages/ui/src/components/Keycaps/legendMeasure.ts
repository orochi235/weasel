import { minOf } from '@weasel-js/geom';
import type { ScaleFit } from '../FitLabel/fitScale';
import { pickSpelling, spellingsOf, type KeySpellings, type LegendFit } from './legendFit';
import { cssPx } from '@weasel-js/react';
import { getOwn } from '@weasel-js/registry';
import { LEGEND_ICONS } from './legendIcons';

/** The spelling a bank member prints, and the largest scale it fits at. A two-line spelling sizes itself rather than
 *  sharing the bank's scale. */
export interface LegendPick extends ScaleFit {
  readonly label: string;
}

export const samePick = (a: LegendPick, b: LegendPick) =>
  a.label === b.label && a.shared === b.shared && Math.abs(a.scale - b.scale) < 0.001;

let measureCtx: CanvasRenderingContext2D | null | undefined;

/** A 2D context for measuring text, or null where none can work: jsdom has no
 *  canvas, and asking it for one logs an error. */
function measureContext(): CanvasRenderingContext2D | null {
  if (measureCtx === undefined) {
    const jsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
    measureCtx = jsdom || typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  return measureCtx;
}

interface Room {
  font: string;
  /** The letter spacing in px, which stays the same as the type shrinks. */
  tracking: number;
  size: number;
  lineHeight: number;
  /** An icon legend's side, as a multiple of the type size: `.legendIcon` draws it at `--key-legend-icon-scale`. */
  iconScale: number;
  width: number;
  height: number;
}

/** Everything a fit reads from the page, read in one go so a pass over many
 *  keys lays the page out once. Null for a key with no room, which a bank leaves out of its shared scale. */
export function readRoom(kbd: HTMLElement): Room | null {
  const cs = getComputedStyle(kbd);
  const applied = cssPx(cs.getPropertyValue('--key-legend-scale')) || 1;
  const size = cssPx(cs.fontSize) / applied;
  // Client sizes already leave out the borders, the thicker bottom one included.
  const width = kbd.clientWidth - cssPx(cs.paddingLeft) - cssPx(cs.paddingRight);
  const height = kbd.clientHeight - cssPx(cs.paddingTop) - cssPx(cs.paddingBottom);
  if (!size || width <= 0 || height <= 0) return null;
  return {
    font: `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`,
    tracking: cssPx(cs.letterSpacing),
    size,
    lineHeight: cssPx(cs.getPropertyValue('--key-wrap-line-height')) || 1,
    iconScale: cssPx(cs.getPropertyValue('--key-legend-icon-scale')) || 1,
    width,
    height,
  };
}

function fitForms(ctx: CanvasRenderingContext2D, room: Room, forms: readonly string[]): LegendFit[] {
  ctx.font = room.font;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  return forms.map((label) => fitForm(label, room, (line) => ctx.measureText(line).width));
}

/** How a spelling fits `room`: a symbol the key draws as an icon is sized as that icon, not as its character.
 *  `measure` gives a line's width at full size without letter spacing, which `room.tracking` adds unscaled. */
export function fitForm(
  label: string,
  room: Pick<Room, 'size' | 'lineHeight' | 'iconScale' | 'width' | 'height'> & { tracking?: number },
  measure: (line: string) => number,
): LegendFit {
  if (getOwn(LEGEND_ICONS, label)) {
    const side = room.size * room.iconScale;
    return { label, lines: 1, scale: Math.min(room.width / side, room.height / side) };
  }
  const lines = label.split('\n');
  const tracking = room.tracking ?? 0;
  const across = minOf(lines, (line) => Math.max(0, room.width - tracking * [...line].length) / measure(line));
  const tall = lines.length * room.size * (lines.length > 1 ? room.lineHeight : 1);
  return { label, lines: lines.length, scale: Math.min(across, room.height / tall) };
}

/** Fits a key's legend to its box: the spelling it prints, and the largest scale that spelling fits at. Null where
 *  text cannot be measured. */
export function measureLegend(
  kbd: HTMLElement,
  label: string,
  { spellings, wrap, minScale }: { spellings: KeySpellings; wrap: boolean; minScale: number },
): LegendPick | null {
  const ctx = measureContext();
  const room = ctx && readRoom(kbd);
  if (!ctx || !room) return null;
  const best = pickSpelling(fitForms(ctx, room, spellingsOf(label, spellings)), { wrap, minScale });
  return { label: best.label, shared: best.lines === 1, scale: best.scale };
}
