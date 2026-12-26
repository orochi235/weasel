import { setOwn } from '@weasel-js/registry';
import { hull, inflate, shapePoints } from './markHull';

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

/** A tag, stepping over quoted values so a `>` inside one does not end it. */
const TAG = /<(?:[^>"']|"[^"]*"|'[^']*')*>/g;
/** An attribute and the space before it: its name, then its value in double or single quotes. */
const ATTR = /(\s+)([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const valueOf = (double: string | undefined, single: string | undefined) => (double ?? single ?? '').trim();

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

/**
 * The layers that set `markBody` on another glyph: draw the subject, erase `cut` from it, then draw `mark`,
 * the two placed in `box`. `<Icon mark>` does it with an SVG mask and hud with a `destination-out` group.
 */
/** Elements a hull reads; a `<g>` passes when it carries nothing that moves or restrokes what it holds. */
const DRAWN = new Set(['path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect']);

const round3 = (v: number) => Math.round(v * 1000) / 1000;

/**
 * The cut as one shape: the convex hull of the mark's ink, stroked by the band. Undefined when the mark holds
 * anything the hull cannot read (a transform, a nested `<svg>`, text), which falls back to the outline.
 */
function hullCut(markBody: string, markStroke: number, band: number): string | undefined {
  const points: (readonly [number, number])[] = [];
  for (const [tag] of markBody.matchAll(TAG)) {
    const name = /^<\/?\s*([\w:-]+)/.exec(tag)?.[1];
    if (!name || tag.startsWith('</')) {
      if (name && name !== 'g' && !DRAWN.has(name)) return undefined;
      continue;
    }
    const a: Record<string, string> = {};
    for (const m of tag.matchAll(ATTR)) setOwn(a, m[2]!, valueOf(m[3], m[4]));
    if (a.transform !== undefined) return undefined;
    if (name === 'g') {
      if (a.stroke !== undefined || a['stroke-width'] !== undefined) return undefined;
      continue;
    }
    if (!DRAWN.has(name)) return undefined;
    const outline = shapePoints(name, a);
    if (!outline) return undefined;
    const stroked = a.stroke !== 'none';
    const width = a['stroke-width'] === undefined ? markStroke : Number.parseFloat(a['stroke-width']);
    points.push(...(stroked ? inflate(outline, (Number.isFinite(width) ? width : markStroke) / 2) : outline));
  }
  const h = hull(points);
  if (!h.length) return undefined;
  const d = `M${h.map(([x, y]) => `${round3(x)} ${round3(y)}`).join('L')}Z`;
  return `<path d="${d}" stroke-width="${band}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** The outline cut: each part filled and stroked wider by the band, the fallback for a mark the hull cannot read. */
function outlineCut(markBody: string, band: string): string {
  return markBody.replace(TAG, (tag) => {
    const strokeless = [...tag.matchAll(ATTR)].some((a) => a[2] === 'stroke' && valueOf(a[3], a[4]) === 'none');
    // Read by name and value, so either quote and any spacing decide alike; every other byte stays as written.
    return tag.replace(ATTR, (whole: string, space: string, name: string, dq?: string, sq?: string) => {
      const value = valueOf(dq, sq);
      if ((name === 'fill-rule' && value === 'evenodd') || (name === 'fill' && value === 'none')) return '';
      if (strokeless && name === 'stroke-width') return '';
      if (name === 'stroke' && value === 'none') return `${space}${band}`;
      return whole;
    });
  });
}

/**
 * The layers that set `markBody` on another glyph: draw the subject, erase `cut` from it, then draw `mark`,
 * the two placed in `box`. `<Icon mark>` does it with an SVG mask and hud with a `destination-out` group.
 *
 * The cut is the convex hull of the mark's ink grown by the band, not the mark's own outline: an outline has
 * notches, and a subject stroke that ends in one is cut into a scrap left standing between two of the mark's parts.
 */
export function markLayers(markBody: string, box: IconBox = ICON_SLOTS.mark): MarkLayers {
  const k = box.size / ICON_FRAME;
  const markStroke = ICON_STROKE / k;
  const cutBody = hullCut(markBody, markStroke, (2 * GAP) / k)
    // A part drawn without a stroke gets one as wide as the band alone, and a hole, by fill rule or none, closes up.
    ?? outlineCut(markBody, `stroke-width="${(2 * GAP) / k}"`);
  return {
    box,
    mark: { attrs: `stroke-width="${markStroke}" fill-opacity="1"`, body: markBody },
    cut: {
      attrs: `fill="currentColor" stroke="currentColor" fill-opacity="1" stroke-width="${(ICON_STROKE + 2 * GAP) / k}"`,
      body: cutBody,
    },
  };
}
