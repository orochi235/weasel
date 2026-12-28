/**
 * Editable corners in the scene vocabulary. A `<path>`'s `d` is the expanded geometry any reader draws; on top
 * of it, `corner-anchors` holds the bare anchors as path data and `corners` the specs on them, as
 * `index:shape:radius` entries joined by `;`, a shape being a `corner-shape` keyword or a `superellipse()`
 * parameter. weasel reopens the corners still editable.
 */
import {
  asPolygonPath,
  boundsOfPath,
  countPathAnchors,
  rectToRect,
  resolveCorners,
  isCornerShape,
  pathFromD,
  pathToD,
  transformPath,
  withoutCorners,
  worldCoords,
  type CornerShape,
  type CornerSpec,
  type Path,
  type PolygonPath,
} from '@weasel-js/geom';
import type { SceneMetaAttrs } from './sceneMeta';

/** The attributes that carry `path`'s corners, or none when it has no spec. */
export function cornerAttrs(path: Path | undefined): Record<string, string> {
  if (path?.kind !== 'polygon' || !path.corners) return {};
  const entries: string[] = [];
  path.corners.forEach((c, i) => { if (c) entries.push(`${i}:${c.shape}:${c.radius}`); });
  if (entries.length === 0) return {};
  return { corners: entries.join(';'), 'corner-anchors': pathToD(withoutCorners(path)) };
}

/** The specs `text` holds, on a path of `anchors` anchors; null where an entry cannot be read or names no anchor. */
function parseCorners(text: string, anchors: number): (CornerSpec | null)[] | null {
  const out: (CornerSpec | null)[] = [];
  for (const entry of text.split(';')) {
    const [i, shapeText, radius] = entry.split(':');
    const index = i?.trim() ? Number(i) : NaN;
    const r = Number(radius);
    if (!Number.isInteger(index) || index < 0 || index >= anchors || !Number.isFinite(r) || r < 0 || shapeText === undefined) return null;
    const shape: unknown = isCornerShape(shapeText) ? shapeText : shapeText.trim() === '' ? NaN : Number(shapeText);
    if (!isCornerShape(shape)) return null;
    while (out.length < index) out.push(null);
    out[index] = { shape: shape as CornerShape, radius: r };
  }
  return out;
}

/** The corners stored on `bare` before it is transformed. */
export function cornersOnBarePath(bare: PolygonPath, text: string): PolygonPath | null {
  const corners = parseCorners(text, countPathAnchors(bare));
  return corners ? { ...bare, corners } : null;
}

const close = (a: number, b: number, size: number): boolean => Math.abs(a - b) <= 1e-3 * Math.max(1, size);

/** Whether `a` and `b` run the same commands through the same points, on a drawing `size` across. */
function drawsAlike(a: PolygonPath, b: PolygonPath, size: number): boolean {
  const ac = worldCoords(a), bc = worldCoords(b);
  return a.commands.length === b.commands.length && ac.length === bc.length
    && a.commands.every((c, i) => c === b.commands[i]) && ac.every((v, i) => close(v, bc[i]!, size));
}

/**
 * `drawn`, an imported expanded path, as the bare anchors and corners `attrs` carry, placed where `drawn`
 * sits. `drawn` itself when the attributes are absent or would draw anything else there. A rectangle whose corners cut
 * nothing reads back as a rect, so a rect takes its corners as the polygon it draws.
 */
export function pathWithCorners(drawn: Path, attrs: SceneMetaAttrs | undefined): Path {
  const text = attrs?.corners;
  const anchors = attrs?.['corner-anchors'];
  if (!text || !anchors) return drawn;
  let bare: PolygonPath;
  try {
    bare = pathFromD(anchors);
  } catch {
    return drawn;
  }
  const authored = cornersOnBarePath(bare, text);
  if (!authored) return drawn;
  const { origin: _drawnFrom, ...look } = withoutCorners(asPolygonPath(drawn));
  const spec: PolygonPath = {
    ...look, commands: bare.commands, coords: bare.coords, ...(bare.origin ? { origin: bare.origin } : {}), corners: authored.corners,
  };
  const from = boundsOfPath(spec);
  const to = boundsOfPath(drawn);
  const m = rectToRect(from.x, from.y, from.width, from.height, to.x, to.y, to.width, to.height);
  const placed = transformPath(spec, m) as PolygonPath;
  return drawsAlike(resolveCorners(placed), asPolygonPath(drawn), Math.max(to.width, to.height)) ? placed : drawn;
}
