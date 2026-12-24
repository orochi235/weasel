import type { DrawCommand, PathDrawCommand } from '@weasel-js/core/renderer';
import { pathFromD, parseColor, textCommandFromRuns } from '@weasel-js/core';
import { ellipsePath } from '@weasel-js/geom';
import { dashForStrokeStyle, mixOklab, type ColorSource, solidFill } from '@weasel-js/paint';
import { TINT_REF, type Emphasis, type Grade, type Stance } from '@weasel-js/theme';
import type { HudDrawCtx, WidgetBounds } from '../../widget';
import { windowLook } from './windowLook';
import { collapseLabelWhitespace } from '@weasel-js/ui-logic';
import { ellipsize } from '../../menu/textWidth';
import { closeBoxOf, type WindowMetrics } from './zones';
import { roundInset } from './roundZones';

/** A window's fixed layout: its metrics, whether it has a titlebar, and whether it grows a grip strip. */
export interface WindowShape {
  m: WindowMetrics;
  chrome: boolean;
  gripped: boolean;
  /** Drawn as the circle inscribed in its bounds. */
  round: boolean;
  /** Its interior hands input to what it shows. */
  passing: boolean;
}

/** What a window's frame is painted from that its setters change. */
export interface WindowAppearance {
  title: string;
  stance: Stance | undefined;
  grade: Grade | undefined;
  emphasis: Emphasis | undefined;
  tint: number | ColorSource | undefined;
}

/** `color-mix(in oklab, tint p, surface)`, for a canvas that has no cascade to ask. */
function mixTint(tint: string, mix: string, surface: string): string {
  const [r, g, b, a] = mixOklab(parseColor(tint), parseColor(surface), Number.parseFloat(mix) / 100);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${a})`;
}

function casedTitle(title: string, textCase: string): string {
  if (textCase === 'uppercase') return title.toUpperCase();
  if (textCase === 'lowercase') return title.toLowerCase();
  return title;
}

const GRIP_DOT_R = 1.1;
const GRIP_ROW = 2;
/** How tall the grip's dots draw: two rows `GRIP_ROW` above and below the center, each dot `GRIP_DOT_R` round. */
export const GRIP_DOTS_HEIGHT = 2 * (GRIP_ROW + GRIP_DOT_R);

/** `<DragGrip>`'s six dots turned on their side, centered on `(cx, cy)`. */
function gripDots(cx: number, cy: number, color: string): PathDrawCommand {
  const r = GRIP_DOT_R;
  let d = '';
  for (const dx of [-5, 0, 5]) {
    for (const dy of [-GRIP_ROW, GRIP_ROW]) {
      const px = cx + dx - r, py = cy + dy;
      d += `M ${px} ${py} A ${r} ${r} 0 1 0 ${px + 2 * r} ${py} A ${r} ${r} 0 1 0 ${px} ${py} Z `;
    }
  }
  return { kind: 'path', path: pathFromD(d), fill: solidFill(color) };
}

const insetBox = (b: WidgetBounds, d: number): WidgetBounds =>
  ({ x: b.x + d, y: b.y + d, width: b.width - d * 2, height: b.height - d * 2 });

/** The frame of a window at `bounds`: its grab bands, border, grip and titlebar. The interior is
 *  left a hole for the content painter drawn beneath it. */
export function drawWindowFrame(
  ctx: HudDrawCtx, bounds: WidgetBounds, shape: WindowShape, a: WindowAppearance,
): DrawCommand[] {
  const { m, chrome, gripped } = shape;
  const { x, y, width: w, height: h } = bounds;
  const out: DrawCommand[] = [];

  // The grab bands sit outside contentRect, so nothing else paints them —
  // without these the scene shows through the window's own border. The
  // titlebar, when there is one, is the top band.
  const look = windowLook(ctx.tokens, { stance: a.stance, grade: a.grade, emphasis: a.emphasis });
  const named = a.tint === undefined ? undefined : ctx.color(typeof a.tint === 'number' ? { ref: TINT_REF, index: a.tint } : a.tint);
  const band = named === undefined && a.stance === undefined && a.grade === undefined
    ? look.surface
    : mixTint(named ?? look.tint, look['tint-mix'], look.surface);
  const below = y + m.titleH;
  const bandH = h - m.titleH;
  const rects = [
    { x, y, width: w, height: m.titleH },
    { x, y: below, width: m.edge, height: bandH },
    { x: x + w - m.edge, y: below, width: m.edge, height: bandH },
    { x: x + m.edge, y: y + h - m.edge, width: w - m.edge * 2, height: m.edge },
  ];
  if (shape.round) {
    // The rim band, stroked down the middle of the annulus between the bounds and the interior.
    const inset = roundInset(m, shape.passing);
    out.push({
      kind: 'path',
      path: ellipsePath(insetBox(bounds, inset / 2)),
      stroke: { paint: { kind: 'solid', color: band }, width: inset },
    });
  } else {
    for (const r of rects) {
      out.push({ kind: 'path', path: { kind: 'rect', ...r }, fill: solidFill(band) });
    }
  }

  // Border ring: stroked, no fill, so the interior stays a hole
  // for the content painter drawn beneath this widget.

  // CSS draws no border for `none` or `hidden`, whatever the width says.
  const borderStyle = look['border-style'];
  const ringW = borderStyle === 'none' || borderStyle === 'hidden' ? 0 : Number.parseFloat(look['border-width']) || 0;
  if (ringW > 0) {
    const style = borderStyle === 'dashed' || borderStyle === 'dotted' ? borderStyle : 'solid';
    const dash = dashForStrokeStyle(style, ringW);
    const ring: PathDrawCommand = {
      kind: 'path',
      path: shape.round ? ellipsePath(insetBox(bounds, ringW / 2)) : { kind: 'rect', ...insetBox(bounds, ringW / 2) },
      stroke: { paint: { kind: 'solid', color: look['border-color'] }, width: ringW, ...(dash ? { dash } : {}) },
    };
    out.push(ring);
  }
  if (shape.round) return out;

  if (gripped) out.push(gripDots(x + w / 2, y + (m.edge + m.grip) / 2, look['title-color']));
  if (!chrome) return out;

  // One line, reserving the close box, its line breaks collapsed: a long title ends in an ellipsis rather than wrapping out of the bar or
  // running under the ✕. (A text command's `maxWidth` wraps; it does not cut.)
  const titleFont = { fontFamily: ctx.defaultFont, fontSize: 12 };
  const title = ellipsize(casedTitle(collapseLabelWhitespace(a.title), look['title-case']), w - m.edge * 2 - m.closeSize - 4, 12, ctx.defaultFont);
  out.push(textCommandFromRuns(
    x + m.edge + 2, y,
    [{ text: title, fill: solidFill(look['title-color']) }],
    titleFont,
    undefined,
    m.titleH,
    'center',
  ));

  const c = closeBoxOf(bounds, m);
  const inset = 3;
  const x0 = c.x + inset, y0 = c.y + inset;
  const x1 = c.x + c.width - inset, y1 = c.y + c.height - inset;
  out.push({
    kind: 'path',
    path: pathFromD(`M ${x0} ${y0} L ${x1} ${y1} M ${x1} ${y0} L ${x0} ${y1}`),
    stroke: { paint: { kind: 'solid', color: look['title-color'] }, width: 1.5, cap: 'round' },
  });

  return out;
}
