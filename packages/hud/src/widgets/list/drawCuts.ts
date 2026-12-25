import type { DrawCommand } from '@weasel-js/core/renderer';
import { textCommandFromRuns } from '@weasel-js/core';
import { ellipsePath, pathFromD, roundRectPath, type Rect } from '@weasel-js/geom';
import { solidFill } from '@weasel-js/paint';
import { resolveCurrentColor, type ResolvedTheme } from '@weasel-js/theme';
import type { CutBarBox, GroupHeadBox, RowListLayout } from '@weasel-js/ui-logic';
import { hudFace, startX } from '../../measureEnv';
import { ellipsize } from '../../menu/textWidth';

/** Which cut bars the pointer and keyboard are on, by slot. */
export interface CutMarks {
  readonly focused: number | null;
  readonly dragging: number | null;
  readonly hover: number | null;
  /** The keyboard has been used, so a focused bar shows its ring. */
  readonly ring: boolean;
}

/** `DragGrip`'s dots, in its 8 × 16 view box. */
const GRIP_DOTS = [[2, 3], [6, 3], [2, 8], [6, 8], [2, 13], [6, 13]] as const;
const RING_WIDTH = 2;

/** The grip's dots in `r`, the layout box `CutBar` gives it. A bar across a column turns the grip a quarter about
 *  its center, as `.grip`'s transform does. */
function gripDots(r: Rect, turned: boolean, fill: string): DrawCommand[] {
  const k = r.height / 16;
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  return GRIP_DOTS.map(([u, v]) => {
    const dx = (u - 4) * k, dy = (v - 8) * k;
    const [x, y] = turned ? [cx - dy, cy + dx] : [cx + dx, cy + dy];
    const d = 1.1 * k;
    return { kind: 'path', path: ellipsePath({ x: x - d, y: y - d, width: d * 2, height: d * 2 }), fill: solidFill(fill) };
  });
}

/** `Spinner`'s ring and arc in `r`, held still: the HUD runs no frame loop for it. */
function spinner(r: Rect, color: string): DrawCommand[] {
  const k = r.width / 16;
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2, rad = 6 * k;
  const stroke = (opacity: number) => ({ paint: { kind: 'solid' as const, color, opacity }, width: 2 * k });
  return [
    { kind: 'path', path: ellipsePath({ x: cx - rad, y: cy - rad, width: rad * 2, height: rad * 2 }), stroke: stroke(0.25) },
    { kind: 'path', path: pathFromD(`M ${cx} ${cy - rad} A ${rad} ${rad} 0 0 1 ${cx + rad} ${cy}`), stroke: stroke(1) },
  ];
}

/** A list's cut bars and group heads, as `CutBar.module.css` paints them, at `origin`, in `fontFamily`. */
export function drawCutParts(
  layout: RowListLayout, marks: CutMarks, t: ResolvedTheme, origin: { x: number; y: number }, fontFamily: string, radius: number,
): DrawCommand[] {
  const fg = t['--wzl-fg'];
  const subtle = resolveCurrentColor(t['--wzl-fg-subtle'], fg);
  const muted = resolveCurrentColor(t['--wzl-fg-muted'], fg);
  // Hook tokens, which a theme sets or leaves out: they are not among the theme's own token names.
  const hooks = t as Readonly<Record<string, string | undefined>>;
  const own = hooks['--wzl-cut-color'] || undefined;
  const at = (r: Rect): Rect => ({ x: origin.x + r.x, y: origin.y + r.y, width: r.width, height: r.height });
  // Each part in the face the measure fitted it in: a label in `labelFont`, whose weight is `--wzl-cut-weight` or the
  // list's own, and a head in `headFont`.
  const labelFace = hudFace(layout.metrics.parts.labelFont, fontFamily);
  const headFace = hudFace(layout.metrics.parts.headFont, fontFamily);
  const out: DrawCommand[] = [];

  const bar = (b: CutBarBox) => {
    const lit = marks.dragging === b.slot || marks.hover === b.slot;
    const color = own ?? (lit ? muted : subtle);
    const lineColor = marks.dragging === b.slot ? t['--wzl-accent'] : color;
    for (const l of b.lines) out.push({ kind: 'path', path: { kind: 'rect', ...at(l) }, fill: solidFill(lineColor) });
    if (b.grip) out.push(...gripDots(at(b.grip), layout.axis === 'y', color));
    if (b.label && b.labelText) {
      const r = at(b.label);
      out.push(textCommandFromRuns(
        r.x, r.y, [{ text: b.labelText, fill: solidFill(own ?? muted) }], labelFace.font, undefined, r.height, 'center',
      ));
    }
    if (b.spinner) out.push(...spinner(at(b.spinner), color));
    // `.cut:focus-visible`: the same inset ring a row draws.
    if (marks.ring && marks.focused === b.slot) {
      const r = at(b.rect), inset = RING_WIDTH / 2;
      out.push({
        kind: 'path',
        path: roundRectPath(r.x + inset, r.y + inset, r.width - RING_WIDTH, r.height - RING_WIDTH, radius),
        stroke: { paint: { kind: 'solid', color: t['--wzl-focus-ring'] }, width: RING_WIDTH },
      });
    }
  };

  const head = (h: GroupHeadBox) => {
    const c = at(h.content);
    const line = layout.metrics.parts.headLineHeight;
    (h.lines ?? []).forEach((text, i) => {
      const shown = ellipsize(text, c.width, headFace.font.fontSize, fontFamily, headFace.measure);
      const x = layout.direction === 'rtl' ? startX(c, headFace.width(shown), 'rtl') : c.x;
      out.push(textCommandFromRuns(
        x, c.y + i * line, [{ text: shown, fill: solidFill(muted) }], headFace.font, undefined, line, 'center',
      ));
    });
  };

  layout.cuts.forEach(bar);
  layout.heads.forEach(head);
  return out;
}
