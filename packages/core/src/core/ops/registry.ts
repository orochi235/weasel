// Op-factory registries: each pairs a stable `name` (stamped onto each op by
// its factory) with a `(args) => Op` rebuilder, so a `{ name, args }` snapshot
// can be reconstituted into a live `Op` whose `apply`/`invert` behave like the
// original's. A restored history resolves its ops through the registry its
// host was given; the rules every registration follows are
// `ExtensionRegistry`'s (`@weasel-js/registry`).

import { createExtensionRegistry, type ExtensionRegisterOptions, type ExtensionRegistry } from '@weasel-js/registry';
import type { Op } from '@weasel-js/history';
import { createArrangeOp, type ArrangeArgs } from './arrange';
import { createInsertOp, type InsertArgs } from './create';
import { createDeleteOp, type DeleteArgs } from './delete';
import { createSetHiddenOp, createSetLockedOp, type NodeFlagArgs } from './nodeFlags';
import { createMoveToIndexOp, createReorderOp, type MoveToIndexArgs, type ReorderArgs } from './reorder';
import { createSetChildOrderOp, type SetChildOrderArgs } from './reorder/setChildOrder';
import { createReparentOp, type ReparentArgs } from './reparent';
import { createSetSelectionOp, type SetSelectionArgs } from './select';
import { createSetDataOp, type SetDataArgs } from './setData';
import { createSetDependsOnOp, type SetDependsOnArgs } from './setDependsOn';
import { createSetLayerOp, type SetLayerArgs } from './setLayer';
import { createSetLayoutOp, type SetLayoutArgs } from './setLayout';
import { createSetPathOp, type SetPathArgs } from './setPath';
import { createSetPoseOp, type SetPoseArgs } from './setPose';
import { createSetTextOp, type SetTextArgs } from './setText';

/** Rebuilds an op from its serialized `args`. */
export type OpFactory = (args: unknown) => Op;

/** A host's op factories by name. See `ExtensionRegistry` for the registration rules. */
export interface OpRegistry extends ExtensionRegistry<OpFactory> {
  /** The op `name` and `args` describe, or `null` when no factory here or in a parent has the name. */
  rebuild(name: string, args: unknown): Op | null;
}

/** Options for {@link createOpRegistry}. */
export interface CreateOpRegistryOptions {
  /** Resolved for every name this registry does not hold. Defaults to the kit's built-in factories
   *  (`insert`, `delete`, `transform`, …); `null` resolves nothing but this registry's own. */
  parent?: OpRegistry | null;
}

function wrap(base: ExtensionRegistry<OpFactory>): OpRegistry {
  return Object.assign(base, {
    rebuild(name: string, args: unknown): Op | null {
      const f = base.get(name);
      return f ? f(args) : null;
    },
  });
}

/** Every op factory the kit ships, by the `name` its ops stamp. Held here by value, rather than
 *  registered by each op's module as it loads, so a host reaching the registry by any entry (the
 *  engine's, a worker's) rebuilds every kit op, and a bundler cannot drop one as unused. */
const KIT_FACTORIES: Readonly<Record<string, OpFactory>> = {
  insert: (args) => createInsertOp(args as InsertArgs<{ id: string }>),
  delete: (args) => createDeleteOp(args as DeleteArgs<{ id: string }>),
  transform: (args) => createSetPoseOp(args as SetPoseArgs<unknown>),
  setSelection: (args) => createSetSelectionOp(args as SetSelectionArgs),
  setData: (args) => createSetDataOp(args as SetDataArgs<unknown>),
  setText: (args) => createSetTextOp(args as SetTextArgs),
  setPath: (args) => createSetPathOp(args as SetPathArgs),
  setLayer: (args) => createSetLayerOp(args as SetLayerArgs),
  setLayout: (args) => createSetLayoutOp(args as SetLayoutArgs),
  setDependsOn: (args) => createSetDependsOnOp(args as SetDependsOnArgs),
  setHidden: (args) => createSetHiddenOp(args as NodeFlagArgs),
  setLocked: (args) => createSetLockedOp(args as NodeFlagArgs),
  reparent: (args) => createReparentOp(args as ReparentArgs),
  reorder: (args) => createReorderOp(args as ReorderArgs),
  moveToIndex: (args) => createMoveToIndexOp(args as MoveToIndexArgs),
  setChildOrder: (args) => createSetChildOrderOp(args as SetChildOrderArgs),
  arrange: (args) => createArrangeOp(args as ArrangeArgs),
};

/** The kit's own factories, which every registry falls back to unless made with `parent: null`. */
const KIT = wrap(createExtensionRegistry<OpFactory>({ kind: 'op factory' }));
for (const [name, build] of Object.entries(KIT_FACTORIES)) KIT.register(name, build, { source: 'kit' });

/** A registry of op factories: one per host that should not see another's, or one held by every
 *  host that should share them. */
export function createOpRegistry(options: CreateOpRegistryOptions = {}): OpRegistry {
  const parent = options.parent === undefined ? KIT : options.parent;
  return wrap(createExtensionRegistry<OpFactory>({ kind: 'op factory', parent }));
}

/** The registry a history or scene resolves through when its host names none. Shared by every
 *  such host in the page. */
export const defaultOpRegistry: OpRegistry = createOpRegistry();

/** Register a factory on {@link defaultOpRegistry} and return its release. The builder receives the
 *  serialized `args` and must return an `Op` equivalent to one freshly constructed at the original
 *  call site. A different builder under a name already taken throws unless `replace` is passed. */
export function registerOpFactory<A>(name: string, build: (args: A) => Op, options?: ExtensionRegisterOptions): () => void {
  return defaultOpRegistry.register(name, build as OpFactory, options);
}
