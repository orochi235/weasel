import type { IconGlyph, IconTable } from '@weasel-js/icons';
// Relative, and so bundled in: vite and tsup configs load this from source, before any dist exists.
import { splitIconRef } from '../../icons/src/names.ts';
import { join } from 'node:path';
import { declaredTableFiles, declaredTables, tableBeside, tableFileBeside, type Unreadable } from './tables.ts';
import { USED, admits, subset, type VariantFilter } from './virtual.ts';

/** What one transformed module read. */
export interface ModuleUse {
  readonly file: string;
  /** The icons.gen modules it imports. */
  readonly gens: readonly string[];
  readonly pkg: string | undefined;
  readonly refs: readonly string[];
}

const sameGlyph = (a: IconGlyph, b: IconGlyph) =>
  a.body === b.body && a.fill === b.fill && a.group === b.group && a.tags.length === b.tags.length && a.tags.every((t, i) => t === b.tags[i]);

/** Report through the bundler when its context can, and throw in case it only records. */
export function fail(ctx: object, message: string): never {
  if ('error' in ctx && typeof ctx.error === 'function') ctx.error(message);
  throw new Error(message);
}

/**
 * The tables beside each icons.gen module and declared by each package directory. A package built
 * from source can have a stale built table, so a declared table gives way to a source table of its
 * namespace and owner, and to any table `held` says is already taken in.
 */
export function tablesFrom(
  gens: Iterable<string>,
  pkgs: Iterable<string>,
  held?: (table: IconTable) => boolean,
  unreadable?: Unreadable,
): IconTable[] {
  const source = [...gens].map((g) => tableBeside(g, unreadable)).filter((t): t is IconTable => t !== undefined);
  const shadowed = (t: IconTable) => source.some((s) => s.namespace === t.namespace && s.owner === t.owner) || !!held?.(t);
  return [...source, ...[...pkgs].flatMap((p) => declaredTables(p, unreadable)).filter((t) => !shadowed(t))];
}

/**
 * App mode's tables and refs. A build records each module's use, and at its end rebuilds both from
 * the modules it still holds, so a watch rebuild forgets what an earlier build saw.
 */
export function iconCatalog(variants: Record<string, VariantFilter>) {
  const refs = new Map<string, string>();
  const tables = new Map<string, IconTable>();
  const uses = new Map<string, ModuleUse>();

  /** Take in `table`, and say whether that changed any table held. */
  const add = (ctx: object, table: IconTable): boolean => {
    const held = tables.get(table.namespace);
    if (held && held.owner !== table.owner) {
      fail(ctx, `the icon namespace "${table.namespace}" is claimed by both ${held.owner} and ${table.owner}`);
    }
    if (table.namespace === 'all' || table.namespace === USED) {
      fail(ctx, `${table.owner}'s icon namespace "${table.namespace}" is reserved for a built-in variant of virtual:weasel-icons`);
    }
    if (Object.hasOwn(variants, table.namespace)) {
      fail(ctx, `the custom icon variant "${table.namespace}" has the name of ${table.owner}'s icon namespace`);
    }
    const same = (name: string) =>
      Object.hasOwn(held!.icons, name) && Object.hasOwn(table.icons, name) && sameGlyph(held!.icons[name]!, table.icons[name]!);
    if (held && Object.keys(table.icons).every(same)) return false;
    tables.set(table.namespace, held ? { ...table, icons: { ...held.icons, ...table.icons } } : table);
    return true;
  };

  return {
    add,
    /** Whether a table of `table`'s namespace and owner is held. */
    holds: (table: IconTable) => tables.get(table.namespace)?.owner === table.owner,
    record: (id: string, use: ModuleUse) => void uses.set(id, use),
    forget: (id: string) => void uses.delete(id),
    /** Drop the modules a rebuild no longer holds. */
    keep(live: ReadonlySet<string>) {
      for (const id of uses.keys()) if (!live.has(id)) uses.delete(id);
    },
    /**
     * Read every table afresh from the recorded uses, and fail on a ref no table holds. Gives the files
     * the tables came from or could, for a watch build to watch.
     */
    settle(ctx: object): string[] {
      tables.clear();
      refs.clear();
      // By module id, not transform order, which a bundler does not fix: the same modules write the same bundle.
      const all = [...uses].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, use]) => use);
      const pkgs = new Set(all.flatMap((u) => (u.pkg ? [u.pkg] : [])));
      const gens = new Set(all.flatMap((u) => u.gens));
      for (const t of tablesFrom(gens, pkgs)) add(ctx, t);
      for (const u of all) for (const ref of u.refs) if (!refs.has(ref)) refs.set(ref, u.file);
      for (const [ref, from] of refs) {
        const parts = splitIconRef(ref);
        if (!parts) fail(ctx, `"${ref}" is not an icon ref of the form namespace:name (named in ${from})`);
        const table = tables.get(parts.namespace);
        if (!table) fail(ctx, `no package in this build provides the icon namespace "${parts.namespace}" (named in ${from})`);
        if (!Object.hasOwn(table.icons, parts.name)) fail(ctx, `icon "${ref}" is not in ${table.owner}'s table (named in ${from})`);
      }
      return [...[...gens].map(tableFileBeside), ...[...pkgs].flatMap((p) => [join(p, 'package.json'), ...declaredTableFiles(p)])];
    },
    /** The tables a variant holds; in dev the used variant holds every table. */
    variant(ctx: object, variant: string, dev: boolean): IconTable[] {
      const all = [...tables.values()];
      if (variant === USED) return dev ? all : subset(all, (ns, name) => refs.has(`${ns}:${name}`));
      if (variant === 'all') return all;
      const custom = Object.hasOwn(variants, variant) ? variants[variant] : undefined;
      if (custom) return subset(all, admits(custom));
      const own = tables.get(variant);
      if (!own) fail(ctx, `virtual:weasel-icons/${variant} names no custom variant and no icon namespace in this build`);
      return [own];
    },
  };
}
