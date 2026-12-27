/** The ink a resolved glyph lays down on its frame, flattened to points and clipped by its nested viewports. */
import { flatSubpaths, transformPoint, type Affine, type PolygonPath } from '@weasel-js/geom';
import { strokeToPath } from '@weasel-js/stroke';
import { clipRing, type Pt } from './markHull';
import { stretches } from './markValues';
import type { GlyphChild, GlyphPaint } from './markWalk';

/** The points of a glyph's ink, in the frame. */
export interface Ink {
  points: Pt[];
  /** How far inside the ink its points may fall, on the frame: a round end or join is drawn in chords. */
  shortfall: number;
}

/** A flattened path's runs as rings of points: a fill closes every run, and a run of fewer than three encloses nothing. */
function rings(path: PolygonPath, tolerance: number): number[][] {
  const { closed, open } = flatSubpaths(path, tolerance);
  return [...closed, ...open].filter((r) => r.length >= 6).map((r) => [...r]);
}

/** `strokeToPath` draws a round end or join as chords of this angle whatever the flatness asked for, each falling
 *  inside its arc by `1 - cos(step / 2)` of the radius. */
const ROUND_CHORD = (10 * Math.PI) / 180;

/** The ink one part lays down, added to `ink`. */
function addPart(path: PolygonPath, paint: GlyphPaint, ctm: Affine, clips: readonly Pt[][], flatness: number, ink: Ink): void {
  const { min, max } = stretches(ctm);
  if (!(min > 1e-12)) return;
  const tolerance = flatness / max;
  const local: number[][] = [];
  if (paint.fills) local.push(...rings(path, tolerance));
  if (paint.strokes) {
    const outline = strokeToPath(path, {
      width: paint.width, cap: paint.cap, join: paint.join, miterLimit: paint.miterLimit,
      ...(paint.dash ? { dash: paint.dash, dashOffset: paint.dashOffset } : {}),
    }, { flattenTolerance: tolerance });
    local.push(...rings(outline, tolerance));
    if (paint.cap === 'round' || paint.join === 'round') {
      ink.shortfall = Math.max(ink.shortfall, max * (paint.width / 2) * (1 - Math.cos(ROUND_CHORD / 2)));
    }
  }
  for (const ring of local) {
    let pts: Pt[] = [];
    for (let i = 0; i + 1 < ring.length; i += 2) pts.push(transformPoint(ctm, ring[i]!, ring[i + 1]!));
    for (const clip of clips) pts = clipRing(pts, clip);
    ink.points.push(...pts);
  }
}

function addNodes(nodes: readonly GlyphChild[], clips: readonly Pt[][], flatness: number, ink: Ink): void {
  for (const n of nodes) {
    if (typeof n === 'string') continue;
    if (n.kind === 'part' && n.path) addPart(n.path, n.paint, n.ctm, clips, flatness, ink);
    let inside = clips;
    if (n.kind === 'viewport' && n.clips) {
      const { x, y, w, h } = n.box;
      const corners: Pt[] = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
      inside = [...clips, corners.map(([px, py]) => transformPoint(n.ctm, px, py))];
    }
    addNodes(n.children, inside, flatness, ink);
  }
}

/** The ink `nodes` lay down, curves flattened to within `flatness` on the frame. */
export function inkOf(nodes: readonly GlyphChild[], flatness: number): Ink {
  const ink: Ink = { points: [], shortfall: 0 };
  addNodes(nodes, [], flatness, ink);
  return ink;
}
