// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { resolve } from 'node:path';
import type { ViteDevServer } from 'vite';
import { buildSourceIndex, sourceIndexPlugin } from './vite-plugin-source-index.ts';

const repoRoot = resolve(import.meta.dirname, '../..');

describe('buildSourceIndex', () => {
  const index = buildSourceIndex(repoRoot);

  it("finds the kit's exports where they are declared, not only draw's", () => {
    expect(index.useRectTool?.path).toBe('/packages/editing/src/tools/rect/useRectTool.ts');
    expect(index.createInsertOp?.path).toMatch(/^\/packages\/(?:[^/]+\/){1,2}src\//);
    expect(index.createInsertOp?.path).not.toMatch(/index\.ts$|barrel/);
  });

  it("keys draw's own files by their repo-relative path, so a link resolves from the repo root", () => {
    expect(index.findSourceMatch?.path).toBe('/apps/draw/src/dev/sourceLookup.ts');
  });

  it('leaves tests out', () => {
    expect(Object.values(index).some((m) => /\.test\.tsx?$/.test(m.path))).toBe(false);
  });
});

describe('sourceIndexPlugin', () => {
  /** A dev server as far as the plugin's watcher reaches, with the index module loaded by a tab or not. */
  function serve(loaded: boolean) {
    const mod = { id: '\0virtual:weasel-source-index' };
    const watcher = Object.assign(new EventEmitter(), { add: vi.fn() });
    const server = {
      watcher,
      moduleGraph: { getModuleById: () => (loaded ? mod : undefined), invalidateModule: vi.fn() },
      reloadModule: vi.fn(async () => {}),
    };
    const plugin = sourceIndexPlugin({ repoRoot });
    (plugin.configureServer as (s: ViteDevServer) => void)(server as unknown as ViteDevServer);
    return { mod, watcher, server };
  }
  const draw = (rel: string) => resolve(repoRoot, 'apps/draw/src', rel);

  it('watches workspace package source even before a browser requests it', () => {
    const { watcher } = serve(false);
    expect(watcher.add).toHaveBeenCalledWith(expect.arrayContaining([
      resolve(repoRoot, 'apps/draw/src'), resolve(repoRoot, 'packages/geom/src'),
    ]));
  });

  it('pushes the new index to a tab that loaded it when a source file changes or is added', () => {
    const { mod, watcher, server } = serve(true);
    watcher.emit('change', draw('dev/sourceLookup.ts'));
    watcher.emit('add', draw('dev/newThing.ts'));
    expect(server.moduleGraph.invalidateModule).toHaveBeenCalledWith(mod);
    expect(server.reloadModule).toHaveBeenCalledTimes(2);
    expect(server.reloadModule).toHaveBeenCalledWith(mod);
  });

  it('pushes nothing when no tab loaded the index, or the file is not indexed source', () => {
    const unloaded = serve(false);
    unloaded.watcher.emit('change', draw('dev/sourceLookup.ts'));
    expect(unloaded.server.reloadModule).not.toHaveBeenCalled();
    const loaded = serve(true);
    loaded.watcher.emit('change', draw('dev/sourceLookup.test.ts'));
    loaded.watcher.emit('change', resolve(repoRoot, 'docs/TODO.md'));
    expect(loaded.server.reloadModule).not.toHaveBeenCalled();
  });
});
