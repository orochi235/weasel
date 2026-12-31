/**
 * Deleting a chart's marks. A mark is compiled from its root's spec, so
 * deleting one takes what it stands for out of the spec, and one that stands
 * for nothing the spec can lose, an axis's line or a tick, stays.
 */
import type { AnyScene, RectPose, Scene } from '@weasel-js/core';
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { commitDeleteToScene } from '@weasel-js/editing';
import { withTitle } from '../chartTitle';
import type { PlotDatum } from '../marks/types';
import type { PlotMeasure } from '../measure';
import type { PlotData } from '../plotData';
import { plotMarkOf, plotRootOf, replacePlotData } from '../plotScene';
import type { PlotEdit } from './dragAction';
import { plotEditorOf, type PlotRemoval } from './editors';

/** What deleting a mark of `datum` takes out of `data`: the title for its own mark, else what the kind answers. */
function removalOf(data: PlotData, datum: PlotDatum | undefined): PlotRemoval<PlotData> | null {
  if (datum === undefined) return null;
  if (datum.edit === 'title') return { list: 'title', at: [], without: (d) => withTitle(d, '') };
  return plotEditorOf(data)?.remove?.(data, datum) ?? null;
}

/** Later places before earlier ones and what a row holds before the row, so no removal shifts another still to come;
 *  one naming its item rather than its place comes last. */
function lastPlaceFirst(a: PlotRemoval<PlotData>, b: PlotRemoval<PlotData>): number {
  for (let i = 0; i < Math.max(a.at.length, b.at.length); i++) {
    const by = (b.at[i] ?? -1) - (a.at[i] ?? -1);
    if (by !== 0) return by;
  }
  return 0;
}

/** `data` without anything `datums` stand for, each read against `data` as it is and taken out once. */
function without(data: PlotData, datums: readonly (PlotDatum | undefined)[]): PlotData {
  const removals = new Map<string, PlotRemoval<PlotData>>();
  for (const datum of datums) {
    const removal = removalOf(data, datum);
    if (removal !== null) removals.set(JSON.stringify([removal.list, removal.at, removal.name]), removal);
  }
  return [...removals.values()].sort(lastPlaceFirst).reduce((d, r) => r.without(d), data);
}

/**
 * `ids` split into the spec edits deleting them makes, one per chart, and the
 * ids that are no chart's mark. A mark standing for nothing removable makes
 * no edit and is in neither, and so is one under a root `ids` deletes whole.
 */
export function plotDeletes(scene: AnyScene, ids: readonly string[]): { edits: PlotEdit[]; rest: string[] } {
  const deleted = new Set(ids);
  const goesWithParent = (id: NodeId): boolean => {
    for (let at = scene.get(id)?.parent; at != null; at = scene.get(at)?.parent) if (deleted.has(at)) return true;
    return false;
  };
  const byRoot = new Map<string, (PlotDatum | undefined)[]>();
  const rest: string[] = [];
  for (const id of ids) {
    const node = scene.get(id as NodeId);
    const mark = plotMarkOf(node);
    const root = node?.parent ?? null;
    if (mark === null || root === null || plotRootOf(scene.get(root)) === null) {
      rest.push(id);
      continue;
    }
    if (!goesWithParent(id as NodeId)) byRoot.set(root, [...byRoot.get(root) ?? [], mark.datum]);
  }
  const edits = [...byRoot].flatMap(([rootId, datums]) => {
    const { data } = plotRootOf(scene.get(rootId as NodeId))!;
    const next = without(data, datums);
    return next === data ? [] : [{ rootId, data: next }];
  });
  return { edits, rest };
}

/**
 * Deletes `ids` as Delete does, a chart's marks taken out of its spec
 * ({@link plotDeletes}), all as one undo entry, and empties the selection.
 * Pass it as `createDeleteAction`'s `commit`. `measure` is the one the charts
 * were compiled with.
 */
export function commitPlotDelete(ids: readonly NodeId[], deps: ActionDeps, measure?: PlotMeasure): void {
  const scene = deps.scene as AnyScene | undefined;
  if (scene === undefined) return;
  scene.batch('Delete', () => {
    const { edits, rest } = plotDeletes(scene, ids);
    for (const { rootId, data } of edits) {
      replacePlotData(scene as Scene<unknown, string, RectPose>, rootId, data, { label: 'Delete', ...(measure ? { measure } : {}) });
    }
    commitDeleteToScene(rest as NodeId[], deps);
  });
}
