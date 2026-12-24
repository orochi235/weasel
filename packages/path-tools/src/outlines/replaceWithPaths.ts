import { boundsOfPath } from '@weasel-js/geom';
import {
  type AnyNode, dispatchApplyBatch, locateChild, type NodeId, NodeOutlineError, type Op, type PaintedPath, unionBounds,
} from '@weasel-js/core';
import type { CreateOutlinesAdapter, OutlinePathSpec } from './createOutlines';
import * as coreOps from '@weasel-js/core/ops';
import { ActionDisabledReason } from '@weasel-js/routing';
import { type MadeNodes, planReplace, replaceOps, type ReplacePlan, type StandIn } from '../shared/replaceNodes';

type Converted = { id: NodeId; paths: readonly PaintedPath[] };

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

/**
 * Replace each node in `converted`, all of which `plan` lets go, with its
 * `paths`, back to front, as one batch under `label`: in the node's own slot,
 * inside a container when it has several paths and the adapter mints one. The
 * rest of `sel` stays selected. Answers what took each node's place at its level.
 */
export function replaceWithPaths(
  adapter: CreateOutlinesAdapter,
  sel: readonly NodeId[],
  converted: readonly Converted[],
  plan: ReplacePlan,
  label: string,
): Map<NodeId, string[]> {
  const made = new Map(converted.map((c) => [c.id, madeFor(adapter, c, adapter.getParent(c.id))]));
  const replaced = new Map([...made].map(([id, { nodes }]) => [id, nodes.map((n) => n.id as string)]));
  const scene = adapter.getScene?.();
  const ops = scene ? replaceOps(scene, plan, made, label) : bareReplaceOps(adapter, converted, made);
  ops.push(coreOps.setSelection({
    from: [...sel],
    to: sel.flatMap((id) => (replaced.get(id) ?? [id]) as NodeId[]),
  }));
  dispatchApplyBatch(adapter, ops, label);
  return replaced;
}

function specOf(p: PaintedPath, parent: string | null): OutlinePathSpec {
  return p.stroke !== undefined ? { fill: p.fill, stroke: p.stroke, parent } : { fill: p.fill, parent };
}
