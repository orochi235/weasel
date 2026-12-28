/**
 * The dep registry: named "live source" thunks. Actions declare
 * `requires: ['selection']`; the dispatcher calls `registry.get('selection')`
 * at invocation time to build a typed Deps bag.
 */
import { createReflectable, type Reflection, type Registrant } from '@weasel-js/registry';
import type { DepSchema, DepName } from '../../index';
import { ScopeNode } from './scopeNode';

/** Holds the live sources an action's declared dependencies resolve to.
 *  Sources are thunks, read at invocation time, so an action never captures
 *  stale state. */
export interface DepRegistry {
  /** Adds a live source for `name` over any already there of its rank or lower, and under any ranked higher.
   *  `below` answers what the registry would without this source, so one can handle part of a dep and hand the
   *  rest to the default it displaced. */
  register<K extends DepName>(name: K, source: DepSource<K>, options?: DepRegisterOptions): () => void;
  get<K extends DepName>(name: K): DepSchema[K] | undefined;
  /** Hear that what the registry answers may have changed: a source was
   *  registered or released anywhere in its tree, or an owner called
   *  {@link DepRegistry.changed}. Returns the unsubscribe. A hand-built
   *  registry whose answers never change leaves this and `changed` out. */
  subscribe?(listener: () => void): () => void;
  /** Say that a source's value changed. A source is a thunk read on demand,
   *  so its owner is the only one who knows; chrome showing an action's
   *  `enabled` or `active` state re-reads on this. */
  changed?(): void;
  /** Every name a `get` here would answer, sorted, with where its live
   *  source sits. For inspection; a hand-built registry may leave it out. */
  list?(): readonly DepListing[];
  /** The sources registered at this registry itself, none from the scopes above it. A hand-built
   *  registry may leave it out. */
  readonly reflection?: Reflection<DepSource<DepName>>;
}

/** Options for {@link DepRegistry.register}. */
export interface DepRegisterOptions {
  /** The tier the source joins, default 0. Sources under one name in one scope stack by rank, then by age, so
   *  a tier stays over the ones below it whatever order they mounted in. */
  rank?: number;
}

/** A live source for dep `K`: a thunk read at invocation time. `below` reads
 *  the live source beneath this one, in its scope or a scope above. After release,
 *  only sources that were already beneath it in its scope can answer there. */
export type DepSource<K extends DepName> = (below: () => DepSchema[K] | undefined) => DepSchema[K];

/** One name a dep registry answers, as {@link DepRegistry.list} reports it. */
export interface DepListing {
  name: string;
  /** How many scopes above the asking one the live source was registered: 0 for its own. */
  depth: number;
  /** How many sources that scope holds under the name, the live one included. */
  stacked: number;
}

/** One node of the dep tree: the sources registered at it, over its parent's.
 *  Each name holds a stack of sources, newest live, so a displaced source is
 *  restored when the one above it leaves. */
export class DepNode extends ScopeNode<DepNode> {
  private readonly releasedBelow = new WeakMap<Source, readonly Source[]>();
  private readonly sources = createReflectable<DepSource<DepName>>({ name: 'dep sources', layered: true });

  readonly registry: DepRegistry = {
    register: <K extends DepName>(name: K, source: DepSource<K>, options?: DepRegisterOptions) =>
      this.register(name, source as unknown as DepSource<DepName>, options),
    get: <K extends DepName>(name: K) => this.start().read(name) as DepSchema[K] | undefined,
    subscribe: (listener: () => void) => this.tree.listeners.subscribe(listener),
    list: () => {
      const found = new Map<string, DepListing>();
      let depth = 0;
      for (const n of this.start().chain()) {
        for (const { key: name, shadowed } of n.sources.entries()) {
          if (!found.has(name)) found.set(name, { name, depth, stacked: shadowed.length + 1 });
        }
        depth++;
      }
      return [...found.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    },
    changed: () => this.changed(),
    reflection: this.sources.reflection,
  };

  constructor(parent: DepNode | null, descends: boolean) {
    super(parent, descends);
    this.sources.subscribe(() => this.changed());
    NODES.set(this.registry, this);
  }

  private register(name: string, source: DepSource<DepName>, options?: DepRegisterOptions): () => void {
    const release = this.sources.push(name, source, options);
    return () => this.sources.batch(() => {
      const before = this.sources.stack(name);
      release();
      const after = this.sources.stack(name);
      const index = before.findIndex((entry) => !after.includes(entry));
      if (index !== -1) this.releasedBelow.set(before.at(index)!, before.slice(0, index));
    });
  }

  private read(name: string, above?: Source): DepSchema[DepName] | undefined {
    for (const node of this.chain()) {
      const stack = node.sources.stack(name);
      const source = above ? node.below(stack, above) : stack.at(-1);
      if (source) return source.value(() => node.read(name, source));
      above = undefined;
    }
    return undefined;
  }

  private below(stack: readonly Source[], above: Source): Source | undefined {
    const index = stack.indexOf(above);
    if (index !== -1) return index === 0 ? undefined : stack.at(index - 1);
    const previous = this.releasedBelow.get(above) ?? [];
    for (let i = previous.length - 1; i >= 0; i--) {
      const source = previous.at(i)!;
      if (stack.includes(source)) return source;
    }
    return undefined;
  }
}

type Source = Registrant<DepSource<DepName>>;

const NODES = new WeakMap<DepRegistry, DepNode>();

/** The tree node behind `registry`, when it is one of ours. */
export function depNodeOf(registry: DepRegistry | null): DepNode | null {
  return registry ? (NODES.get(registry) ?? null) : null;
}

/**
 * `registry` with every registration made through it joining at `rank`, unless it names its own. It reads, lists
 * and nests as `registry` does: a scope mounted under it hangs on the same node, and ranks its own sources afresh,
 * since ranks order the sources of one scope.
 */
export function rankedDepRegistry(registry: DepRegistry, rank: number): DepRegistry {
  // Each member delegates, rather than a spread copying `registry`'s own properties: a class instance keeps its
  // methods on its prototype.
  const ranked: DepRegistry = {
    register: (name, source, options) => registry.register(name, source, { ...options, rank: options?.rank ?? rank }),
    get: (name) => registry.get(name),
    ...(registry.subscribe ? { subscribe: (listener: () => void) => registry.subscribe!(listener) } : {}),
    ...(registry.changed ? { changed: () => registry.changed!() } : {}),
    ...(registry.list ? { list: () => registry.list!() } : {}),
    ...(registry.reflection ? { reflection: registry.reflection } : {}),
  };
  const node = NODES.get(registry);
  if (node) NODES.set(ranked, node);
  return ranked;
}

/**
 * A stock dep registry with no parent: what `<DepRegistryProvider>` mounts,
 * for a dispatcher driven without React. Sources registered under one name
 * stack, newest live, and releasing one restores the one beneath it.
 */
export function createDepRegistry(): DepRegistry {
  return new DepNode(null, true).registry;
}
