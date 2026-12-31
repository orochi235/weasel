import { transformPath, type Affine, type Path } from '@weasel-js/geom';
import type { PickCandidate, PickQuery } from './pickWalk';
import type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';

/** What {@link reaches} needs from the walk, each memoized per walk there. */
export interface ReachLookups<TPose> {
  /** An ancestor's own clip, or null. */
  clipOf(ancestor: PickCandidate<TPose>): Path | null;
  /** The maps from world into the source frame of each copy `ancestor` draws:
   *  the inverses of its `copiesFromPose`. Empty when it draws none. */
  copiesOf(ancestor: PickCandidate<TPose>): readonly Affine[];
  /** A clip carried from its container's plane into the node's. */
  carry(clip: Path, fromLayer: string | undefined, toLayer: string | undefined): Path;
  /** A copy's map carried from its container's plane into the node's. */
  carryCopy(copy: Affine, fromLayer: string | undefined, toLayer: string | undefined): Affine;
  /** The region every one of `clips` covers. */
  common(clips: readonly Path[]): Path;
}

/** What {@link reaches} answers for a node hit as authored. */
export const AS_AUTHORED: readonly number[] = [];

/**
 * Where `q` lands on `node` anywhere it is painted, or null where it misses: as authored, or in any
 * copy an ancestor draws of it. `parentsOf` answers innermost first. The answer is the pass of each
 * ancestor the hit was painted in, outermost first: 0 as authored, then each copy in the order it is
 * drawn. A node hit in several is hit where it was painted last, so the last copy is tried first.
 *
 * With `standIn` the node is drawn in place of its children, so its own copies are copies of it too;
 * the last pass is then its own.
 *
 * A copy is the clipped content transformed, so the query is carried into the
 * copy's source frame before the copying container's own clip is asked, and
 * every clip below it is asked in that frame too. A query with an extent asks
 * its clips about the node as well, so it asks them all in the innermost
 * frame, where the node is as authored.
 *
 * `parentsOf` is called only when the answer needs it — always when
 * `copying` says some container in the walk draws copies, otherwise only
 * after the node hits as authored.
 */
export function reaches<TPose>(
  node: PickCandidate<TPose>,
  pose: TPose,
  derived: Path | null | undefined,
  inherited: InheritedPaint | undefined,
  q: PickQuery<TPose>,
  parentsOf: (node: PickCandidate<TPose>) => readonly PickCandidate<TPose>[],
  copying: boolean,
  look: ReachLookups<TPose>,
  shapes?: NodeShapes,
  standIn = false,
): readonly number[] | null {
  const parents = copying && q.inCopy !== undefined ? parentsOf(node) : null;
  const copied = parents !== null && ((standIn && look.copiesOf(node).length > 0) || parents.some((a) => look.copiesOf(a).length > 0));
  if (!copied) {
    if (!q.hits(node, pose, derived, inherited, shapes)) return null;
    const all = parents ?? parentsOf(node);
    let clips: Path[] | null = null;
    for (let i = 0; i < all.length; i++) {
      const clip = clipIn(look, all[i]!, node);
      if (clip === null) continue;
      if (!q.clipAdmits(clip, node, pose, derived, shapes, inherited)) return null;
      if (q.intersectClips === true) (clips ??= []).push(clip);
    }
    return clips === null || clips.length < 2 || q.clipAdmits(look.common(clips), node, pose, derived, shapes, inherited) ? AS_AUTHORED : null;
  }

  // `clips` are the clips a query with an extent has met so far, in the frame `query` asks in.
  const outermostFirst = [...parents].reverse();
  if (standIn) outermostFirst.push(node);
  const passes: number[] = outermostFirst.map(() => 0);
  const from = (i: number, query: PickQuery<TPose>, clips: readonly Path[]): boolean => {
    if (i === outermostFirst.length) {
      return query.hits(node, pose, derived, inherited, shapes)
        && clips.every((clip) => query.clipAdmits(clip, node, pose, derived, shapes, inherited))
        && (clips.length < 2 || query.clipAdmits(look.common(clips), node, pose, derived, shapes, inherited));
    }
    const ancestor = outermostFirst[i]!;
    // A node's own clip is its children's, not its paint's.
    const clip = ancestor === node ? null : clipIn(look, ancestor, node);
    const keep = query.intersectClips === true;
    const admits = (asked: PickQuery<TPose>): boolean => clip === null || keep || asked.clipAdmits(clip, node, pose, derived, shapes, inherited);
    const met = keep && clip !== null ? [...clips, clip] : clips;
    const copies = look.copiesOf(ancestor);
    for (let k = copies.length - 1; k >= 0; k--) {
      const m = look.carryCopy(copies[k]!, ancestor.layer, node.layer);
      const inCopy = query.inCopy?.(m);
      if (inCopy === undefined || !admits(inCopy)) continue;
      // The clips above the copy are in the frame it is drawn into; the query has moved to its source.
      const carried = keep ? clips.map((c) => transformPath(c, m)) : clips;
      passes[i] = k + 1;
      if (from(i + 1, inCopy, keep && clip !== null ? [...carried, clip] : carried)) return true;
    }
    passes[i] = 0;
    return admits(query) && from(i + 1, query, met);
  };
  return from(0, q, []) ? passes : null;
}

/** `ancestor`'s clip carried into `node`'s plane, or null when it clips nothing. */
function clipIn<TPose>(look: ReachLookups<TPose>, ancestor: PickCandidate<TPose>, node: PickCandidate<TPose>): Path | null {
  const clip = look.clipOf(ancestor);
  return clip === null ? null : look.carry(clip, ancestor.layer, node.layer);
}
