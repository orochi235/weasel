/**
 * Modeling figures: a UML component, and the double-bordered rect an ERD's
 * weak entity wears.
 */
import { PathBuilder, rectPath } from '@weasel-js/core/math';
import type { Bounds, OutlineDef } from './types';

/** The component glyph's body, its tabs, and its margin from the box's corner. */
const ICON = { width: 14, height: 12, tab: { width: 6, height: 3 }, margin: 6 };
/** The room the glyph keeps clear on its side, and the content on the other where the box has room for both. */
const ICON_SIDE = ICON.margin * 2 + ICON.width + ICON.tab.width / 2;
/** The height the glyph and its margins take; a box shorter than this or narrower than `ICON_SIDE` shrinks the glyph. */
const ICON_TALL = ICON.margin * 2 + ICON.height;
/** How far the glyph shrinks in a `w` by `h` box; the room the content clears for it shrinks the same. */
const iconScaleFor = (w: number, h: number): number => Math.max(0, Math.min(1, w / ICON_SIDE, h / ICON_TALL));

const component: OutlineDef = {
  path: ({ x, y, width: w, height: h }) => rectPath(x, y, w, h),
  // The UML component glyph in the top-right corner: a body with two tabs across its left edge,
  // the edge broken where each tab crosses it.
  detail: ({ x, y, width: w, height: h }) => {
    const s = iconScaleFor(w, h);
    const margin = ICON.margin * s, iw = ICON.width * s, ih = ICON.height * s, tw = ICON.tab.width * s, th = ICON.tab.height * s;
    const left = x + w - margin - iw;
    const top = y + margin;
    const tabs = [top + 2 * s, top + ih - 2 * s - th];
    const b = new PathBuilder()
      .moveTo(left, tabs[0]!).lineTo(left, top).lineTo(left + iw, top)
      .lineTo(left + iw, top + ih).lineTo(left, top + ih).lineTo(left, tabs[1]! + th)
      .moveTo(left, tabs[0]! + th).lineTo(left, tabs[1]!);
    for (const t of tabs) b.moveTo(left - tw / 2, t).lineTo(left + tw / 2, t).lineTo(left + tw / 2, t + th).lineTo(left - tw / 2, t + th).close();
    return b.build();
  },
  // Centered between equal sides while the box is wide enough; narrower, whichever has more room of what is
  // beside the glyph, the left side giving way first, and the full width under it.
  content: ({ x, y, width: w, height: h }) => {
    const s = iconScaleFor(w, h);
    const side = ICON_SIDE * s;
    const left = Math.min(side, Math.max(0, w - side * 2));
    const beside = { x: x + left, y, width: w - side - left, height: h };
    if (w >= ICON_SIDE * 2) return beside;
    const top = ICON_TALL * s;
    return w * (h - top) > beside.width * h ? { x, y: y + top, width: w, height: h - top } : beside;
  },
  boxForContent: (c) => ({ width: c.width + ICON_SIDE * 2, height: c.height }),
};

/** The gap between a double rect's two borders. */
const GAP = 4;
const gapOf = (w: number, h: number): number => Math.min(GAP, w / 4, h / 4);
const inset = ({ x, y, width: w, height: h }: Bounds, g: number): Bounds => ({ x: x + g, y: y + g, width: w - g * 2, height: h - g * 2 });

const doubleRect: OutlineDef = {
  path: ({ x, y, width: w, height: h }) => rectPath(x, y, w, h),
  detail: (b) => {
    const i = inset(b, gapOf(b.width, b.height));
    return rectPath(i.x, i.y, i.width, i.height);
  },
  content: (b) => inset(b, gapOf(b.width, b.height)),
  boxForContent: (c) => ({ width: c.width + GAP * 2, height: c.height + GAP * 2 }),
};

export const MODELING_OUTLINES = { component, doubleRect };
