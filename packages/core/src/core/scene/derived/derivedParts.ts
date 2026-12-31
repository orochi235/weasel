/**
 * A derived path that paints in several parts, each with its own fill and
 * stroke: the steps of a tween, the copies of a repeat.
 *
 * A derivation returns one `Path`, which is what picking, bounds and every
 * reader of `DerivedDep.path` see. {@link pathFromParts} makes that path out
 * of the parts and remembers the parts against it, so the derived-node
 * painter, handed the path, can paint each part as itself. The parts live as
 * long as the path does — in the derivation's memo.
 */
import type { InheritedPaint } from '../nodeFields/inheritedPaint';
import {
  PATH_Z, cubicContoursToPath, fillsOpenSubpaths, hasCrossingContour, joinPaths, pathSignedArea, pathToCubicContours, reversePath, splitSubpaths,
  type Path, type PolygonPath,
} from '@weasel-js/geom';
import { pathUnion } from '@weasel-js/geom/booleans';
import {
  resolveFill, resolveStroke, type Fill, type Inherit, type DrawnStroke, type PaintedFill, type Stroke,
} from '@weasel-js/paint';

/** One painted piece of a derived path. */
export interface DerivedPart {
  path: Path;
  /** The part's fill, read as a node's is: absent paints none, and
   *  `INHERIT` takes the node's own `data.fill`. */
  fill?: Fill | Inherit | null;
  /** The part's stroke, on the same terms as `fill`. */
  stroke?: Stroke | Inherit | null;
}

/** What `part` paints, its `INHERIT` taken from `own`, the deriving node's
 *  data — whose own `INHERIT` takes `inherited`, its container's. */
export function resolvePartPaint(
  part: DerivedPart,
  own: { fill?: Fill | Inherit | null; stroke?: Stroke | Inherit | null } | null | undefined,
  inherited?: InheritedPaint,
): { fill: PaintedFill | null; stroke: DrawnStroke | null } {
  return {
    fill: resolveFill(part.fill, resolveFill(own?.fill, inherited?.fill)),
    stroke: resolveStroke(part.stroke, resolveStroke(own?.stroke, inherited?.stroke)),
  };
}

const PARTS = new WeakMap<Path, readonly DerivedPart[]>();

/**
 * One path holding every part's outline, with the parts remembered against
 * it for the painter. Return it from a `derivePath`. `null` for no parts.
 */
export function pathFromParts(parts: readonly DerivedPart[]): Path | null {
  if (parts.length === 0) return null;
  const whole = parts.length === 1 ? parts[0]!.path : concatPaths(parts.map((p) => p.path));
  // A one-part path is the part's own, which another reader may hold; the
  // painter must not mistake that path for a painted one elsewhere.
  const key = whole === parts[0]!.path ? { ...whole } as Path : whole;
  PARTS.set(key, parts);
  return key;
}

/** The parts `path` was made from by {@link pathFromParts}, or `undefined`
 *  for any other path. */
export function derivedPartsOf(path: Path | null | undefined): readonly DerivedPart[] | undefined {
  return path == null ? undefined : PARTS.get(path);
}

/** The parts' outlines as one, each part keeping the area its own fill rule
 *  and open-fill policy give it. Parts whose contours each wind one way, and
 *  whose open subpaths all fill or all do not, are wound alike and joined under
 *  `nonzero`; a set holding a part filling `evenodd`, one with a hole, or parts
 *  disagreeing on whether open subpaths fill, is unioned instead, with every
 *  open subpath kept as outline. */
function concatPaths(paths: readonly Path[]): PolygonPath {
  const polys = paths.map((p) => (p.kind === 'rect' ? cubicContoursToPath(pathToCubicContours(p)) : p));
  if (!polys.some((p) => p.fillRule === 'evenodd') && openFillsAgree(polys)) {
    const windings = polys.map(windingOf);
    if (!windings.includes(null)) return joinPaths(polys.map((p, i) => (windings[i]! < 0 ? reversePath(p) : p)));
  }
  const opens = polys.flatMap((p) => splitSubpaths(p).filter(isOpen));
  const union = pathUnion(...polys);
  // A union keeps only area, so an open line would drop out; it rides along filling nothing.
  return opens.length === 0 ? union : joinPaths([union, ...opens.map((o) => ({ ...o, openFill: 'none' as const }))]);
}

/** Whether every part holding an open subpath follows the same open-fill policy, as `joinPaths` keeps only one. */
function openFillsAgree(polys: readonly PolygonPath[]): boolean {
  let fills: boolean | undefined;
  for (const p of polys) {
    if (!splitSubpaths(p).some(isOpen)) continue;
    const f = fillsOpenSubpaths(p);
    if (fills === undefined) fills = f;
    else if (fills !== f) return false;
  }
  return true;
}

/** The fast join needs simple contours wound alike within each part. */
function windingOf(path: PolygonPath): number | null {
  if (hasCrossingContour(path)) return null;
  let sign = 0;
  for (const sub of splitSubpaths(path)) {
    const s = Math.sign(pathSignedArea(sub));
    if (s === 0) continue;
    if (sign === 0) sign = s;
    else if (s !== sign) return null;
  }
  return sign;
}

const isOpen = (sub: PolygonPath): boolean => sub.commands[sub.commands.length - 1] !== PATH_Z;
