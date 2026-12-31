/**
 * The registry-keyed function fields a node can carry, as a table.
 *
 * These fields are live functions on a node, and a function travels through
 * neither a serializable op payload nor a JSON snapshot. Each one therefore
 * needs the same things: a function→key reverse map, a name in the op
 * payload, a name in the snapshot, and a registry lookup on restore.
 */
import { getOwn } from '@weasel-js/registry';
import type { SceneRegistry } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** A node's function field, opaque here: the table moves these around by
 *  reference and never calls one. A node's `layout` is an object rather
 *  than a function, and rides the same table for the same reason. */
export type NodeFn = ((...args: never[]) => unknown) | object;

/** A node as this module reads it — a bag with the function fields on it. */
export type FnBearingNode = { id: NodeId; kind: 'mark' | 'group' } & {
  [K in NodeFnFieldName]?: NodeFn;
};

/** The node fields whose functions a save stores as registry keys. */
export type NodeFnFieldName = 'clipFromPose' | 'copiesFromPose' | 'derivePath' | 'derivePose' | 'layout';
/** A function field's key in the `kit:add` and `kit:remove` op payloads. */
export type NodeFnOpKey = 'clipKey' | 'copiesKey' | 'derivePathKey' | 'derivePoseKey' | 'layoutKey';
/** A function field's key in a `SerializedNode`. */
export type NodeFnJsonKey = 'clipFromPoseKey' | 'copiesFromPoseKey' | 'derivePathKey' | 'derivePoseKey' | 'layoutKey';

export interface NodeFnFieldSpec {
  /** The field's name on `Node` — and, deliberately, its name in
   *  `SceneRegistry` too, so one string indexes both. */
  readonly field: NodeFnFieldName;
  /** Its key in the `kit:add` and `kit:remove` op payloads. `clipFromPose`'s
   *  is the short one because a persisted history already carries that name. */
  readonly opKey: NodeFnOpKey;
  /** Its key in a `SerializedNode`. */
  readonly jsonKey: NodeFnJsonKey;
  /** What a node loses when its key is not in the registry, for the warning. */
  readonly lost: string;
}

export const NODE_FN_FIELDS: readonly NodeFnFieldSpec[] = [
  {
    field: 'clipFromPose',
    opKey: 'clipKey',
    jsonKey: 'clipFromPoseKey',
    lost: 'clip',
  },
  {
    field: 'copiesFromPose',
    opKey: 'copiesKey',
    jsonKey: 'copiesFromPoseKey',
    lost: 'copies',
  },
  {
    field: 'derivePath',
    opKey: 'derivePathKey',
    jsonKey: 'derivePathKey',
    lost: 'derived path',
  },
  {
    field: 'derivePose',
    opKey: 'derivePoseKey',
    jsonKey: 'derivePoseKey',
    lost: 'derived pose',
  },
  {
    field: 'layout',
    opKey: 'layoutKey',
    jsonKey: 'layoutKey',
    lost: 'layout',
  },
];

/** The key a {@link derivePoseStandIn} stands for, on the stand-in itself. */
export const UNNAMED_DERIVE_POSE = 'kit:unnamedEnvelopePose';

const STANDS_FOR = Symbol('weasel.derivePoseStandsFor');

/**
 * A `derivePose` standing in for an unavailable function on a node that derives its pose from its children
 * (`dependsOn: 'children'`). Leaving the field out would make the container define a
 * frame, and its children, stored in the frame above it, would move under it. The stand-in derives nothing, so the
 * container stays an envelope and draws at its stored pose, its children where they were, and a save writes `key`
 * back, so a build that registers the function gets the envelope again.
 */
export function derivePoseStandIn(key = UNNAMED_DERIVE_POSE): () => null {
  const standIn = (): null => null;
  Object.defineProperty(standIn, STANDS_FOR, { value: key });
  return standIn;
}

/** The key `fn` stands for when it is a {@link derivePoseStandIn}. */
function standsFor(fn: NodeFn): string | undefined {
  return typeof fn === 'function' ? (fn as unknown as { [STANDS_FOR]?: string })[STANDS_FOR] : undefined;
}

/** Whether a node missing its `derivePose` under a key takes a {@link derivePoseStandIn}: one that derives its pose
 *  from its children. */
export function takesDerivePoseStandIn(field: NodeFnFieldName, node: { dependsOn?: unknown }): boolean {
  return field === 'derivePose' && node.dependsOn === 'children';
}

/** One field's per-scene state. */
export interface NodeFnField {
  readonly spec: NodeFnFieldSpec;
  /** `fn → registry key`, for writing a payload or a snapshot. */
  keyOf(fn: NodeFn): string | undefined;
  /** `registry key → fn`, for restoring one. */
  fnOf(key: string): NodeFn | undefined;
  /** The function on `node`, or `undefined`. */
  read(node: FnBearingNode): NodeFn | undefined;
  /** Attach `fn` to `node`. */
  write(node: FnBearingNode, fn: NodeFn): void;
}

