import { locateAnchor, type AnchorSet } from './anchorEdits';
import type { PenAnchor } from './anchors';
import { spanSimplifier, simplifySubpath, type SimplifyPathOptions } from './simplifyPath';

/**
 * Simplify only where `flatIndexes` say: each unbroken run of those anchors
 * along a subpath is refitted as one span by the fitter {@link simplifyPath}
 * uses (`simplifySpan`), so only anchors the shape does not need, within
 * `tolerance`, go. A run's first and last anchors stay, and every anchor
 * outside a run is left as it was. A closed subpath named whole is simplified
 * whole. Answers whether any anchor went; a run the fit cannot thin is left
 * untouched.
 */
export function simplifyAnchorsAt(
  set: AnchorSet,
  flatIndexes: Iterable<number>,
  tolerance: number,
  opts: SimplifyPathOptions = {},
): boolean {
  const bySub = new Map<number, Set<number>>();
  for (const flat of flatIndexes) {
    const loc = locateAnchor(set, flat);
    if (!loc) continue;
    const named = bySub.get(loc.sub) ?? new Set<number>();
    named.add(loc.idx);
    bySub.set(loc.sub, named);
  }
  let changed = false;
  for (const [s, named] of bySub) {
    const sub = set.anchors[s];
    const closed = set.closed[s];
    if (closed && named.size === sub.length) {
      const next = simplifySubpath(sub, true, tolerance, opts);
      if (next.length < sub.length) { set.anchors[s] = next; changed = true; }
      continue;
    }
    // Start a closed subpath on an anchor outside every run, so none wraps.
    const shift = closed ? [...sub.keys()].find((i) => !named.has(i))! : 0;
    const order = closed ? [...sub.slice(shift), ...sub.slice(0, shift)] : sub;
    const inRun = (i: number) => named.has((i + shift) % sub.length);
    const out = order.slice();
    // Where the subpath's own first anchor sits in `out`, so it can start there again.
    let head = closed ? (sub.length - shift) % sub.length : 0;
    let thinned = false;
    // `order` stays as it is while the runs splice `out`, so every run shares one reading of it.
    const refitSpan = spanSimplifier(order, closed, tolerance, opts);
    // Back to front, so a splice leaves the runs before it where they were.
    for (let end = order.length - 1; end >= 0; end--) {
      if (!inRun(end)) continue;
      let start = end;
      while (start > 0 && inRun(start - 1)) start--;
      if (end - start >= 2) {
        const refit = refitSpan(start, end);
        if (refit.length < end - start + 1) {
          out.splice(start, end - start + 1, ...refit);
          if (head > end) head -= end - start + 1 - refit.length;
          else if (head > start) head = start + seamIn(refit, order[head]);
          thinned = true;
        }
      }
      end = start;
    }
    if (thinned) { set.anchors[s] = [...out.slice(head), ...out.slice(0, head)]; changed = true; }
  }
  return changed;
}

/** Where in `refit` a closed subpath's first anchor, `seam`, now sits: on itself
 *  where the refit kept it, as it keeps a corner in place, else on the refit's last anchor. */
function seamIn(refit: readonly PenAnchor[], seam: PenAnchor): number {
  const kept = refit.findIndex((p) => p.x === seam.x && p.y === seam.y);
  return kept >= 0 ? kept : refit.length - 1;
}
