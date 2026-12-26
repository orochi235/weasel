import { resolve } from 'node:path';
import { createServer } from 'vite';
import { describe, expect, it } from 'vitest';
import { forge } from '@weasel-js/forge/vite';
import { breadcrumb } from '../../packages/forge/src/shell/breadcrumb';
import { csfChecks, smokeStory, smokeTrial } from './e2e/stories.mjs';
import { stories } from './viteShared';

/** Every story the workshop's index holds, by id, read by forge's own plugin over the workshop's story globs. */
async function indexed(): Promise<Map<string, { id: string; title: string; name: string }>> {
  const server = await createServer({
    root: resolve(import.meta.dirname, '../..'),
    configFile: false,
    plugins: [forge({ stories })],
    server: { middlewareMode: true, watch: null },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  try {
    const index = (await server.ssrLoadModule('virtual:forge/index.js')) as { default: { id: string; title: string; name: string }[] };
    return new Map(index.default.map((entry) => [entry.id, entry]));
  } finally {
    await server.close();
  }
}

describe("forge's headless checks", () => {
  it('open only stories the workshop holds', async () => {
    const ids = await indexed();
    expect([smokeStory, ...csfChecks.map((c) => c.id)].filter((id) => !ids.has(id))).toEqual([]);
    // smoke.mjs finds the trial by the region labkit names `Trial <breadcrumb>`.
    expect(breadcrumb(ids.get(smokeStory)!)).toBe(smokeTrial);
  }, 60_000);
});
