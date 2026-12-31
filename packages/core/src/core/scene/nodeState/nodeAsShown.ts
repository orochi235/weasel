/**
 * `nodeAsShown` — a node with the data and the `hidden` flag its override shows it with.
 *
 * The one read of `PoseOverride.data` and `PoseOverride.hidden`. Painting, picking, drawn bounds and the
 * effective reading of a derivation go through it; the document reading
 * (`documentOf`), history and `scene.get` never do.
 */
import { getOwn } from '@weasel-js/registry';
import { isDocument } from '../saving/documentOf';
import type { GatedNode, GateSource } from './nodeGates';
import type { NodeId } from '@weasel-js/routing';

/** What `nodeAsShown` reads of the overrides: a `Scene`'s satisfy it. */
export interface ShownDataSource {
  read(id: NodeId): { data?(stored: never): unknown; hidden?: boolean } | undefined;
}

/** Marks a node that is already as shown, holding the node it was made from.
 *  An own enumerable key, so a spread of the node (`{ ...node, pose }`) carries
 *  it: applying an override to a copy of a shown node is a no-op, and
 *  {@link nodeAsStored} undoes one, however the copy was made. */
const SHOWN: unique symbol = Symbol('weasel.shownData');

/** The node a shown one was made from, or `undefined` for one not marked. */
function shownFrom(node: object): { data?: unknown; hidden?: boolean } | undefined {
  return Object.hasOwn(node, SHOWN) ? (node as { [SHOWN]: { data?: unknown; hidden?: boolean } })[SHOWN] : undefined;
}

interface Held {
  stored: unknown;
  data: ((stored: never) => unknown) | undefined;
  hidden: boolean | undefined;
  shown: object;
}

/** Per stored node, the last shown copy and what it was made from: keeping it
 *  is what lets a memo keyed on the node, or on its data, hit frame to frame
 *  while neither changes. */
const shownCopies = new WeakMap<object, Held>();

/**
 * `node` with its `data` replaced by what its override's `data` answers from
 * it, and its `hidden` by the override's, or `node` itself when nothing
 * overrides either or it is already as shown. The same object while the stored
 * node, its data, and what the override says are unchanged. Under a `documentOf`
 * view's overrides, which show nothing, a node already shown is answered as
 * {@link nodeAsStored} has it.
 */
export function nodeAsShown<TNode extends { id: NodeId; data?: unknown; hidden?: boolean }>(
  overrides: ShownDataSource,
  node: TNode,
): TNode {
  if (Object.hasOwn(node, SHOWN)) return isDocument({ overrides }) ? nodeAsStored(node) : node;
  const over = overrides.read(node.id);
  if (over === undefined) return node;
  const { data } = over;
  const hidden = over.hidden === (node.hidden === true) ? undefined : over.hidden;
  if (data === undefined && hidden === undefined) return node;
  const held = shownCopies.get(node);
  if (held !== undefined && held.data === data && held.hidden === hidden && held.stored === node.data
    && sameBesideShown(node, held.shown, hidden !== undefined)) {
    return held.shown as TNode;
  }
  // Marked with `node` itself, not the copy carrying the overridden flag, so that nodeAsStored answers the stored node.
  const shown = { ...node, ...(hidden === undefined ? {} : { hidden }), data: data === undefined ? node.data : data(node.data as never), [SHOWN]: node };
  shownCopies.set(node, { stored: node.data, data, hidden, shown });
  return shown;
}

/**
 * `node` with the data and `hidden` its document stores: the inverse of {@link nodeAsShown},
 * for a document reading handed a node already shown. A copy keeps the rest of
 * what it holds, its pose included. `node` itself when it is not shown,
 * and the stored node when nothing but the data and the flag differs from it.
 */
export function nodeAsStored<TNode extends { data?: unknown; hidden?: boolean }>(node: TNode): TNode {
  const stored = shownFrom(node);
  if (stored === undefined) return node;
  if (sameBesideShown(stored, node, true)) return stored as TNode;
  const copy = { ...node, data: stored.data };
  if (Object.hasOwn(stored, 'hidden')) copy.hidden = stored.hidden;
  else delete copy.hidden;
  delete (copy as { [SHOWN]?: unknown })[SHOWN];
  return copy;
}

/** Whether `shown` still copies every field of `node` but `data`, and `hidden` where it is overridden: the scene
 *  writes `pose`, `hidden` and `locked` onto the stored node in place. */
