/**
 * Boolean operations on `Path` values.
 *
 *   - Union, intersect, subtract and exclude keep curves: where any input has
 *     a curve, each curve in the result is a piece of an input curve
 *     (`curveBoolean`). Inputs of straight lines only, very large inputs, and
 *     the cases `curveBoolean` declines (some tangencies) are flattened, to
 *     within a ten-thousandth of the inputs' extent and at most
 *     `DEFAULT_FLATTEN_TOLERANCE` (finer for a contour small beside the rest), and clipped by `polygon-clipping` instead,
 *     so their result has only M/L/Z commands.
 *   - Crop, trim and merge keep curves the same way (`curvePieces`), and
 *     fall back to the clipper in the same cases.
 *   - Divide and the face pieces trace the arrangement of every outline
 *     (`curveFaces`) and write each face back with the inputs' curves.
 *   - An open contour counts as a fill counts it: closed by a straight edge
 *     where `fillsOpenSubpaths` says a fill closes it, and left out where not.
 *   - Output `fillRule` is always `'nonzero'`.
 *
 * This is the only geom module that depends on `polygon-clipping`; it lives in
 * the `@weasel-js/geom/booleans` subpath so the core stays `deps: {}`.
 */
import { clipper } from './clipper';
import { contoursToMultiPolygon, measuredFrom, multiPolygonToPath, multiPolygonToPathAbout, type About, type MultiPolygon } from './adapter';
import { curveBoolean, writeLoops } from './curveBoolean';
import { curveFaces, requireTolerance, type FaceNeighbor } from './curveFaces';
import { curveMerge, curveTrim, strictKey, type CurvePiece } from './curvePieces';
import type { Path, PolygonPath } from '../path';
import { keepCorners } from '../paths/cornerRestore';
import { DEFAULT_FLATTEN_TOLERANCE } from '../flatten';
import { extentOf, flatteningFor, parseContours } from './contours';

/** `mp`, measured from `about`, as a path, with the corners of `sources` it still draws whole kept as corners. */
function toPath(mp: MultiPolygon, sources: readonly Path[], about: About): PolygonPath {
  return keepCorners(sources, multiPolygonToPathAbout(mp, about));
}

type Clip = (operands: MultiPolygon[]) => MultiPolygon;

/** How finely curves are flattened for the clipper, as a share of the inputs' extent. */
const CLIPPED = 1e-4;

/**
 * `paths` flattened for the clipper within {@link CLIPPED} of their extent, and at most the default; a contour
 * that would lose its shape at that is flattened finer. They are measured from the first one's origin, since added to it a small shape far from 0 rounds away.
 */
function flattened(paths: readonly Path[]): { mps: MultiPolygon[]; about: About } {
  const about = paths.find((p): p is PolygonPath => p.kind === 'polygon' && p.origin !== undefined)?.origin;
  const operands = paths.map((p) => parseContours(measuredFrom(p, about)));
  const tolerance = Math.min(DEFAULT_FLATTEN_TOLERANCE, extentOf(operands.flat()) * CLIPPED) || DEFAULT_FLATTEN_TOLERANCE;
  const mps = paths.map((p, i) =>
    contoursToMultiPolygon(operands[i], p.kind === 'polygon' ? p.fillRule : 'nonzero', (c) => flatteningFor(c, tolerance, CLIPPED)));
  return { mps, about };
}

/** `keep` over `paths` with curves kept, or `clip` on their flattening where that declines. */
function boolean(paths: readonly Path[], keep: (inside: boolean[]) => boolean, clip: Clip): PolygonPath {
  if (paths.length === 0) return multiPolygonToPath([]);
  const curved = curveBoolean(paths, keep);
  if (curved) return keepCorners(paths, curved);
  const { mps, about } = flattened(paths);
  return toPath(clip(mps), paths, about);
}

const any = (inside: boolean[]): boolean => inside.includes(true);
const all = (inside: boolean[]): boolean => !inside.includes(false);
const aNotB = (inside: boolean[]): boolean => inside[0] && !inside[1];
const odd = (inside: boolean[]): boolean => inside.filter(Boolean).length % 2 === 1;

/** Union of N paths. Commutative. Returns an empty path if all inputs are empty. */
export function pathUnion(...paths: Path[]): PolygonPath {
  return unionPaths(paths);
}

function unionPaths(paths: readonly Path[]): PolygonPath {
  return boolean(paths, any, (mps) => clipper.union(mps.flat()));
}

