/**
 * The rules the scene holds a tree write to, as pure functions over node and
 * layer reads. The scene asks them of its own tree; `writtenBy`'s recorder
 * asks them of the tree a batch has staged so far, so the two refuse and
 * cascade alike.
 */

import { refuseNestedPageRun, refusePageRunOrigin, refuseTiltedPage } from '../layers/uprightPages';

export function validatePlacement<TLayer extends string>(
  reads: Pick<RuleReads<TLayer>, 'node' | 'layerIndex'>,
  id: string,
  spec: { layer: TLayer; parent?: string | null; pose: unknown; page?: unknown; pageRun?: unknown },
): ParentMisfit | null {
  if (reads.layerIndex(spec.layer) === undefined) throw new Error(`Scene: unknown layer "${spec.layer}"`);
  refusePageRunOrigin('add', spec.pageRun);
  refuseTiltedPage('add', id, spec.pose, spec);
  const parent = spec.parent ?? null;
  refuseNestedPageRun('add', id, parent, spec.pageRun);
  return parentMisfit(reads, id, spec.layer, parent);
}

/** The node fields the rules read. */
export interface RuleNode<TLayer extends string = string> {
  readonly layer: TLayer;
  readonly parent: string | null;
}

/** What the rules read of a tree. */
export interface RuleReads<TLayer extends string = string> {
  node(id: string): RuleNode<TLayer> | undefined;
  /** The layer's place in the stack, bottom first; `undefined` for a layer the scene does not have. */
  layerIndex(layer: TLayer): number | undefined;
  children(id: string): readonly string[];
}

/** Why a node on `layer` cannot sit under a parent: the parent is not there, would paint above it, is the node, or is
 *  below it. */
export type ParentMisfit = 'missing' | 'sinks' | 'self' | 'descendant';

/** Why node `id`, on `layer`, cannot go under `parent`, or null when it can. A root (`parent` null) always can. */
export function parentMisfit<TLayer extends string>(
  r: Pick<RuleReads<TLayer>, 'node' | 'layerIndex'>,
  id: string,
  layer: TLayer,
  parent: string | null,
): ParentMisfit | null {
  if (parent === null) return null;
  const p = r.node(parent);
  if (p === undefined) return 'missing';
  if ((r.layerIndex(layer) ?? -1) < (r.layerIndex(p.layer) ?? -1)) return 'sinks';
  if (parent === id) return 'self';
  for (let at: string | null = p.parent; at !== null; at = r.node(at)?.parent ?? null) {
    if (at === id) return 'descendant';
  }
  return null;
}

/** Why node `id` cannot be put on `layer`: the scene has no such layer, or the node's parent paints above it. */
export type RelayerMisfit = 'unknown-layer' | 'sinks';

/** Why node `id` cannot be relayered to `layer`, or null when it can. */
export function relayerMisfit<TLayer extends string>(
  r: Pick<RuleReads<TLayer>, 'node' | 'layerIndex'>,
  id: string,
  layer: TLayer,
): RelayerMisfit | null {
  const at = r.layerIndex(layer);
  if (at === undefined) return 'unknown-layer';
  const parent = r.node(id)?.parent ?? null;
  const p = parent === null ? undefined : r.node(parent);
  return p !== undefined && at < (r.layerIndex(p.layer) ?? -1) ? 'sinks' : null;
}

/** `id` and every node under it, preorder: what a relayer of `id` moves. */
export function relayeredSubtree(r: Pick<RuleReads, 'children'>, id: string): string[] {
  const out: string[] = [];
  const walk = (at: string): void => {
    out.push(at);
    for (const child of r.children(at)) walk(child);
  };
  walk(id);
  return out;
}
