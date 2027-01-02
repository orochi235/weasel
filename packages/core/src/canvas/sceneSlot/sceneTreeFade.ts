import type { View } from 'core/viewport/view';
import type { WorldFrame } from 'core/scene/posing/composeFrame';
import type { DrawnParts } from 'core/scene/nodeFields/drawnParts';
import type { ChainEntry } from './sceneTreePaint';
import type { DrawCommand } from '@weasel-js/renderer';
import type { LodPick } from '../lod/lodState';
import { fadeShares, startAlpha } from '../lod/fade';

export interface FadeNode<TNode, TPose> {
  id: string;
  node: TNode;
  pose: TPose;
  drawn: TPose;
  view: View;
  clips: readonly ChainEntry[];
  frame: WorldFrame<TPose> | null;
  copied: boolean;
  outgoing: boolean;
  inherited: number | null | undefined;
  pickId: number | undefined;
  own: DrawnParts;
  bucket: DrawCommand[] | undefined;
}

type Enqueue = { push(step: () => void): number };

interface FadePaint {
  children(at: LodPick): readonly string[];
  side(at: LodPick, children: readonly string[], retiring: boolean, id: number | null | undefined): (() => void) | undefined;
  shared(children: readonly string[]): void;
}

const NONE: readonly string[] = [];

function splitChildren(old: readonly string[], fresh: readonly string[]) {
  if (old.length === 0 || fresh.length === 0) return { old, fresh, shared: NONE };
  if (old === fresh) return { old: NONE, fresh: NONE, shared: fresh };
  const oldIds = new Set(old);
  const shared = fresh.filter((id) => oldIds.has(id));
  if (shared.length === 0) return { old, fresh, shared };
  const common = new Set(shared);
  return { old: old.filter((id) => !common.has(id)), fresh: fresh.filter((id) => !common.has(id)), shared };
}

/** Draw each side's own representation, then the shared children, then the two over-children paints. */
export function queueTreeFade(
  pending: Enqueue, buckets: ReadonlyMap<string, DrawCommand[]>, to: LodPick,
  { from, t, oldOnTop }: NonNullable<LodPick['fade']>, pickId: number | undefined, paint: FadePaint,
): void {
  const gone = to.rung === 'none';
  const { old, fresh } = fadeShares(from.rung === 'none', gone, t);
  const children = splitChildren(old > 0 ? paint.children(from) : NONE, fresh > 0 ? paint.children(to) : NONE);
  const finalPaint: { alpha: number; draw: () => void }[] = [];
  pending.push(() => {
    for (const { alpha, draw } of finalPaint) {
      const finish = alpha < 1 ? startAlpha(buckets, alpha) : undefined;
      draw();
      finish?.();
    }
  });
  if (children.shared.length > 0) pending.push(() => paint.shared(children.shared));

  const enqueue = (alpha: number, at: LodPick, ids: readonly string[], retiring: boolean, id?: number | null) => {
    if (alpha <= 0) return;
    pending.push(() => {
      if (alpha < 1) pending.push(startAlpha(buckets, alpha));
      const draw = paint.side(at, ids, retiring, id);
      if (draw) finalPaint.push({ alpha, draw });
    });
  };
  const previous = () => enqueue(old, from, children.old, true, gone || oldOnTop ? null : pickId ?? null);
  const current = () => enqueue(fresh, to, children.fresh, false);
  if (oldOnTop) { previous(); current(); }
  else { current(); previous(); }
}
