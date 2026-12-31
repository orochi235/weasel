import { elevateQuadraticToCubic, forEachSegment, isSpelledClosingEdge, originOf, PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, worldCoords, type PolygonPath } from '@weasel-js/geom';

/** A single anchor on a `PolygonPath`, with its incoming/outgoing bezier
 *  control points (when present). `coordIndex` points at the anchor's own
 *  on-curve x in the `coords` array. Each control's `coordIndex` points
 *  at its stored x, or is -1 for a control elevated from a quadratic. */
export interface PathAnchor {
  /** Sequential anchor index in walk order (0-based). */
  anchorIndex: number;
  /** On-curve point. */
  x: number;
  y: number;
  /** Incoming control (from the previous segment, when it was C/Q). */
  controlIn?: { x: number; y: number; coordIndex: number };
  /** Outgoing control (from the next segment, when it is C/Q). */
  controlOut?: { x: number; y: number; coordIndex: number };
  /** Index of the anchor's on-curve x in `coords`. An implicit anchor's is
   *  the point it shares, the opening point of the subpath a `Z` closed, or
   *  -1 when it lies on no coordinate. */
  coordIndex: number;
  /** Set on the anchor a drawing command opens a subpath at without an `M`:
   *  no command draws it, but `pathToAnchors` counts it, so it is numbered. */
  implicit?: true;
}

/** Walk a PolygonPath's command stream and yield one `PathAnchor` per
 *  on-curve point. Adjacent C/Q control points are attached as
 *  `controlIn`/`controlOut`. Subpath boundaries (M after a previous M or Z)
 *  start fresh — the new M's anchor has no `controlIn` from a Z — and a
 *  drawing command after a Z opens one at an {@link PathAnchor.implicit}
 *  anchor on the closed subpath's opening point. A closing
 *  curve that ends exactly on the subpath's first point is not a second
 *  anchor: its control becomes the first anchor's `controlIn`, the way
 *  `pathToAnchors` reads it, so the two walkers count alike; the straight closing edge `writeAnchors`
 *  spells out that way gives no handle to either end. */
export function enumerateAnchors(path: PolygonPath): PathAnchor[] {
  const { commands } = path;
  const coords = worldCoords(path);
  const anchors: PathAnchor[] = [];
  let lastAnchor: PathAnchor | null = null;
  let firstInSubpath: PathAnchor | null = null;
  let openingCi = -1;

  const push = (coordIndex: number, controlIn?: PathAnchor['controlIn']): void => {
    const a: PathAnchor = {
      anchorIndex: anchors.length,
      x: coords[coordIndex],
      y: coords[coordIndex + 1],
      coordIndex,
      ...(controlIn ? { controlIn } : {}),
    };
    anchors.push(a);
    lastAnchor = a;
  };

  forEachSegment(commands, coords, (cmd, ci, penX, penY, i, opensSubpath) => {
    if (opensSubpath) {
      const a: PathAnchor = { anchorIndex: anchors.length, x: penX, y: penY, coordIndex: openingCi, implicit: true };
      anchors.push(a);
      lastAnchor = a;
      firstInSubpath = a;
    }
    switch (cmd) {
      case PATH_M:
        push(ci);
        firstInSubpath = lastAnchor;
        openingCi = ci;
        break;
      case PATH_L:
        push(ci);
        break;
      case PATH_C:
        if (lastAnchor) {
          lastAnchor.controlOut = { x: coords[ci], y: coords[ci + 1], coordIndex: ci };
        }
        push(ci + 4, { x: coords[ci + 2], y: coords[ci + 3], coordIndex: ci + 2 });
        break;
      case PATH_Q: {
        const [outX, outY, inX, inY] = elevateQuadraticToCubic(
          penX, penY, coords[ci], coords[ci + 1], coords[ci + 2], coords[ci + 3],
        );
        if (lastAnchor) lastAnchor.controlOut = { x: outX, y: outY, coordIndex: -1 };
        push(ci + 2, { x: inX, y: inY, coordIndex: -1 });
        break;
      }
      case PATH_Z:
        foldClosingCurve(anchors, firstInSubpath, lastAnchor, commands[i - 1]);
        lastAnchor = null;
        firstInSubpath = null;
        break;
      default:
        throw new Error(`enumerateAnchors: unknown command ${cmd}`);
    }
  }, originOf(path));
  return anchors;
}

/** Fold a closing curve's end anchor into the subpath's first, as `pathToAnchors` does: one that is the
 *  straight closing edge `writeAnchors` spells out (`isSpelledClosingEdge`) gives neither anchor a handle. */
function foldClosingCurve(anchors: PathAnchor[], first: PathAnchor | null, last: PathAnchor | null, command: number): void {
  if (!first || !last || first === last) return;
  if (!last.controlIn || last.x !== first.x || last.y !== first.y) return;
  anchors.pop();
  const prev = anchors[anchors.length - 1];
  if (isSpelledClosingEdge(prev, first, prev.controlOut, last.controlIn, command)) {
    delete prev.controlOut;
    return;
  }
  first.controlIn = last.controlIn;
}

/** A new PolygonPath sharing `path`'s commands, with the point at `coordIndex`
 *  moved to `(x, y)` in the path's own space, in a fresh coords buffer. */
export function withCoord(path: PolygonPath, coordIndex: number, x: number, y: number): PolygonPath {
  const next = new Float32Array(path.coords);
  const o = originOf(path);
  next[coordIndex] = x - o.x;
  next[coordIndex + 1] = y - o.y;
  return { ...path, coords: next };
}
