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
  fitAffine,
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
import { writtenSlack, type AxisSlack } from '../geometry/writtenSlack';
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

/** Whether the same commands reach the same points within the error of writing their coordinates. */
function drawsAlike(a: PolygonPath, b: PolygonPath, slack: AxisSlack): boolean {
  const ac = worldCoords(a), bc = worldCoords(b);
  return a.commands.length === b.commands.length && ac.length === bc.length
    && a.commands.every((c, i) => c === b.commands[i])
    && ac.every((v, i) => Math.abs(v - bc[i]!) <= (i % 2 === 0 ? slack.x : slack.y));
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
  const drawing = asPolygonPath(drawn);
  const boxMap = rectToRect(from.x, from.y, from.width, from.height, to.x, to.y, to.width, to.height);
  const placed = transformPath(spec, boxMap) as PolygonPath;
  if (drawsAlike(resolveCorners(placed), drawing, writtenSlack(from, boxMap))) return placed;

  const outline = resolveCorners(spec);
  if (outline.commands.length !== drawing.commands.length || !outline.commands.every((c, i) => c === drawing.commands[i])) return drawn;
  const fitted = fitAffine(worldCoords(outline), worldCoords(drawing));
  if (!fitted) return drawn;
  const carried = transformPath(spec, fitted) as PolygonPath;
  return drawsAlike(resolveCorners(carried), drawing, writtenSlack(from, fitted)) ? carried : drawn;
}
