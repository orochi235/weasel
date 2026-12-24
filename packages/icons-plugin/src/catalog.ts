import type { IconGlyph, IconTable } from '@weasel-js/icons';
// Relative, and so bundled in: vite and tsup configs load this from source, before any dist exists.
import { splitIconRef } from '../../icons/src/names.ts';
import { join } from 'node:path';
import { declaredTables, packageDirFinder, readTables, tableBeside, tableFileBeside, type TableFile, type Unreadable } from './tables.ts';
import { USED, admits, subset, type VariantFilter } from './virtual.ts';

/** What one transformed module read. */
export interface ModuleUse {
  readonly file: string;
  /** The icons.gen modules it imports. */
  readonly gens: readonly string[];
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
): TableFile[] {
  const source = [...gens].map((g) => tableBeside(g, unreadable)).filter((t): t is TableFile => t !== undefined);
  const shadowed = (t: IconTable) => source.some((s) => s.table.namespace === t.namespace && s.table.owner === t.owner) || !!held?.(t);
  const declared = [...pkgs].flatMap((p) => readTables(declaredTables(p, unreadable).files, unreadable));
  return [...source, ...declared.filter((t) => !shadowed(t.table))];
}

const sameIcons = (a: IconTable, b: IconTable) => {
  const names = Object.keys(a.icons);
  return (
    a.owner === b.owner &&
    names.length === Object.keys(b.icons).length &&
    names.every((n) => Object.hasOwn(b.icons, n) && sameGlyph(a.icons[n]!, b.icons[n]!))
  );
};

const over = (under: IconTable, table: IconTable): IconTable => ({ ...table, icons: { ...under.icons, ...table.icons } });

/** One file's table, and how far it lies from the app: where two hold a glyph, the lower rank wins, and the later taken in of two alike. */
interface Layer {
  readonly table: IconTable;
  readonly rank: number;
}

const merged = (layers: ReadonlyMap<string, Layer>): IconTable =>
  [...layers.values()].sort((a, b) => b.rank - a.rank).map((l) => l.table).reduce(over);

/**
 * App mode's tables and refs. A build records each module's use, and at its end rebuilds both from
 * the modules it still holds, so a watch rebuild forgets what an earlier build saw.
 */
export function iconCatalog(variants: Record<string, VariantFilter>) {
  const refs = new Map<string, string>();
  /** Each namespace's layers by file, and the table they merge into. */
  const layers = new Map<string, Map<string, Layer>>();
  const tables = new Map<string, IconTable>();
  const uses = new Map<string, ModuleUse>();

  /**
   * Take in `file`'s table, in place of what it held before, and say whether that changed any table held. A glyph
   * its new table drops stays.
   */
  const add = (ctx: object, { file, table }: TableFile, rank = 0): boolean => {
    const held = layers.get(table.namespace) ?? new Map<string, Layer>();
    for (const [other, { table: t }] of held) {
      if (other !== file && t.owner !== table.owner) fail(ctx, `the icon namespace "${table.namespace}" is claimed by both ${t.owner} and ${table.owner}`);
    }
    if (table.namespace === 'all' || table.namespace === USED) {
      fail(ctx, `${table.owner}'s icon namespace "${table.namespace}" is reserved for a built-in variant of virtual:weasel-icons`);
    }
    if (Object.hasOwn(variants, table.namespace)) {
      fail(ctx, `the custom icon variant "${table.namespace}" has the name of ${table.owner}'s icon namespace`);
    }
    const before = held.get(file)?.table;
    held.delete(file);
    held.set(file, { table: before?.owner === table.owner ? over(before, table) : table, rank });
    layers.set(table.namespace, held);
    const was = tables.get(table.namespace);
    const now = merged(held);
    tables.set(table.namespace, now);
    return !was || !sameIcons(was, now);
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
     * Read every table afresh from the recorded uses, and fail on a ref no table holds. `watch` hears first, so that
     * a failed build is watched too, each file the tables come from or could, with its package for a declared table.
     */
    settle(ctx: object, watch: (file: string, pkg?: string) => void = () => {}): void {
      layers.clear();
      tables.clear();
      refs.clear();
      // By module id, not transform order, which a bundler does not fix: the same modules write the same bundle.
      const all = [...uses].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, use]) => use);
      const packageDir = packageDirFinder();
      const pkgs = new Set(all.flatMap((u) => packageDir(u.file) ?? []));
      const gens = new Set(all.flatMap((u) => u.gens));
      for (const g of gens) watch(tableFileBeside(g));
      for (const p of pkgs) {
        watch(join(p, 'package.json'));
        const { built, files } = declaredTables(p);
        if (built) watch(built, p);
        for (const f of files) watch(f);
      }
      for (const t of tablesFrom(gens, pkgs)) add(ctx, t);
      for (const u of all) for (const ref of u.refs) if (!refs.has(ref)) refs.set(ref, u.file);
      for (const [ref, from] of refs) {
        const parts = splitIconRef(ref);
        if (!parts) fail(ctx, `"${ref}" is not an icon ref of the form namespace:name (named in ${from})`);
        const table = tables.get(parts.namespace);
        if (!table) fail(ctx, `no package in this build provides the icon namespace "${parts.namespace}" (named in ${from})`);
        if (!Object.hasOwn(table.icons, parts.name)) fail(ctx, `icon "${ref}" is not in ${table.owner}'s table (named in ${from})`);
      }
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
