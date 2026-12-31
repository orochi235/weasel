/** What a redraw of a plot shows of the marks its root already has, matched by key. */
import type { AnyScene } from '@weasel-js/core';
import type { NodeId, ProposedNode } from '@weasel-js/routing';
import type { PlotMarkData } from '../marks/types';
import {
  freePlotId, plotMarkKeyOf, plotMarkOf, plotRedrawOrder, type PlotChildSlot, type PlotSceneData, type PlotSpec,
} from '../plotScene';

/** What a redraw shows of root `rootId`'s marks, by the scene's ids. */
export interface RedrawnMarks {
  /** Each mark the redraw draws, matched by its key, so it holds whatever ids the marks have. */
  shown: Map<string, PlotSpec<string>>;
  /** Each original mark the redraw hides, as data that paints nothing. */
  dropped: Map<string, PlotSceneData>;
  /** Each mark the preview inserts, in its place among the root's children, for a preview's `previewAdds`. */
  added: ProposedNode[];
}

/** The longest ordered subset of surviving marks, by their committed positions. */
function orderedSurvivors(candidates: ReadonlyMap<string, number>): Set<string> {
  const tails: { id: string; rank: number }[] = [];
  const predecessors = new Map<string, string>();
  for (const [id, rank] of candidates) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (tails[mid]!.rank < rank) lo = mid + 1;
      else hi = mid;
    }
    const prev = tails[lo - 1]?.id;
    if (prev !== undefined) predecessors.set(id, prev);
    tails[lo] = { id, rank };
  }
  const kept = new Set<string>();
  for (let id = tails.at(-1)?.id; id !== undefined; id = predecessors.get(id)) kept.add(id);
  return kept;
}

/** What `redrawn`, root `rootId`'s marks as `markSpecs` names them, shows of the marks the root has, ordered as the
 *  commit will order them ({@link plotRedrawOrder}). A preview cannot move a node, so a surviving mark is shown in place
 *  only where that order leaves it, among the children that are no mark and the other marks shown; the rest are dropped
 *  and drawn again where the order puts them. */
export function redrawnMarks(scene: AnyScene, rootId: string, redrawn: readonly PlotSpec<string>[]): RedrawnMarks {
  const keys = redrawn.map((spec) => (spec.data as PlotMarkData).plotMark.key!);
  const order = plotRedrawOrder(scene, rootId, keys);
  const children = scene.childrenOf(rootId as NodeId);
  const marks = new Map<string, NonNullable<ReturnType<typeof plotMarkOf>>>();
  const oldByKey = new Map<string, string>();
  for (const id of children) {
    const node = scene.get(id);
    const mark = plotMarkOf(node);
    if (mark === null) continue;
    marks.set(id, mark);
    const key = plotMarkKeyOf(node);
    if (key !== null && !oldByKey.has(key)) oldByKey.set(key, id);
  }
  // Where each child that stays, and each old mark that could, falls in the commit's order.
  const rankOf = new Map<string, number>();
  order.forEach((slot, rank) => {
    const id = 'child' in slot ? slot.child : oldByKey.get(keys[slot.mark]!);
    if (id !== undefined) rankOf.set(id, rank);
  });
  // A mark stays in place only between the children around it that are no mark, as the order has them.
  const candidates = new Map<string, number>();
  const above = new Map<string, number>();
  let floor = -1;
  for (const id of children) {
    if (!marks.has(id)) floor = rankOf.get(id) ?? floor;
    else above.set(id, floor);
  }
  let ceiling = Number.POSITIVE_INFINITY;
  for (let i = children.length - 1; i >= 0; i--) {
    const id = children[i]!;
    if (!marks.has(id)) { ceiling = rankOf.get(id) ?? ceiling; continue; }
    const rank = rankOf.get(id);
    if (rank !== undefined && rank > above.get(id)! && rank < ceiling) candidates.set(id, rank);
  }
  const inOrder = new Map<string, number>(children.filter((id) => candidates.has(id)).map((id) => [id, candidates.get(id)!]));

  const shown = new Map<string, PlotSpec<string>>();
  const dropped = new Map<string, PlotSceneData>();
  const keptAt = new Map<number, string>();
  const kept = orderedSurvivors(inOrder);
  for (const [id, mark] of marks) {
    if (kept.has(id)) {
      const rank = inOrder.get(id)!;
      const slot = order[rank] as { mark: number };
      shown.set(id, redrawn[slot.mark]!);
      keptAt.set(rank, id);
    } else {
      dropped.set(id, { plotMark: mark });
    }
  }
  return { shown, dropped, added: addedMarks(scene, children, order, redrawn, keptAt) };
}

/** The marks the preview inserts: each in `order` that no kept mark shows, placed after whatever before it in the order
 *  is already among the root's children, under its own id or a free one. */
function addedMarks(
  scene: AnyScene, children: readonly string[], order: readonly PlotChildSlot[], redrawn: readonly PlotSpec<string>[],
  keptAt: ReadonlyMap<number, string>,
): ProposedNode[] {
  const slots = new Map(children.map((id, i) => [id, i]));
  const reserved = new Set(redrawn.map((spec) => spec.id! as string));
  const added: ProposedNode[] = [];
  let slot = 0;
  order.forEach((entry, rank) => {
    const present = 'child' in entry ? entry.child : keptAt.get(rank);
    if (present !== undefined) {
      slot = slots.get(present)! + 1;
      return;
    }
    const spec = redrawn[(entry as { mark: number }).mark]!;
    let id: string = spec.id!;
    if (scene.get(id as NodeId) !== undefined) {
      id = freePlotId(id, (c) => scene.get(c as NodeId) !== undefined || reserved.has(c));
      reserved.add(id);
    }
    added.push({ ...spec, id, index: slot + added.length });
  });
  return added;
}
