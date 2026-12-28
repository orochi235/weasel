import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, isAbsolute, sep } from 'node:path';
import type { IconTable } from '@weasel-js/icons';
import type { ViteDevServer } from 'vite';
import { staleBeside, tablesFrom, type iconCatalog } from './catalog.ts';
import { isGenFileName, nearestExisting, packageDirFinder, packageReach, reachableTables, readJson, tableFileBeside, type Unreadable } from './tables.ts';
import { variantOf } from './virtual.ts';

const TABLE = 'icons.table.json';

/** Drop every loaded `virtual:weasel-icons` module, so the next request reads the catalog afresh. */
function invalidateVariants(server: ViteDevServer): void {
  for (const env of Object.values(server.environments)) {
    let hit = false;
    for (const [id, mod] of env.moduleGraph.idToModuleMap) {
      if (variantOf(id) === undefined) continue;
      env.moduleGraph.invalidateModule(mod);
      hit = true;
    }
    if (hit) env.hot.send({ type: 'full-reload' });
  }
}

/** Warns of a table that would not read. One removed before it was read, as a clean step or a branch switch does, is gone, not unreadable. */
export const unreadableBy =
  (warn: (message: string) => void): Unreadable =>
  (file, error) => {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') warn(`${file} was not read: ${error.message}`);
  };

/**
 * Watches table files and what their search turned on, and gives the function that adds more. While one is missing, the nearest directory above it in its
 * package is watched instead: a file watcher can pass over a path that does not exist, or that is removed with its directory.
 */
function followTables(server: ViteDevServer): (files: Iterable<string>) => void {
  const packageDir = packageDirFinder(() => {});
  /** Each file, and how far up its watch may climb. */
  const tops = new Map<string, string>();
  const aim = (file: string, top: string) => {
    const at = nearestExisting(file, top);
    if (existsSync(at)) server.watcher.add(at);
  };
  server.watcher.on('unlink', (file) => {
    const top = tops.get(file);
    if (top) aim(file, top);
  });
  server.watcher.on('unlinkDir', (dir) => {
    for (const [file, top] of tops) if (file.startsWith(dir + sep)) aim(file, top);
  });
  return (files) => {
    for (const file of files) {
      if (tops.has(file)) continue;
      const top = packageDir(file) ?? dirname(file);
      tops.set(file, top);
      aim(file, top);
    }
  };
}

/** Ranks every table a transformed module uses ahead of every other. */
const IN_USE = -1e9;

/**
 * A dev server's upkeep of the catalog: the tables in reach as it starts, those each transformed module reveals, and each
 * one regenerated while serving, all held by file so the nearest the app keeps winning. A glyph a table drops stays until a restart.
 */
export function createDevTables(catalog: ReturnType<typeof iconCatalog>) {
  const seenPackages = new Set<string>();
  /** The order known table files lie from the app: those in reach at the start, then each as it is met. */
  const order = new Map<string, number>();
  // The tables beside every icons.gen a transform has seen.
  const inUse = new Set<string>();
  const rankOf = (file: string) => {
    const at = order.get(file) ?? order.size;
    order.set(file, at);
    return inUse.has(file) ? IN_USE + at : at;
  };
  let server: ViteDevServer | undefined;
  let follow: ReturnType<typeof followTables> | undefined;

  /** Take in a table file that changed: one known, or one beside an icons.gen holding more of a namespace already held. */
  const reread = (devServer: ViteDevServer, unreadable: Unreadable, file: string) => {
    // Read again at its package's next transform, for the table it may now declare.
    if (basename(file) === 'package.json') seenPackages.delete(dirname(file));
    const known = order.has(file);
    if (!known && basename(file) !== TABLE) return;
    try {
      if (!known && !readdirSync(dirname(file)).some(isGenFileName)) return;
      const table = readJson(file) as IconTable;
      if (!known && !catalog.holds(table)) return;
      if (catalog.add({}, { file, table }, rankOf(file))) invalidateVariants(devServer);
    } catch (error) {
      unreadable(file, error as Error);
    }
  };

  return {
    /** Take in every table in reach of the app at `root`. */
    start(ctx: object, root: string, unreadable: Unreadable) {
      const { files, tables } = reachableTables(root, unreadable);
      files.forEach(rankOf);
      for (const t of [...tables].reverse()) catalog.add(ctx, t, rankOf(t.file));
    },
    /**
     * Take in the tables beside `gens` and, until they are all read and accepted, those the package holding `file`
     * declares, read as the startup scan reads an installed package: its source tables, while its declared one is not
     * built, ahead of the built one, which gives way to them once it is.
     */
    take(ctx: { warn: (message: string) => void }, gens: readonly string[], file: string) {
      // Found afresh each time, since a package.json can be added or removed while serving.
      const pkg = isAbsolute(file) ? packageDirFinder(() => {})(file) : undefined;
      const fresh = pkg !== undefined && !seenPackages.has(pkg) ? pkg : undefined;
      // A file caught mid-rewrite is skipped: the watcher brings a finished table, and its package is read again.
      let unread = false;
      const warn = unreadableBy((message) => ctx.warn(message));
      const unreadable: Unreadable = (at, error) => {
        unread = true;
        warn(at, error);
      };
      const beside = gens.map(tableFileBeside);
      beside.forEach((t) => inUse.add(t));
      const reach = fresh === undefined ? undefined : packageReach(fresh, false, unreadable);
      const met = [...beside, ...(reach?.files ?? [])];
      met.forEach(rankOf);
      // Before any table is added, so the file whose edit would fix a refused one is watched. A manifest or a directory
      // is watched only: ranked, it would be read as a table.
      follow?.([...met, ...(reach ? [...reach.watch.files, ...reach.watch.dirs] : [])]);
      const { source } = tablesFrom(gens, [], unreadable);
      const stale = staleBeside(source);
      const tables = [...source, ...(reach?.tables ?? []).filter((t) => !stale(fresh!, t))];
      let changed = false;
      try {
        for (const t of tables) if (catalog.add(ctx, t, rankOf(t.file))) changed = true;
      } finally {
        if (changed && server) invalidateVariants(server);
      }
      // Only once every table is read and accepted: a refused one errors again at the next transform until it is fixed.
      if (fresh !== undefined && !unread) seenPackages.add(fresh);
    },
    /** Watch `devServer`'s tables. One rooted above the app sees tables of namespaces it never uses; those stay out. */
    watch(devServer: ViteDevServer) {
      server = devServer;
      follow = followTables(devServer);
      follow(order.keys());
      const unreadable = unreadableBy((message) => devServer.config.logger.warn(`weasel-icons: ${message}`));
      for (const event of ['change', 'add'] as const) devServer.watcher.on(event, (file) => reread(devServer, unreadable, file));
    },
  };
}
