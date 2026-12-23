import { minOf } from '@weasel-js/geom';
import type { ScaleFit } from '../FitLabel/fitScale';
import { pickSpelling, spellingsOf, type KeySpellings, type LegendFit } from './legendFit';
import { cssPx } from '@weasel-js/react';
import { graphemeEnds } from '@weasel-js/text';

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

/** A key's letter spacing as last read, the scale its type was at, and whether the two move together. */
export interface TrackingRead {
  readonly px: number;
  readonly applied: number;
  readonly scales: boolean;
}

/** Reads letter spacing against the last read. A computed style gives spacing in ems as pixels, so it shows as
 *  relative only by having moved in step with the scale. */
export function readTracking(px: number, applied: number, last: TrackingRead | null): TrackingRead {
  const scales = last?.applied === applied
    ? last.px === px && last.scales
    : !!last && px !== last.px && Math.abs(px / applied - last.px / last.applied) < 0.01;
  return { px, applied, scales };
}

interface Room {
  font: string;
  /** The letter spacing at full size, in px. */
  tracking: number;
  /** Whether the letter spacing shrinks with the type, rather than staying as it is. */
  trackingScales: boolean;
  size: number;
  lineHeight: number;
  /** An icon legend's side, as a multiple of the type size: `.legendIcon` draws it at `--key-legend-icon-scale`. */
  iconScale: number;
  width: number;
  height: number;
}

/** Everything a fit reads from the page, read in one go so a pass over many
 *  keys lays the page out once. Null for a key with no box, as a hidden one, which a bank leaves out of its shared
 *  scale. A drawn key whose padding uses up its box has a room of 0. */
export function readRoom(kbd: HTMLElement, lastTracking: { current: TrackingRead | null } = { current: null }): Room | null {
  const cs = getComputedStyle(kbd);
  const applied = cssPx(cs.getPropertyValue('--key-legend-scale')) || 1;
  const size = cssPx(cs.fontSize) / applied;
  // Client sizes already leave out the borders, the thicker bottom one included.
  const { clientWidth, clientHeight } = kbd;
  if (!size || (!clientWidth && !clientHeight)) return null;
  const tracking = readTracking(cssPx(cs.letterSpacing), applied, lastTracking.current);
  lastTracking.current = tracking;
  return {
    font: `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`,
    tracking: tracking.scales ? tracking.px / applied : tracking.px,
    trackingScales: tracking.scales,
    size,
    lineHeight: cssPx(cs.getPropertyValue('--key-wrap-line-height')) || 1,
    iconScale: cssPx(cs.getPropertyValue('--key-legend-icon-scale')) || 1,
    width: Math.max(0, clientWidth - cssPx(cs.paddingLeft) - cssPx(cs.paddingRight)),
    height: Math.max(0, clientHeight - cssPx(cs.paddingTop) - cssPx(cs.paddingBottom)),
  };
}

function fitForms(ctx: CanvasRenderingContext2D, room: Room, forms: readonly string[], isIcon: (label: string) => boolean): LegendFit[] {
  ctx.font = room.font;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  return forms.map((label) => fitForm(label, isIcon(label), room, (line) => ctx.measureText(line).width));
}

/** How a spelling fits `room`: one the key draws as an icon (`isIcon`) is sized as that icon, not as its character.
 *  `measure` gives a line's width at full size without letter spacing, which `room.tracking` adds. */
export function fitForm(
  label: string,
  isIcon: boolean,
  room: Pick<Room, 'size' | 'lineHeight' | 'iconScale' | 'width' | 'height'> & { tracking?: number; trackingScales?: boolean },
  measure: (line: string) => number,
): LegendFit {
  if (isIcon) {
    const side = room.size * room.iconScale;
    return { label, lines: 1, width: side, scale: Math.min(room.width / side, room.height / side) };
  }
  const lines = label.split('\n');
  const tracking = room.tracking ?? 0;
  let width = 0;
  const across = minOf(lines, (line) => {
    const drawn = measure(line);
    const spacing = tracking * graphemeEnds(line).length;
    width = Math.max(width, drawn + spacing);
    if (room.trackingScales) return drawn + spacing > 0 ? room.width / (drawn + spacing) : Infinity;
    return drawn ? Math.max(0, room.width - spacing) / drawn : Infinity;
  });
  const tall = lines.length * room.size * (lines.length > 1 ? room.lineHeight : 1);
  return { label, lines: lines.length, width, scale: Math.min(across, room.height / tall) };
}

/** Fits a key's legend to its box: the spelling it prints, and the largest scale that spelling fits at. Null where
 *  text cannot be measured. `isIcon` says which spellings the key draws as icons. */
export function measureLegend(
  kbd: HTMLElement,
  label: string,
  { spellings, wrap, minScale, isIcon, tracking }: {
    spellings: KeySpellings;
    wrap: boolean;
    minScale: number;
    isIcon: (label: string) => boolean;
    /** Holds the key's last letter spacing from one measurement to the next. */
    tracking: { current: TrackingRead | null };
  },
): LegendPick | null {
  const ctx = measureContext();
  const room = ctx && readRoom(kbd, tracking);
  if (!ctx || !room) return null;
  const best = pickSpelling(fitForms(ctx, room, spellingsOf(label, spellings), isIcon), { wrap, minScale });
  return { label: best.label, shared: best.lines === 1, scale: best.scale };
}
