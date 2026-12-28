// @vitest-environment node
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { get as httpGet } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { uncacheWorkerModules } from './vitest-browser-cache.ts';

/** Fixes Cache-Control against any later `setHeader`, as vitest's browser server does. */
const pinned: Plugin = {
  name: 'pinned',
  configureServer(server) {
    server.middlewares.use((_req, res, next) => {
      res.setHeader('Cache-Control', 'private,max-age=31536000');
      const setHeader = res.setHeader.bind(res);
      res.setHeader = ((name: string, value: string) => (name === 'Cache-Control' ? res : setHeader(name, value))) as typeof res.setHeader;
      next();
    });
  },
};

describe.each([
  ['before', [uncacheWorkerModules(), pinned]],
  ['after', [pinned, uncacheWorkerModules()]],
])('uncacheWorkerModules, %s a middleware that pins the header', (_where, plugins) => {
  let root: string;
  let server: ViteDevServer;
  const get = (dest: string) => new Promise<{ cache?: string; body: string }>((resolve, reject) => {
    const { port } = server.httpServer!.address() as AddressInfo;
    httpGet({ host: '127.0.0.1', port, path: '/dep.js', headers: { 'sec-fetch-dest': dest } }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ cache: res.headers['cache-control'], body }));
    }).on('error', reject);
  });

  beforeAll(async () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'uncache-worker-')));
    writeFileSync(join(root, 'dep.js'), 'export default 1;\n');
    server = await createServer({
      root,
      configFile: false,
      plugins,
      server: { hmr: false, watch: null, host: '127.0.0.1', port: 0 },
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent',
    });
    await server.listen();
  });

  afterAll(async () => {
    await server.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });

  it("keeps a worker's import out of the cache", async () => {
    expect(await get('worker')).toEqual({ cache: 'no-store', body: expect.stringContaining('export default 1') });
  });

  it("leaves a page's import as it was", async () => {
    expect((await get('script')).cache).toBe('private,max-age=31536000');
  });
});
