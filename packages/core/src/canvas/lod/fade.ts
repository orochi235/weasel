/**
 * A change of rung drawn over several frames. The new drawing fades in over the old, then the old fades out from under
 * it, so between two opaque drawings nothing behind them shows through on the way, and no buffer is needed to mix them.
 */
import type { View } from 'core/viewport/view';
import type { LodPick } from './lodState';
import type { DrawCommand } from '@weasel-js/renderer';
import { overChildren, splitOverChildren } from '../sceneSlot/overChildren';

/** How strongly the old drawing and the new one show `t` of the way through a change. With nothing on one side, the other
 *  fades straight in or out. */
export function fadeShares(fromNothing: boolean, toNothing: boolean, t: number): { old: number; fresh: number } {
  if (fromNothing) return { old: 0, fresh: toNothing ? 0 : t };
  if (toNothing) return { old: 1 - t, fresh: 0 };
  return { old: Math.min(1, 2 - 2 * t), fresh: Math.min(1, 2 * t) };
}

function faded(commands: DrawCommand[], alpha: number): DrawCommand[] {
  if (alpha <= 0 || commands.length === 0) return [];
  return alpha >= 1 ? commands : [{ kind: 'group', alpha, children: commands }];
}

/** Two paints of one node `t` of the way from `from` to `to`, each keeping what it draws over the node's children there:
 *  `to` over `from`, or under it where `oldOnTop` says a change turned back. */
function crossFaded(
  from: DrawCommand[], to: DrawCommand[], { old, fresh }: ReturnType<typeof fadeShares>, oldOnTop: boolean,
): DrawCommand[] {
  const [a, b] = [splitOverChildren(from), splitOverChildren(to)];
  const [under, top] = oldOnTop ? [[b, fresh], [a, old]] as const : [[a, old], [b, fresh]] as const;
  const over = [...faded(under[0].over, under[1]), ...faded(top[0].over, top[1])];
  return [...faded(under[0].under, under[1]), ...faded(top[0].under, top[1]), ...(over.length > 0 ? [overChildren(over)] : [])];
}

/** Paint one node at its current rung, blending with the retiring rung during a fade. */
export function paintAtRung<TNode, TPose>(
  drawOne: (node: TNode, pose: TPose, view: View, rung?: string) => DrawCommand[],
  node: TNode, pose: TPose, view: View, pick: LodPick | null,
): DrawCommand[] {
  const gone = pick?.rung === 'none';
  const to = gone ? [] : drawOne(node, pose, view, pick?.rung);
  if (pick?.fade === undefined) return to;
  const { from, t, oldOnTop = false } = pick.fade;
  const wasGone = from.rung === 'none';
  const old = wasGone ? [] : drawOne(node, pose, view, from.rung);
  return crossFaded(old, to, fadeShares(wasGone, gone, t), oldOnTop);
}

/** Put what `draw` pushes into each of `buckets` in one group at `alpha`; at nothing, it is not drawn. */
export function underAlpha(buckets: ReadonlyMap<string, DrawCommand[]>, alpha: number, draw: () => void): void {
  if (alpha <= 0) return;
  if (alpha >= 1) {
    draw();
    return;
  }
  const from = [...buckets.values()].map((bucket) => bucket.length);
  draw();
  let i = 0;
  for (const bucket of buckets.values()) {
    const drawn = bucket.splice(from[i++]!);
    if (drawn.length > 0) bucket.push({ kind: 'group', alpha, children: drawn });
  }
}

/** A node whose change of rung adds or removes what it holds: both drawings, the new over the old, or the old over the new
 *  after a change turned back. The new one is what is hit already, so the old carries `pickId`, the node's own,
 *  throughout, or none where the node is going; drawn on top, it carries none either, so it hides none of the new
 *  drawing's ids. `visit` draws the node at a rung, its pixels named by what it is handed or, for undefined, as they would be. */
export function pushFading(
  buckets: ReadonlyMap<string, DrawCommand[]>, to: LodPick, { from, t, oldOnTop }: NonNullable<LodPick['fade']>, pickId: number | null | undefined,
  visit: (pickId: number | null | undefined, at: LodPick, outgoing: boolean) => void,
): void {
  const gone = to.rung === 'none';
  const { old, fresh } = fadeShares(from.rung === 'none', gone, t);
  const drawOld = () => underAlpha(buckets, old, () => visit(gone || oldOnTop ? null : pickId ?? null, from, true));
  const drawNew = () => underAlpha(buckets, fresh, () => visit(undefined, { rung: to.rung, skip: to.skip, ...(to.keeps ? { keeps: to.keeps } : {}) }, false));
  if (oldOnTop) { drawNew(); drawOld(); }
  else { drawOld(); drawNew(); }
}
