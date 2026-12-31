import { boundsOfPath } from '@weasel-js/geom';
import {
  type AnyNode, dispatchApplyBatch, locateChild, NodeOutlineError, type PaintedPath, unionBounds,
} from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { CreateOutlinesAdapter, OutlinePathSpec } from './createOutlines';
import * as coreOps from '@weasel-js/core/ops';
import { ActionDisabledReason, type NodeId } from '@weasel-js/routing';
import { type MadeNodes, planReplace, replaceOps, type ReplacePlan, type StandIn } from '../shared/replaceNodes';

/** A path a conversion makes, with the per-anchor fill colors it keeps where it is the source's own. */
type ConvertedPath = PaintedPath & Pick<OutlinePathSpec, 'vertexColors'>;

type Converted = { id: NodeId; paths: readonly ConvertedPath[] };

/** Which of `sources`, each becoming `count()` paths, can be replaced: all of them on an adapter with no scene. */
export function planOutlines(
  adapter: CreateOutlinesAdapter, sources: readonly { id: NodeId; count(): number }[],
): ReplacePlan {
  const scene = adapter.getScene?.();
  if (!scene) {
    return {
      going: new Set(sources.map((s) => s.id)), taken: [], reason: sources.length > 0 ? null : ActionDisabledReason.NotApplicable,
    };
  }
  const standIn = (count: () => number): StandIn => {
    try {
      return count() === 1 ? 'path' : adapter.createContainerNode ? 'container' : 'none';
    } catch (err) {
      // Not built yet: the run waits for it, and then answers for what it finds.
      if (err instanceof NodeOutlineError) return 'path';
      throw err;
    }
  };
  return planReplace(scene, sources.map(({ id, count }) => ({ id, standIn: () => standIn(count) })));
}

/** What takes the place of node `id` under `parent`: its one path, or a container of its several where the adapter
 *  mints one. */
function madeFor(adapter: CreateOutlinesAdapter, { id, paths }: Converted, parent: string | null): MadeNodes {
  const container = paths.length > 1
    ? adapter.createContainerNode?.(id, { parent, bounds: unionBounds(paths.map((p) => boundsOfPath(p.path)))! })
    : undefined;
  const created = paths.map((p) => adapter.createPathNode(p.path, id, specOf(p, container ? container.id : parent))) as AnyNode[];
  return container ? { nodes: [container as AnyNode], parts: created } : { nodes: created };
}

/** The ops replacing `converted` on an adapter with no scene to read. */
function bareReplaceOps(adapter: CreateOutlinesAdapter, converted: readonly Converted[], made: ReadonlyMap<NodeId, MadeNodes>): Op[] {
  // Replacements in the same parent are inserted top slot first, so an
  // earlier one widening the sibling list cannot shift a later one's index.
  const order = converted
    .map(({ id }) => ({ id, index: locateChild(adapter, id)?.index ?? -1 }))
    .sort((a, b) => b.index - a.index);
  return order.flatMap(({ id, index }) => {
    const { nodes, parts = [] } = made.get(id)!;
    return [
      coreOps.delete({ node: adapter.getNode(id) ?? { id }, index }),
      ...nodes.map((node, i) => coreOps.insert(index >= 0 ? { node, index: index + i } : { node })),
      ...parts.map((node) => coreOps.insert({ node })),
    ];
  });
}

/** What a conversion through {@link convertToPaths} answers, `R` naming one with nothing to convert. */
type Conversion<R extends string> =
  | { kind: 'applied'; resultIds: string[] }
  | { kind: 'noop'; reason: R | 'held' | 'refused' }
  | { kind: 'failed'; reason: 'outlines'; error: NodeOutlineError };

/**
 * Convert each node among `ids`, the selection when not given, that `pathsOf` answers paths for to those paths, back
 * to front, as one batch under `label`. All or nothing: an outline that cannot be built leaves the scene untouched.
 */
export function convertToPaths<R extends string>(
  adapter: CreateOutlinesAdapter,
  ids: readonly NodeId[] | undefined,
  label: string,
  none: R,
  pathsOf: (id: NodeId) => readonly ConvertedPath[] | null | undefined,
): Conversion<R> {
  const sel = [...new Set(adapter.getSelection() as readonly NodeId[])];
  const converted: Converted[] = [];
  try {
    for (const id of new Set(ids ?? sel)) {
      const paths = pathsOf(id);
      if (paths) converted.push({ id, paths });
    }
  } catch (err) {
    if (err instanceof NodeOutlineError) return { kind: 'failed', reason: 'outlines', error: err };
    throw err;
  }
  if (converted.length === 0) return { kind: 'noop', reason: none };
  const plan = planOutlines(adapter, converted.map(({ id, paths }) => ({ id, count: () => paths.length })));
  const free = converted.filter((c) => plan.going.has(c.id));
  if (free.length === 0) return { kind: 'noop', reason: 'held' };
  const replaced = replaceWithPaths(adapter, sel, free, plan, label);
  return replaced
    ? { kind: 'applied', resultIds: free.flatMap((c) => replaced.get(c.id)!) }
    : { kind: 'noop', reason: 'refused' };
}

/**
 * Replace each node in `converted`, all of which `plan` lets go, with its
 * `paths`, back to front, as one batch under `label`: in the node's own slot,
 * inside a container when it has several paths and the adapter mints one. The
 * rest of `sel` stays selected. Answers what took each node's place at its level.
 */
function replaceWithPaths(
  adapter: CreateOutlinesAdapter,
  sel: readonly NodeId[],
  converted: readonly Converted[],
  plan: ReplacePlan,
  label: string,
): Map<NodeId, string[]> | null {
  const made = new Map(converted.map((c) => [c.id, madeFor(adapter, c, adapter.getParent(c.id))]));
  const replaced = new Map([...made].map(([id, { nodes }]) => [id, nodes.map((n) => n.id as string)]));
  const scene = adapter.getScene?.();
  const ops = scene ? replaceOps(scene, plan, made, label) : bareReplaceOps(adapter, converted, made);
  ops.push(coreOps.setSelection({
    from: [...sel],
    to: sel.flatMap((id) => (replaced.get(id) ?? [id]) as NodeId[]),
  }));
  return dispatchApplyBatch(adapter, ops, label) ? replaced : null;
}

function specOf(p: ConvertedPath, parent: string | null): OutlinePathSpec {
  const colors = p.vertexColors ? { vertexColors: p.vertexColors } : {};
  return p.stroke !== undefined ? { fill: p.fill, stroke: p.stroke, parent, ...colors } : { fill: p.fill, parent, ...colors };
}
