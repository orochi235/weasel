import type { Path } from '../path';
import { passStations } from './pathPasses';
import { snipAt, type SnippedPiece } from './snipTracked';

/**
 * Cut the stroke of every path in `paths` wherever another of them crosses
 * it, as `snipPathByPolyline` cuts along one polyline: an open subpath
 * becomes open runs between crossings, and a closed one is opened at them.
 * A path is not cut where it crosses itself, nor where another only touches
 * it. Two that share a stretch cross once, where the first of them leaves it,
 * and only when it leaves on the side it did not come from.
 *
 * Answers one entry per path, in order: its pieces, or `null` when no other
 * path crosses it. Crossings are found on the curves themselves, and every
 * path cut at one ends there at the same point.
 */
export function snipPathsAtCrossings(paths: readonly Path[]): (Path[] | null)[] {
  return snipPathsAtCrossingsTracked(paths).map((pieces) => pieces && pieces.map((piece) => piece.path));
}

/** {@link snipPathsAtCrossings}, each piece with where its points came from. */
export function snipPathsAtCrossingsTracked(paths: readonly Path[]): (SnippedPiece[] | null)[] {
  const stations = passStations(paths);
  return paths.map((path, i) => snipAt(path, (sub) => stations[i]!.get(sub.index) ?? []));
}
