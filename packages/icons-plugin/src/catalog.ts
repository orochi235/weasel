import type { IconGlyph, IconTable } from '@weasel-js/icons';
// Relative, and so bundled in: vite and tsup configs load this from source, before any dist exists.
import { splitIconRef } from '../../icons/src/names.ts';
import { dirname, isAbsolute } from 'node:path';
import { declaredTables, packageDirFinder, readTables, tableBeside, tableFileBeside, type TableFile, type Unreadable } from './tables.ts';
import { USED, admits, subset, type VariantFilter } from './virtual.ts';

/** What one transformed module read. */
export interface ModuleUse {
  /** Its path, or for a virtual module its id, which lies in no package. */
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

/** Hears each path a build's tables come from or could. */
export interface TableWatch {
  /** A file, with the package or directory it is waited for in while it is missing. */
  file(path: string, within: string): void;
  /** A directory a table can appear anywhere inside. */
  dir(path: string): void;
}

/** The tables a build reads: those beside its icons.gen modules, and those its packages declare. */
export interface TablesInPlay {
  readonly source: readonly TableFile[];
  /** Each ranked below every source table: another copy's glyphs fill what the source tables lack. */
  readonly declared: readonly TableFile[];
}

/**
 * The tables beside each icons.gen module and declared by each package directory. A package built from source can
 * have a stale built table, so a package's declared table of a namespace it also has a source table for in play is
 * dropped whole, not merged. A declared table of any other package, another copy of the same one included, stays.
 */
export function tablesFrom(gens: Iterable<string>, pkgs: Iterable<string>, unreadable?: Unreadable): TablesInPlay {
  const source = [...gens].map((g) => tableBeside(g, unreadable)).filter((t): t is TableFile => t !== undefined);
  const stale = staleBeside(source);
  const declared = [...pkgs].flatMap((p) => readTables(declaredTables(p, unreadable).files, unreadable).filter((t) => !stale(p, t)));
  return { source, declared };
}

/**
 * Whether `t`, read from package directory `pkg`, is that package's own table of a namespace one of `source` holds: its
 * stale built copy, or the very file, met again as the package's source fallback.
 */
export function staleBeside(source: readonly TableFile[]): (pkg: string, t: TableFile) => boolean {
  const packageDir = packageDirFinder(() => {});
  const own = new Set(source.map((s) => `${packageDir(s.file) ?? ''}\0${s.table.namespace}`));
  return (pkg, t) => own.has(`${pkg}\0${t.table.namespace}`);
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
  /** The namespace each file's table is held under: one file is one layer. */
  const namespaces = new Map<string, string>();
  const uses = new Map<string, ModuleUse>();

  /** The table `held` merge into, or `undefined` for none. Fails when two packages claim the namespace. */
  const settled = (ctx: object, namespace: string, held: ReadonlyMap<string, Layer>): IconTable | undefined => {
    const [first, ...rest] = [...held.values()].map((l) => l.table);
    if (!first) return undefined;
    const other = rest.find((t) => t.owner !== first.owner);
    if (other) fail(ctx, `the icon namespace "${namespace}" is claimed by both ${first.owner} and ${other.owner}`);
    return merged(held);
  };

  /** Put `held` in place as `namespace`'s layers, and say whether the table they merge into changed. */
  const put = (namespace: string, held: Map<string, Layer>, now: IconTable | undefined): boolean => {
    const was = tables.get(namespace);
    if (now) {
      layers.set(namespace, held);
      tables.set(namespace, now);
    } else {
      layers.delete(namespace);
      tables.delete(namespace);
    }
    return !was || !now ? was !== now : !sameIcons(was, now);
  };

  /**
   * Take in `file`'s table, in place of what it held before, and say whether that changed any table held. A glyph its
   * new table drops stays, unless the table changed namespace: then nothing of the old one does. A refused table
   * changes nothing.
   */
  const add = (ctx: object, { file, table }: TableFile, rank = 0): boolean => {
    const { namespace } = table;
    if (namespace === 'all' || namespace === USED) {
      fail(ctx, `${table.owner}'s icon namespace "${namespace}" is reserved for a built-in variant of virtual:weasel-icons`);
    }
    if (Object.hasOwn(variants, namespace)) {
      fail(ctx, `the custom icon variant "${namespace}" has the name of ${table.owner}'s icon namespace`);
    }
    const held = new Map(layers.get(namespace));
    const before = held.get(file)?.table;
    held.delete(file);
    held.set(file, { table: before?.owner === table.owner ? over(before, table) : table, rank });
    const now = settled(ctx, namespace, held);
    const last = namespaces.get(file);
    const left = last === undefined || last === namespace ? undefined : { namespace: last, held: new Map(layers.get(last)) };
    left?.held.delete(file);
    const leftNow = left && settled(ctx, left.namespace, left.held);
    namespaces.set(file, namespace);
    const changed = put(namespace, held, now);
    return left ? put(left.namespace, left.held, leftNow) || changed : changed;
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
     * Read every table afresh from the recorded uses, and fail on a ref no table holds. `watch` hears first, so that a
     * failed build is watched too.
     */
    settle(ctx: object, watch: TableWatch = { file: () => {}, dir: () => {} }): void {
      layers.clear();
      tables.clear();
      namespaces.clear();
      refs.clear();
      // By module id, not transform order, which a bundler does not fix: the same modules write the same bundle.
      const all = [...uses].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, use]) => use);
      const packageDir = packageDirFinder();
      const pkgs = new Set(all.flatMap((u) => (isAbsolute(u.file) ? packageDir(u.file) ?? [] : [])));
      const gens = new Set(all.flatMap((u) => u.gens));
      // With its package, or its own directory outside one, so a table not generated yet is waited for by a directory.
      for (const g of gens) watch.file(tableFileBeside(g), packageDir(g) ?? dirname(g));
      for (const p of pkgs) {
        const { files, dirs } = declaredTables(p).watch;
        for (const f of files) watch.file(f, p);
        for (const d of dirs) watch.dir(d);
      }
      // Of two declared copies alike, the one beside the later module id is taken in later, and wins.
      const { source, declared } = tablesFrom(gens, pkgs);
      for (const t of source) add(ctx, t, 0);
      for (const t of declared) add(ctx, t, 1);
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
