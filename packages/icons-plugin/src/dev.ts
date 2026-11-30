import { readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { IconTable } from '@weasel-js/icons';
import type { ViteDevServer } from 'vite';
import { tablesFrom, type iconCatalog } from './catalog.ts';
import { readJson, type Unreadable } from './tables.ts';
import { variantOf } from './virtual.ts';

const TABLE = 'icons.table.json';
const GEN_FILE = /^icons\.gen\.[cm]?[jt]sx?$/;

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
 * Takes each table regenerated while serving in through `add`, so its new glyphs reach the next load.
 * A glyph it drops stays until a restart.
 */
function watchTables(server: ViteDevServer, add: (table: IconTable, file: string) => boolean): void {
  const unreadable = unreadableBy((message) => server.config.logger.warn(`weasel-icons: ${message}`));
  const reread = (file: string) => {
    if (basename(file) !== TABLE) return;
    try {
      if (!readdirSync(dirname(file)).some((n) => GEN_FILE.test(n))) return;
      if (add(readJson(file) as IconTable, file)) invalidateVariants(server);
    } catch (error) {
      unreadable(file, error as Error);
    }
  };
  server.watcher.on('change', reread);
  server.watcher.on('add', reread);
}

/**
 * A dev server's upkeep of the catalog: the tables each transformed module reveals, and each one
 * regenerated while serving.
 */
export function createDevTables(catalog: ReturnType<typeof iconCatalog>) {
  const seenPackages = new Set<string>();
  // The tables beside every icons.gen a transform has seen.
  const genTables = new Set<string>();
  let server: ViteDevServer | undefined;
  return {
    /** Take in the tables beside `gens` and, the first time it is seen, those `pkg` declares. */
    take(ctx: { warn: (message: string) => void }, gens: readonly string[], pkg: string | undefined) {
      const fresh = pkg && !seenPackages.has(pkg) ? [pkg] : [];
      fresh.forEach((d) => seenPackages.add(d));
      // A table caught mid-rewrite is skipped: the watcher brings the finished one, and its package is read again.
      const unreadable = unreadableBy((message) => ctx.warn(message));
      const tables = tablesFrom(gens, fresh, catalog.holds, (file, error) => {
        fresh.forEach((d) => seenPackages.delete(d));
        unreadable(file, error);
      });
      const changed = tables.map((t) => catalog.add(ctx, t)).includes(true);
      const beside = gens.map((g) => join(dirname(g), TABLE));
      beside.forEach((t) => genTables.add(t));
      server?.watcher.add(beside);
      if (changed && server) invalidateVariants(server);
    },
    /** Watch `devServer`'s tables. One rooted above the app sees tables of namespaces it never uses; those stay out. */
    watch(devServer: ViteDevServer) {
      server = devServer;
      watchTables(devServer, (table, file) => (genTables.has(file) || catalog.holds(table)) && catalog.add({}, table));
    },
  };
}
