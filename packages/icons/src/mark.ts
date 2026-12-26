import type { Affine } from '@weasel-js/geom';
import { hull, type Pt } from './markHull';
import { parseMarkup, parseStyle, writeElement, type MarkupElement } from './markup';
import { stretches } from './markValues';
import { walkMark, type InkChild } from './markWalk';

/** The side of the square every glyph is drawn on. */
export const ICON_FRAME = 20;
/** The stroke width a glyph is drawn at on its frame. */
export const ICON_STROKE = 1.5;

/** A square on the frame that a second glyph is drawn into. */
export interface IconBox {
  x: number;
  y: number;
  size: number;
}

/** Where each slot a second glyph can take sits. The center lands on a pixel center at 20px, and within a tenth of one at 16px. */
export const ICON_SLOTS = {
  mark: { x: 10.5, y: 10.5, size: 10 },
} as const satisfies Record<string, IconBox>;

/** The width of the band cleared around a mark, on the frame. */
const GAP = 1.5;
/** How far a flattened curve may fall inside the ink, on the mark's frame; the hull's band is widened by as much,
 *  and by the walk's shortfall. */
const FLATNESS = 0.002;

/** Markup for a group: the attributes its `<g>` carries, and what it holds. */
export interface GlyphLayer {
  attrs: string;
  body: string;
}

/** What a renderer draws to set a mark on a subject, each layer on the mark's own 20×20 frame. */
export interface MarkLayers {
  /** Where the mark's frame sits on the subject's. */
  box: IconBox;
  /** The mark stroked at the subject's weight once scaled into `box`. */
  mark: GlyphLayer;
  /** Everything the subject is cut away under: the convex hull of the mark's ink, filled, grown by the band. */
  cut: GlyphLayer;
}

/** A layer as one `<g>`. */
export const layerMarkup = ({ attrs, body }: GlyphLayer): string => `<g ${attrs}>${body}</g>`;

const round3 = (v: number) => Math.round(v * 1000) / 1000;
const num = (v: number) => String(round3(v));

