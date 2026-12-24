/**
 * Writing the per-subpath anchor model of `pathToAnchors` back to a path.
 */

import { forEachSegment, PATH_C, PATH_M, PATH_Q, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import type { PenAnchor } from './anchors';
import { PathBuilder } from './builder';
import { flatAnchorIndices } from './cornerCarry';
import { compactCorners, withoutCorners, type CornerSpec } from './cornerSpec';
import { worldCoords } from './pathOrigin';

/**
 * Serialize the per-subpath anchor model back to a PolygonPath. Inverse of
 * `pathToAnchors`. Curve-vs-line decision per segment:
 *   - Both adjacent handles absent → straight L segment.
 *   - Either handle present → C segment, with missing handles defaulting to
 *     the anchor point itself (degenerate but valid; renders as a near-line).
 * Given `like`, the path being reshaped, the result keeps its fill rules and
 * its origin; without it, or when `like` has no origin, the result is
 * measured from the origin `originFor` picks for its points, if any.
 */
export function anchorsToPath(
  anchors: PenAnchor[][],
  closed: boolean[],
  like?: PolygonPath,
): PolygonPath {
  return writeAnchors(anchors, closed, like).path;
}

/**
 * @internal {@link anchorsToPath}, answering also which closed subpaths it
 * wrote their straight closing edge out as a curve: one whose last anchor lands
 * on its first after the curve into it, where a reader would otherwise fold the
 * two into one anchor. Given `spelled`, those subpaths and only those are.
 */
export function writeAnchors(
  anchors: PenAnchor[][],
  closed: boolean[],
  like?: PolygonPath,
  spelled?: readonly boolean[],
): { path: PolygonPath; spelled: boolean[] } {
  if (spelled) return { path: encodeAnchors(anchors, closed, like, spelled), spelled: [...spelled] };
  const path = encodeAnchors(anchors, closed, like, []);
  const folds = unwantedFolds(anchors, closed, path);
  return folds.some(Boolean)
    ? { path: encodeAnchors(anchors, closed, like, folds), spelled: folds }
    : { path, spelled: folds };
}

function encodeAnchors(
  anchors: PenAnchor[][],
  closed: boolean[],
  like: PolygonPath | undefined,
  spelled: readonly boolean[],
): PolygonPath {
  const b = new PathBuilder();
  if (like?.origin) b.setOrigin(like.origin.x, like.origin.y);
  for (let s = 0; s < anchors.length; s++) {
    const sub = anchors[s];
    if (sub.length === 0) continue;
    b.moveTo(sub[0].x, sub[0].y);
    for (let i = 1; i < sub.length; i++) {
      const prev = sub[i - 1];
      const cur = sub[i];
      const hasHandle = prev.outHandle != null || cur.inHandle != null;
      if (!hasHandle) {
        b.lineTo(cur.x, cur.y);
      } else {
        const c1 = prev.outHandle ?? { x: prev.x, y: prev.y };
        const c2 = cur.inHandle ?? { x: cur.x, y: cur.y };
        b.curveTo(c1.x, c1.y, c2.x, c2.y, cur.x, cur.y);
      }
    }
    if (closed[s]) {
      // Bridge last → first if they have curve handles; either way emit Z.
      const last = sub[sub.length - 1];
      const first = sub[0];
      const hasHandle = last.outHandle != null || first.inHandle != null;
      if (hasHandle || spelled[s]) {
        const c1 = last.outHandle ?? { x: last.x, y: last.y };
        const c2 = first.inHandle ?? { x: first.x, y: first.y };
        b.curveTo(c1.x, c1.y, c2.x, c2.y, first.x, first.y);
      }
      b.close();
    }
  }
  const built = b.build();
  const corners = compactCorners(cornersAsRead(anchors, closed, built, spelled));
  const base = like
    ? { ...withoutCorners(like), commands: built.commands, coords: built.coords, ...(built.origin ? { origin: built.origin } : {}) }
    : built;
  return corners ? { ...base, corners } : base;
}

/** Per subpath of `anchors`, whether `built` closes it straight after a curve that ends, as read, on its first
 *  point: `pathToAnchors` would fold that curve's end, the subpath's last anchor, into its first. */
function unwantedFolds(anchors: PenAnchor[][], closed: boolean[], built: PolygonPath): boolean[] {
  const ends: boolean[] = [];
  const coords = worldCoords(built);
  let sx = 0, sy = 0, ex = 0, ey = 0, curve = false;
  forEachSegment(built.commands, coords, (cmd, ci) => {
    if (cmd === PATH_Z) { ends.push(curve && ex === sx && ey === sy); return; }
    if (cmd === PATH_M) { sx = coords[ci]; sy = coords[ci + 1]; }
    const n = cmd === PATH_C ? 4 : cmd === PATH_Q ? 2 : 0;
    ex = coords[ci + n]; ey = coords[ci + n + 1];
    curve = n > 0;
  }, { x: 0, y: 0 });
  let z = 0;
  return anchors.map((sub, s) => {
    if (sub.length === 0 || !closed[s]) return false;
    const folds = ends[z++] ?? false;
    const last = sub[sub.length - 1];
    return folds && sub.length >= 2 && last.outHandle == null && sub[0].inHandle == null;
  });
}

/** Each anchor's corner spec at the flat index a reader of `built` gives it: a last anchor
 *  written as a closing curve onto its subpath's first point folds into it, its spec yielding to the first's. */
function cornersAsRead(
  anchors: PenAnchor[][], closed: boolean[], built: PolygonPath, spelled: readonly boolean[],
): (CornerSpec | null)[] {
  const out: (CornerSpec | null)[] = [];
  if (!anchors.some((sub) => sub.some((a) => a.corner))) return out;
  const flat = flatAnchorIndices(built);
  let cmd = 0;
  anchors.forEach((sub, s) => {
    if (sub.length === 0) return;
    for (const a of sub) {
      const at = flat[cmd++];
      if (a.corner && !out[at]) out[at] = a.corner;
    }
    const last = sub[sub.length - 1];
    if (closed[s] && (last.outHandle != null || sub[0].inHandle != null || spelled[s])) cmd++;
  });
  return out;
}