export function createNodeFnFields<TPose>(
  registry: SceneRegistry<TPose>,
  /** Called after a field is written onto a node it applies to. */
  onWrite?: (field: NodeFnFieldName, node: FnBearingNode) => void,
): readonly NodeFnField[] {
  return NODE_FN_FIELDS.map((spec) => {
    const table = registry[spec.field] as Readonly<Record<string, NodeFn>> | undefined;
    const reverse = new Map<NodeFn, string>();
    if (table) for (const [key, fn] of Object.entries(table)) reverse.set(fn, key);
    return {
      spec,
      keyOf: (fn) => reverse.get(fn) ?? standsFor(fn),
      fnOf: (key) => (table ? getOwn(table, key) : undefined),
      read: (node) => node[spec.field],
      write: (node, fn) => {
        node[spec.field] = fn;
        onWrite?.(spec.field, node);
      },
    };
  });
}

/** A function as an op payload records it: its registry key, or null for one the registry did not hold, which a
 *  history read back from JSON can no longer restore. Absent, the node had none. */
export type RecordedFn = string | null;

/**
 * Attach the function `key` names to `node`. Warns and leaves the field
 * unset (except for an envelope stand-in) when this scene's registry lacks the key, or the recording scene's
 * lacked the function — a snapshot outliving the code that registered its
 * functions must still load.
 */
export function restoreFn(
  field: NodeFnField,
  node: FnBearingNode,
  key: RecordedFn,
  site: string,
  warn: (channel: string, message: string) => void,
): void {
  const fn = key === null ? undefined : field.fnOf(key);
  if (fn !== undefined) {
    field.write(node, fn);
    return;
  }
  if (key === null) {
    warn('scene', `${site}: node "${node.id}" restored without its ${field.spec.lost}, which was not in the registry when the edit was recorded.`);
  } else {
    warn(
      'scene',
      `${site}: ${field.spec.opKey} "${key}" not in this scene's registry — node "${node.id}" ` +
        `restored without its ${field.spec.lost}. Register a function with this key in the ` +
        `registry option to restore it.`,
    );
  }
  if (takesDerivePoseStandIn(field.spec.field, node as { dependsOn?: unknown })) {
    field.write(node, derivePoseStandIn(key ?? undefined));
  }
}

/** The functions node `id` carries, as an insert or delete op's args record them: the key each is registered under, by
 *  the field's payload name, or null for one the scene's registry does not hold. */
export interface NodeFnKeys extends Partial<Record<NodeFnOpKey, RecordedFn>> {
  id: string;
}

/** What an op payload records of `node`'s functions, each under its `opKey`. Empty when the node has none. */
export function recordedFns(fields: readonly NodeFnField[], node: FnBearingNode): Record<string, RecordedFn> {
  const out: Record<string, RecordedFn> = {};
  for (const field of fields) {
    const fn = field.read(node);
    if (fn !== undefined) out[field.spec.opKey] = field.keyOf(fn) ?? null;
  }
  return out;
}

/** Whether `fn` can be called on: JSON leaves a layout an object without its methods. */
function isLive(fn: NodeFn): boolean {
  return typeof fn === 'function' || typeof (fn as { childPoses?: unknown }).childPoses === 'function';
}

/** The function fields to insert `node` with: each it carries live, and for one that went through JSON, the function
 *  its key in `keys` names. One with no such function is left out with a warning, as {@link restoreFn} says. */
export function insertedFns<T extends { id: NodeId; kind: 'mark' | 'group' }>(
  fields: readonly NodeFnField[],
  node: T,
  keys: NodeFnKeys | undefined,
  warn: (channel: string, message: string) => void,
): Partial<Pick<T, Extract<NodeFnFieldName, keyof T>>> {
  const out = { ...node } as FnBearingNode;
  for (const field of fields) {
    const held = field.read(out);
    if (held !== undefined && isLive(held)) continue;
    delete out[field.spec.field];
    const key = keys?.[field.spec.opKey];
    if (key !== undefined) restoreFn(field, out, key, 'insertNode', warn);
    else if (held !== undefined) restoreFn(field, out, null, 'insertNode', warn);
  }
  return fnFieldsOfNode(out as unknown as T);
}

/** The `{ clipFromPoseKey?, derivePathKey?, … }` a snapshot carries
 *  for `node`. Empty when the node has no keyed function on it. */
export function fnKeysOf(
  fields: readonly NodeFnField[],
  node: FnBearingNode,
  onUnregistered?: (field: NodeFnField) => never,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of fields) {
    const fn = field.read(node);
    if (fn === undefined) continue;
    const key = field.keyOf(fn);
    if (key === undefined) {
      onUnregistered?.(field);
      continue;
    }
    out[field.spec.jsonKey] = key;
  }
  return out;
}

/**
 * The function fields to carry from a live node into an `AddNodeSpec`. An
 * insert that drops them brings an edge back as a static path that never
 * follows its endpoints again, and a clipped group back with nothing
 * clipped.
 */
export function fnFieldsOfNode<T extends { kind: 'mark' | 'group' }>(
  node: T,
): Partial<Pick<T, Extract<NodeFnFieldName, keyof T>>> {
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const spec of NODE_FN_FIELDS) {
    const fn = src[spec.field];
    if (fn !== undefined) out[spec.field] = fn;
  }
  return out as Partial<Pick<T, Extract<NodeFnFieldName, keyof T>>>;
}