/** Intersection of N paths. Commutative. Empty result is an empty path. */
export function pathIntersect(...paths: Path[]): PolygonPath {
  return boolean(paths, all, ([head, ...rest]) => clipper.intersection(head, ...rest));
}

/** Asymmetric difference: returns `a − b`. */
export function pathSubtract(a: Path, b: Path): PolygonPath {
  return boolean([a, b], aNotB, ([head, ...rest]) => clipper.difference(head, ...rest));
}

/** Symmetric difference (XOR) of N paths: what an odd number of them cover. Commutative. */
export function pathExclude(...paths: Path[]): PolygonPath {
  return boolean(paths, odd, ([head, ...rest]) => clipper.xor(head, ...rest));
}

/** One path of a result that keeps its pieces apart, and the inputs it came
 *  from: their indices in the call, ascending, so the last is the topmost of
 *  inputs given back to front. */
export interface BooleanPiece {
  path: PolygonPath;
  sources: number[];
}

/** {@link pathDividePieces} as bare paths. */
export function pathDivide(...paths: Path[]): PolygonPath[] {
  return pathDividePieces(...paths).map((p) => p.path);
}

/** {@link pathCropPieces} as bare paths. */
export function pathCrop(...paths: Path[]): PolygonPath[] {
  return pathCropPieces(...paths).map((p) => p.path);
}

/** Curved pieces with the corners of `sources` they still draw whole kept as corners. */
const cornered = (pieces: CurvePiece[], sources: readonly Path[]): BooleanPiece[] =>
  pieces.map(({ path, sources: s }) => ({ path: keepCorners(sources, path), sources: s }));

/** The faces of {@link pathFaceArrangement}, and which of them share edges. */
export interface FaceArrangement {
  /** The faces, ordered as {@link pathFacePieces} orders them. */
  faces: BooleanPiece[];
  /**
   * Each pair of faces whose boundaries share edges, once, with the lower
   * index first and the length they share, measured along the flattening the
   * faces were cut from. `a` is -1 where the other side is covered by no
   * input. Sorted by `a`, then `b`.
   */
  neighbors: FaceNeighbor[];
}

/** Options for {@link pathFaceArrangement}. */
export interface FaceArrangementOptions {
  /**
   * How far the flattening the arrangement is cut from may stray from a
   * curve, in path units. Default a hundred-thousandth of the inputs' extent.
   * A contour too small to keep its shape at that is flattened finer.
   * Anything but a positive finite number throws a `RangeError`, as does one
   * so fine that a segment would need more than 1024 chords.
   */
  flattenTolerance?: number;
}

/**
 * The faces the paths' outlines cut the plane into, wherever some path
 * covers: each one connected region, holes kept, naming the inputs covering
 * it, so two faces the same inputs cover stay apart unless they are one
 * region. Each curve in a face's outline is a piece of an input curve, its
 * ends where the outlines cross. Also says which faces share an edge, and
 * how long a stretch.
 *
 * The arrangement is cut and traced on a fine flattening of the outlines, so
 * curves that touch or run nearly along each other are resolved as their
 * flattenings are: where two curves lie within `flattenTolerance` of each other
 * they may part into slivers. Where two curves cross cleanly, the crossing is
 * then moved onto the curves' own intersection; it stays where the flattening
 * put it where the curves meet nearly tangent or the move would disturb any
 * face. Its cost grows with the
 * flattening's chords and their crossings, not with the number of inputs or
 * their subsets.
 */
export function pathFaceArrangement(paths: readonly Path[], options: FaceArrangementOptions = {}): FaceArrangement {
  requireTolerance(options.flattenTolerance);
  if (paths.length === 0) return { faces: [], neighbors: [] };
  const { faces, neighbors, clockwise } = curveFaces(paths, options.flattenTolerance);
  return {
    faces: faces.map(({ loops, sources }) => ({ path: keepCorners(paths, writeLoops(loops, clockwise[sources[0]!]!)), sources })),
    neighbors,
  };
}

/**
 * Fracture N paths along every intersection into the maximal set of
 * non-overlapping regions. Returns one piece per set of inputs covering some
 * region, naming them. For N=2 these are A−B, B−A, and A∩B. Pieces with
 * fewer sources come first.
 */
export function pathDividePieces(...paths: Path[]): BooleanPiece[] {
  return pathDividePiecesFrom(paths);
}

