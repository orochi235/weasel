/** What a redraw of a plot shows of the marks its root already has, matched by key. */
import type { AnyScene, NodeId, ProposedNode } from '@weasel-js/core';
import type { PlotMarkData } from '../marks/types';
import { type markSpecs, plotMarkBlockStart, plotMarkKeyOf, plotMarkOf, type PlotSceneData, type PlotSpec } from '../plotScene';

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

/** What `redrawn`, root `rootId`'s marks as {@link markSpecs} names them, shows of the marks the root has. */
export function redrawnMarks(scene: AnyScene, rootId: string, redrawn: readonly PlotSpec<string>[]): RedrawnMarks {
  const rankOf = new Map(redrawn.map((spec, i) => [(spec.data as PlotMarkData).plotMark.key, i]));
  const children = scene.childrenOf(rootId as NodeId);
  const marks = new Map<string, NonNullable<ReturnType<typeof plotMarkOf>>>();
  for (const id of children) {
    const mark = plotMarkOf(scene.get(id));
    if (mark !== null) marks.set(id, mark);
  }
  const start = plotMarkBlockStart(children, new Set(marks.keys()));
  const candidates = new Map<string, number>();
  for (const id of children.slice(start)) {
    if (!marks.has(id)) break;
    const rank = rankOf.get(plotMarkKeyOf(scene.get(id)) ?? undefined);
    if (rank !== undefined) candidates.set(id, rank);
  }

  const shown = new Map<string, PlotSpec<string>>();
  const dropped = new Map<string, PlotSceneData>();
  const atRank = new Map<number, string>();
  const kept = orderedSurvivors(candidates);
  for (const [id, mark] of marks) {
    if (kept.has(id)) {
      const rank = candidates.get(id)!;
      shown.set(id, redrawn[rank]!);
      atRank.set(rank, id);
    } else {
      dropped.set(id, { plotMark: mark });
    }
  }
  return { shown, dropped, added: addedMarks(scene, children, start, redrawn, atRank) };
}

function addedMarks(
  scene: AnyScene, children: readonly string[], start: number, redrawn: readonly PlotSpec<string>[],
  atRank: ReadonlyMap<number, string>,
): ProposedNode[] {
  const slots = new Map(children.map((id, i) => [id, i]));
  const reserved = new Set(redrawn.map((spec) => spec.id! as string));
  const added: ProposedNode[] = [];
  let slot = start;
  redrawn.forEach((spec, rank) => {
    const kept = atRank.get(rank);
    if (kept !== undefined) {
      slot = slots.get(kept)! + 1;
      return;
    }
    let id: string = spec.id!;
    if (scene.get(id as NodeId) !== undefined) {
      do { id += '/preview'; } while (scene.get(id as NodeId) !== undefined || reserved.has(id));
      reserved.add(id);
    }
    added.push({ ...spec, id, index: slot + added.length });
  });
  return added;
}