function sameBesideShown(node: object, shown: object, ownHidden: boolean): boolean {
  const a = node as Record<string, unknown>;
  const b = shown as Record<string, unknown>;
  const given = (key: string) => key === 'data' || (ownHidden && key === 'hidden');
  for (const key in a) if (!given(key) && a[key] !== getOwn(b, key)) return false;
  for (const key in b) if (!given(key) && !Object.hasOwn(a, key)) return false;
  return true;
}

/** `node` showing `data`, marked so that no override applies to it again: for
 *  a reader that already holds the data to show, such as a gesture's ghost. */
export function withShownData<TNode extends object>(node: TNode, data: unknown): TNode {
  return { ...node, data, [SHOWN]: shownFrom(node) ?? node };
}

/** The last copy `nodeAsShown` made of `node`, if any — what a reader handed
 *  the shown node memoized against, for invalidating with the stored one. */
export function shownCopyOf(node: object): object | undefined {
  return shownCopies.get(node)?.shown;
}

/** `source`'s `get`, answering each node as it shows. For a reader that walks
 *  up from a node, such as inherited paint looking through its containers. */
export function shownLookup<TNode extends { id: NodeId; data?: unknown; hidden?: boolean }>(
  source: { overrides: ShownDataSource; get(id: NodeId): TNode | undefined },
): { get(id: NodeId): TNode | undefined } {
  return {
    get: (id) => {
      const node = source.get(id);
      return node === undefined ? undefined : nodeAsShown(source.overrides, node);
    },
  };
}

/** An overrides table {@link nodesAsShown} reads: what it shows, the ids it overrides, and a generation that moves when it changes. */
export type ShownOverridesSource = ShownDataSource & { ids(): readonly NodeId[]; getGeneration(): number };

interface AnyShown { at: number; any: boolean; hidden: boolean }

/** Per overrides table, whether any entry gives a node's data or its flag, and whether any gives its flag, as of a generation. */
const anyShown = new WeakMap<object, AnyShown>();

function anyShownIn(overrides: ShownOverridesSource): AnyShown {
  const at = overrides.getGeneration();
  let held = anyShown.get(overrides);
  if (held === undefined || held.at !== at) {
    held = { at, any: false, hidden: false };
    for (const id of overrides.ids()) {
      const over = overrides.read(id);
      if (over?.hidden !== undefined) { held.any = held.hidden = true; break; }
      if (over?.data !== undefined) held.any = true;
    }
    anyShown.set(overrides, held);
  }
  return held;
}

/** Each node as it is shown, or null when the walk can use stored nodes directly. */
export function shownNodeReader(
  overrides: ShownOverridesSource,
): (<TNode extends { id: NodeId; data?: unknown; hidden?: boolean }>(node: TNode) => TNode) | null {
  if (isDocument({ overrides })) return nodeAsStored;
  return anyShownIn(overrides).any ? (node) => nodeAsShown(overrides, node) : null;
}

/** `(node) => node` with the `hidden` its override gives, for a walk that reads each node's flags, or `null` while no
 *  override gives one, so that the walk pays for the question once. */
export function flagsAsShown(
  overrides: ShownOverridesSource,
): (<TNode extends { id: NodeId; data?: unknown; hidden?: boolean }>(node: TNode) => TNode) | null {
  if (isDocument({ overrides })) return nodeAsStored;
  return anyShownIn(overrides).hidden ? (node) => nodeAsShown(overrides, node) : null;
}

/** `scene` as `nodeGates` reads it to answer for what is on screen, an override's `hidden` counted. Hand those gates an id
 *  or a node as shown: they read the flags of a node they are given off it. */
export function shownGateSource(scene: Pick<GateSource, 'layers'> & {
  readonly overrides: ShownOverridesSource;
  get(id: NodeId): (GatedNode & { readonly id: NodeId; readonly data?: unknown }) | undefined;
}): GateSource {
  const shown = flagsAsShown(scene.overrides);
  if (shown === null) return scene;
  return {
    ...(scene.layers ? { layers: scene.layers } : {}),
    get: (id) => {
      const node = scene.get(id);
      return node === undefined ? undefined : shown(node);
    },
  };
}

/** `nodes`, each as it shows; the same array when nothing overrides any node's
 *  data or `hidden`, and a document reading when no node needs restoring. */
export function nodesAsShown<TNode extends { id: NodeId; data?: unknown; hidden?: boolean }>(
  overrides: ShownOverridesSource,
  nodes: readonly TNode[],
): readonly TNode[] {
  if (isDocument({ overrides })) {
    return nodes.some((node) => Object.hasOwn(node, SHOWN)) ? nodes.map(nodeAsStored) : nodes;
  }
  return anyShownIn(overrides).any ? nodes.map((node) => nodeAsShown(overrides, node)) : nodes;
}
