import { createReflectable, type ReflectedEntry, type Reflection } from '@weasel-js/registry';
import { splitIconRef, toIconRef, type IconRef } from './names';
import type { IconGlyph, IconTable, IconVariantLoader } from './table';
import { createVariants, type IconVariantState } from './variants';

export type { IconVariantState } from './variants';

/** One icon as the registry reports it. */
export interface IconEntry {
  readonly ref: IconRef;
  readonly glyph: IconGlyph;
  /** The namespace's owner, as `owner()` answers it; an override with no table claiming its namespace reports its source. */
  readonly owner: string;
  /** Registered with `override`, over a table's glyph. */
  readonly overridden: boolean;
}

/** Thrown when a table claims a namespace another owner holds. */
export class IconNamespaceClaimedError extends Error {
  constructor(readonly namespace: string, readonly owner: string, readonly claimant: string) {
    super(`icon namespace "${namespace}" belongs to ${owner}; ${claimant} cannot register under it`);
    this.name = 'IconNamespaceClaimedError';
  }
}

/** Resolves icon refs to glyphs across registered tables and overrides, and reports who owns each namespace. */
export interface IconRegistry {
  get(ref: string): IconGlyph | undefined;
  add(tables: IconTable | readonly IconTable[]): () => void;
  override(ref: IconRef, glyph: IconGlyph, source?: string): () => void;
  owner(namespace: string): string | undefined;
  /** The same array until the registry next changes, so it is safe to read through `useSyncExternalStore`. */
  entries(): readonly IconEntry[];
  /** Adds loaders by name; with `replace`, also drops every variant `loaders` does not name, releasing the tables it loaded. */
  provideVariants(loaders: Readonly<Record<string, IconVariantLoader>>, options?: { replace?: boolean }): void;
  loadVariant(name: string): Promise<void>;
  variantState(name: string): IconVariantState;
  subscribe(listener: () => void): () => void;
  getVersion(): number;
  /** Every ref and the registrations behind its glyph: each source is the table's owner or the override's
   *  source, and an override sits over the tables at rank 1. */
  readonly reflection: Reflection<IconGlyph>;
}

const OVERRIDE = 'override';
/** Overrides stack over every table's glyph, whenever the table arrives. */
const OVERRIDE_RANK = 1;

function isGlyph(value: unknown): value is IconGlyph {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const g = value as Partial<Record<keyof IconGlyph, unknown>>;
  return typeof g.body === 'string' && typeof g.group === 'string' && Array.isArray(g.tags) && g.tags.every((t) => typeof t === 'string') && (g.fill === undefined || typeof g.fill === 'string');
}

function assertGlyph(value: unknown, ref: string): asserts value is IconGlyph {
  if (!isGlyph(value)) throw new TypeError(`icon "${ref}" needs a string body and group and an array of string tags`);
}

/** A ref a saved value cannot read back would be listed and picked, then lost on load. */
function assertRef(ref: string): void {
  if (toIconRef(ref) === undefined) {
    throw new TypeError(`an icon's namespace and name are each non-empty, with no colon or space, got "${ref}"`);
  }
}

/** A namespace no ref could qualify would claim a name, then refuse the table once it held a glyph. */
function assertNamespace(namespace: string): void {
  if (splitIconRef(`${namespace}:icon`)?.namespace !== namespace) {
    throw new TypeError(`an icon namespace is non-empty, with no colon or space, got "${namespace}"`);
  }
}

/** A registry, optionally seeded with tables; each `add` and `override` returns its own release function. */
export function createIconRegistry(initial?: IconTable | readonly IconTable[]): IconRegistry {
  // A provider whose `icons` change identity releases and re-adds the same tables in one tick; their glyphs keep their place.
  const glyphs = createReflectable<IconGlyph>({ name: 'icons', holdPlace: true });
  // How many live tables hold each namespace, and whose it is while any do.
  const claims = new Map<string, { owner: string; count: number }>();
  let snapshot: { from: readonly ReflectedEntry<IconGlyph>[]; entries: readonly IconEntry[] } | null = null;
  // Dropped on every notice, so a removed glyph is not kept reachable until the next `entries()`.
  glyphs.subscribe(() => {
    snapshot = null;
  });

  const unclaim = (namespace: string) => {
    const held = claims.get(namespace);
    if (!held) return;
    if (held.count <= 1) claims.delete(namespace);
    else claims.set(namespace, { ...held, count: held.count - 1 });
  };

  const add = (tables: IconTable | readonly IconTable[]): (() => void) => {
    const list = Array.isArray(tables) ? tables : [tables as IconTable];
    if (list.length === 0) return () => {};
    for (const t of list) {
      const icons: unknown = t?.icons;
      if (typeof t?.namespace !== 'string' || typeof t.owner !== 'string' || icons === null || typeof icons !== 'object' || Array.isArray(icons)) {
        throw new TypeError(`an icon table needs a string namespace and owner and an object of icons, got ${String(t?.namespace)}`);
      }
      assertNamespace(t.namespace);
      for (const name of Object.keys(icons)) {
        assertRef(`${t.namespace}:${name}`);
        assertGlyph((icons as Record<string, unknown>)[name], `${t.namespace}:${name}`);
      }
    }
    // Check every claim, those within the batch included, before writing any: a refused batch registers nothing.
    const pending = new Map<string, string>();
    for (const t of list) {
      const owner = claims.get(t.namespace)?.owner ?? pending.get(t.namespace);
      if (owner !== undefined && owner !== t.owner) throw new IconNamespaceClaimedError(t.namespace, owner, t.owner);
      pending.set(t.namespace, t.owner);
    }
    // A claim changes `owner` though no glyph may move, so each add and its release is announced as one change.
    const releases = glyphs.batch(() => {
      glyphs.bump();
      return list.flatMap((t) => {
        const held = claims.get(t.namespace);
        claims.set(t.namespace, { owner: t.owner, count: (held?.count ?? 0) + 1 });
        const offs = Object.keys(t.icons).map((name) => glyphs.push(`${t.namespace}:${name}`, t.icons[name]!, { source: t.owner, fallback: true }));
        return [() => unclaim(t.namespace), ...offs];
      });
    });
    let released = false;
    return () => {
      if (released) return;
      released = true;
      glyphs.batch(() => {
        glyphs.bump();
        releases.forEach((r) => r());
      });
    };
  };

  const variants = createVariants(add, glyphs.bump, glyphs.batch);
  if (initial) add(initial);

  return {
    get: glyphs.get,
    add,
    override(ref, glyph, source = OVERRIDE) {
      assertRef(ref);
      assertGlyph(glyph, ref);
      return glyphs.push(ref, glyph, { source, rank: OVERRIDE_RANK });
    },
    owner: (namespace) => claims.get(namespace)?.owner,
    entries() {
      const from = glyphs.entries();
      if (snapshot?.from === from) return snapshot.entries;
      const entries = from.map((e): IconEntry => ({
        ref: e.key as IconRef,
        glyph: e.value,
        owner: claims.get(e.key.slice(0, e.key.indexOf(':')))?.owner ?? e.source!,
        overridden: e.live.rank === OVERRIDE_RANK && e.shadowed.some((r) => r.rank !== OVERRIDE_RANK),
      }));
      snapshot = { from, entries: Object.freeze(entries) };
      return snapshot.entries;
    },
    provideVariants: variants.provide,
    loadVariant: variants.load,
    variantState: variants.state,
    subscribe: glyphs.subscribe,
    getVersion: glyphs.getVersion,
    reflection: glyphs.reflection,
  };
}