/** The cut as one shape: the convex hull of the mark's ink, stroked by `band`. Empty for a mark that inks nothing. */
function hullCut(ink: readonly Pt[], band: number): string {
  const h = hull(ink);
  if (!h.length) return '';
  const d = `M${h.map(([x, y]) => `${round3(x)} ${round3(y)}`).join('L')}Z`;
  return `<path d="${d}" stroke-width="${band}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** What a part's own paint says, dropped from the outline cut so the cut's paint is the only paint in it. */
const PAINT = new Set([
  'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin',
  'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'color', 'visibility', 'display',
  'vector-effect', 'paint-order', 'marker', 'marker-start', 'marker-mid', 'marker-end', 'clip-path', 'mask',
]);
/** What places a nested viewport, written afresh in the outline cut. */
const VIEWPORT = new Set(['x', 'y', 'width', 'height', 'viewBox', 'preserveAspectRatio', 'overflow']);

/** `el`'s attributes less `drop`, in attributes and in `style` alike. */
function kept(el: MarkupElement, drop: ReadonlySet<string>): [string, string][] {
  const out: [string, string][] = [];
  for (const [name, value] of el.attrs) {
    if (name === 'style') {
      const rest = [...parseStyle(value)].filter(([p]) => !drop.has(p) && !PAINT.has(p)).map(([p, v]) => `${p}: ${v}`);
      if (rest.length) out.push(['style', rest.join('; ')]);
    } else if (!drop.has(name) && !PAINT.has(name)) out.push([name, value]);
  }
  return out;
}

const matrix = (m: Affine) => `matrix(${m.map(num).join(' ')})`;

/**
 * The outline cut, written from the walk's resolved tree: every part that paints is filled and stroked in the cut's
 * own opaque paint, as wide as it is drawn plus `band` measured on the frame, and every nested viewport grows by
 * half the band each way, so the clearance reaches past its edge.
 */
function outlineCut(nodes: readonly InkChild[], band: number): string {
  return nodes.map((n): string => {
    if (typeof n === 'string') return n;
    const inner = outlineCut(n.children, band);
    if (n.kind === 'group') return writeElement(n.el.name, kept(n.el, new Set()), inner);
    if (n.kind === 'viewport') {
      const grow = band / 2 / stretches(n.ctm).min;
      if (!Number.isFinite(grow)) return '';
      const { x, y, w, h } = n.box;
      const box = [x - grow, y - grow, w + 2 * grow, h + 2 * grow].map(num);
      // A viewBox matching the viewport maps nothing, so the content's own mapping moves to a group inside.
      return writeElement('svg', [
        ...kept(n.el, VIEWPORT), ['x', box[0]!], ['y', box[1]!], ['width', box[2]!], ['height', box[3]!],
        ['viewBox', box.join(' ')], ...(n.clips ? [] : [['overflow', 'visible'] as [string, string]]),
      ], writeElement('g', [['transform', matrix(n.content)]], inner));
    }
    const { paint } = n;
    const s = stretches(n.ctm).min;
    if ((!paint.fills && !paint.strokes) || !(s > 1e-12)) return '';
    const attrs: [string, string][] = [
      ...kept(n.el, new Set()),
      ['fill', 'currentColor'], ['fill-opacity', '1'], ['stroke', 'currentColor'], ['stroke-opacity', '1'],
      ['stroke-width', num((paint.strokes ? paint.width : 0) + band / s)],
      // A round end and join cover a butt or round one grown by the band, and a square end a square one.
      ['stroke-linecap', paint.strokes && paint.cap === 'square' ? 'square' : 'round'],
      ...(paint.strokes && paint.dash
        ? [['stroke-dasharray', paint.dash.map(num).join(' ')], ['stroke-dashoffset', num(paint.dashOffset)]] as [string, string][]
        : []),
    ];
    const round = writeElement(n.el.name, [...attrs, ['stroke-linejoin', 'round']], inner);
    // A miter past the round join is drawn again mitered; past its limit it bevels, which the round copy covers.
    if (!paint.strokes || paint.join !== 'miter') return round;
    return round + writeElement(n.el.name, [...attrs, ['stroke-linejoin', 'miter'], ['stroke-miterlimit', num(paint.miterLimit)]], inner);
  }).join('');
}

/** Layers already worked out, by box and body: `<Icon>` asks for them on every render. */
const cache = new Map<string, MarkLayers>();
const CACHED = 128;

/**
 * The layers that set `markBody` on another glyph: draw the subject, erase `cut` from it, then draw `mark`,
 * the two placed in `box`. `<Icon mark>` does it with an SVG mask and hud with a `destination-out` group.
 *
 * The cut is the convex hull of the mark's ink grown by the band, not the mark's own outline: an outline has
 * notches, and a subject stroke that ends in one is cut into a scrap left standing between two of the mark's parts.
 * A mark holding something the hull cannot read, such as text, is cut along its outline instead.
 */
export function markLayers(markBody: string, box: IconBox = ICON_SLOTS.mark): MarkLayers {
  const key = `${box.x} ${box.y} ${box.size}|${markBody}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const k = box.size / ICON_FRAME;
  const markStroke = ICON_STROKE / k;
  const band = (2 * GAP) / k;
  const walk = walkMark(parseMarkup(markBody), ICON_FRAME, markStroke, FLATNESS);
  const layers: MarkLayers = {
    box,
    mark: { attrs: `stroke-width="${markStroke}" fill-opacity="1"`, body: markBody },
    cut: {
      attrs: `fill="currentColor" stroke="currentColor" fill-opacity="1" stroke-width="${(ICON_STROKE + 2 * GAP) / k}"`,
      body: walk.readable ? hullCut(walk.ink, band + 2 * (FLATNESS + walk.shortfall)) : outlineCut(walk.nodes, band),
    },
  };
  if (cache.size >= CACHED) cache.delete(cache.keys().next().value!);
  cache.set(key, layers);
  return layers;
}
