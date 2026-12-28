// @vitest-environment node
import { renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, edit, outwait, PUSHED, QUIET_MS, start } from './watchRecovery.fixture';
import { watchRecovery } from './watchRecovery';

afterEach(cleanUp);

const CSS = ['**/*.css'];
const FILES = { 'sheet.css': "@import './part.css';\n", 'part.css': '.part { top: 0px; }\n' };

describe('watchRecovery on a file several modules hold', () => {
  it("keeps recovering what one variant of a stylesheet imports while only another has been served again", async () => {
    const inlineImportsMore: Plugin = {
      name: 'inline-imports-more',
      transform: { order: 'pre', handler: (code, id) => (id.endsWith('sheet.css?inline') ? `@import './extra.css';\n${code}` : undefined) },
    };
    const files = { ...FILES, 'extra.css': '.extra { top: 0px; }\n' };
    const { root, server, get, warnings } = await start([inlineImportsMore, watchRecovery({ quietMs: QUIET_MS })], files, undefined, CSS);
    await get('/sheet.css');
    expect(await get('/sheet.css?inline')).toContain('.extra');
    server.watcher.emit('change', join(root, 'sheet.css'));
    await get('/sheet.css');
    await edit(join(root, 'extra.css'), '.extra { top: 1px; }\n');
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('[watch] extra.css changed with no file event')]);
  });

  it('serves an unreported edit to an imported stylesheet after the server reads the importer raw', async () => {
    const { root, server, get } = await start([watchRecovery({ quietMs: Infinity })], FILES, undefined, CSS);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    await server.ssrLoadModule('/sheet.css?raw');
    expect(await get('/sheet.css')).toContain('top: 1px');
  });

  it('serves an unreported edit to an imported stylesheet after a page loads that stylesheet itself', async () => {
    const { root, get } = await start([watchRecovery({ quietMs: Infinity })], FILES, undefined, CSS);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await edit(join(root, 'part.css'), '.part { top: 1px; }\n');
    expect(await get('/part.css')).toContain('top: 1px');
    expect(await get('/sheet.css')).toContain('top: 1px');
  });

  it('pushes the return of a deleted stylesheet a page loaded itself, once a sheet importing it no longer does', async () => {
    const { root, get, warnings } = await start([watchRecovery({ quietMs: QUIET_MS })], FILES, undefined, CSS);
    await get('/part.css');
    await get('/sheet.css');
    rmSync(join(root, 'part.css'));
    await expect.poll(() => warnings, PUSHED).toEqual([expect.stringContaining('part.css was deleted')]);
    await edit(join(root, 'sheet.css'), '.sheet { left: 0px; }\n');
    expect(await get('/sheet.css')).toContain('left: 0px');
    // Vite's own handling of the replayed change discards the first transform, as the page's second request finds.
    await get('/sheet.css');
    await new Promise((done) => setTimeout(done, QUIET_MS * 4));
    writeFileSync(join(root, 'part.css'), '.part { top: 1px; }\n');
    await expect.poll(() => warnings, PUSHED).toContainEqual(expect.stringContaining('part.css was created'));
  });

  it("serves an importer's fresh text after an older-dated copy replaces its import while the importer is transformed", async () => {
    let replaced = false;
    const replaceOnce: Plugin = {
      name: 'replace-once',
      transform: {
        order: 'post',
        async handler(_code, id) {
          if (replaced || !id.endsWith('sheet.css')) return;
          replaced = true;
          await new Promise((done) => setTimeout(done, 20));
          renameSync(join(root, 'old.css'), join(root, 'part.css'));
        },
      },
    };
    const { root, get } = await start([replaceOnce, watchRecovery({ quietMs: Infinity })], { 'old.css': '.part { top: 1px; }\n', ...FILES }, undefined, CSS);
    utimesSync(join(root, 'old.css'), 1000, 1000);
    expect(await get('/sheet.css')).toContain('top: 0px');
    await outwait();
    expect(await get('/sheet.css')).toContain('top: 1px');
  });

  it("finds the edit that mends an imported stylesheet whose error failed the importer's next transform", async () => {
    const { root, server, get, warnings } = await start([watchRecovery({ quietMs: Infinity })], FILES, undefined, CSS);
    expect(await get('/sheet.css')).toContain('top: 0px');
    writeFileSync(join(root, 'part.css'), '.part { top: 1px;\n');
    for (const file of ['part.css', 'sheet.css']) server.watcher.emit('change', join(root, file));
    expect(await get('/sheet.css')).not.toContain('top: 1px');
    await edit(join(root, 'part.css'), '.part { top: 2px; }\n');
    expect(await get('/sheet.css')).toContain('top: 2px');
    expect(warnings).toEqual([expect.stringContaining('[watch] part.css changed with no file event')]);
  });
});