/** {@link pathDividePieces} for an array of inputs. */
export function pathDividePiecesFrom(paths: readonly Path[]): BooleanPiece[] {
  if (paths.length === 0) return [];
  const { faces, clockwise } = curveFaces(paths);
  const regions = new Map<string, { loops: (typeof faces)[number]['loops']; sources: number[] }>();
  for (const { loops, sources } of faces) {
    const key = sources.join(',');
    const region = regions.get(key);
    if (region) for (const l of loops) region.loops.push(l);
    else regions.set(key, { loops: [...loops], sources });
  }
  return [...regions.values()].map(({ loops, sources }) =>
    ({ path: keepCorners(paths, writeLoops(loops, clockwise[sources[0]!]!)), sources }));
}

/**
 * The faces the paths cut each other into: {@link pathDividePieces}, with a
 * region that falls apart split into one piece per connected part. A face
 * keeps its holes. Same order, a region's parts left to right: the faces of
 * {@link pathFaceArrangement}.
 */
export function pathFacePieces(...paths: Path[]): BooleanPiece[] {
  return pathFaceArrangement(paths).faces;
}

/**
 * Remove from each path what the paths after it cover:
 * given back to front, every piece is the part of its input left showing.
 * One piece per input in input order, less the inputs wholly hidden.
 */
export function pathTrim(...paths: Path[]): BooleanPiece[] {
  return pathTrimFrom(paths);
}

/** {@link pathTrim} for an array of inputs. */
export function pathTrimFrom(paths: readonly Path[]): BooleanPiece[] {
  const curved = curveTrim(paths);
  if (curved) return cornered(curved, paths);
  const { mps, about } = flattened(paths);
  const out: BooleanPiece[] = [];
  // Front to back, so the cover over each input is built once.
  let cover: (typeof mps)[number] | null = null;
  for (let i = mps.length - 1; i >= 0; i--) {
    if (mps[i].length === 0) continue;
    // The topmost input goes through the clipper too, which drops rings that enclose nothing.
    const shown = cover ? clipper.difference(mps[i], cover) : clipper.union(mps[i]);
    if (shown.length > 0) out.unshift({ path: toPath(shown, paths, about), sources: [i] });
    cover = cover ? clipper.union(cover, mps[i]) : mps[i];
  }
  return out;
}

/**
 * {@link pathTrim}, then unite the pieces of the inputs `keyOf` gives the same
 * key, such as their paint. Each input key is requested at most once. Keys compare with `===`. A piece
 * names every input left showing in it, and the pieces are ordered by their
 * topmost one. Pieces that share a key and do not touch come back as one path
 * of several contours.
 */
export function pathMerge(paths: readonly Path[], keyOf: (index: number) => unknown): BooleanPiece[] {
  const keys = new Map<number, unknown>();
  const keyFor = (index: number): unknown => {
    if (!keys.has(index)) keys.set(index, strictKey(keyOf(index)));
    return keys.get(index);
  };
  const curved = curveMerge(paths, keyFor);
  if (curved) return cornered(curved, paths);
  const groups = new Map<unknown, BooleanPiece[]>();
  for (const piece of pathTrimFrom(paths)) {
    const key = keyFor(piece.sources[0]!);
    const group = groups.get(key);
    if (group) group.push(piece);
    else groups.set(key, [piece]);
  }
  const top = (p: BooleanPiece): number => p.sources[p.sources.length - 1]!;
  return [...groups.values()]
    .map((g): BooleanPiece => (g.length === 1 ? g[0]! : {
      path: unionPaths(g.map((p) => p.path)),
      sources: g.map((p) => p.sources[0]!),
    }))
    .sort((a, b) => top(a) - top(b));
}

/**
 * Clip each non-topmost path to the topmost path, which
 * acts purely as the mask and is discarded. Returns up to `N - 1` pieces in
 * input order, each naming the one input it was clipped from; a source
 * entirely outside the mask is dropped.
 */
export function pathCropPieces(...paths: Path[]): BooleanPiece[] {
  return pathCropPiecesFrom(paths);
}

/** {@link pathCropPieces} for an array of inputs. */
export function pathCropPiecesFrom(paths: readonly Path[]): BooleanPiece[] {
  if (paths.length < 2) return [];
  const mask = paths[paths.length - 1];
  const out: BooleanPiece[] = [];
  for (let i = 0; i < paths.length - 1; i++) {
    const clipped = pathIntersect(paths[i], mask);
    if (clipped.commands.length > 0) out.push({ path: clipped, sources: [i] });
  }
  return out;
}
