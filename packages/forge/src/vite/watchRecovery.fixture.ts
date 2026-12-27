import { mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createLogger, createServer, type HotPayload, type Plugin, type ViteDevServer } from 'vite';
import { vi } from 'vitest';
import { WATCH_LATENCY_MS } from './watchSettle';

/** The quiet check waits for silence, then runs every `QUIET_MS`; a loaded machine still gets there well inside this. */
export const PUSHED = { timeout: 10_000, interval: 20 };
export const QUIET_MS = 50;

export interface Started {
  root: string;
  server: ViteDevServer;
  get: (url: string, headers?: Record<string, string>) => Promise<string>;
  warnings: string[];
  pushed: HotPayload[];
}

/**
 * A dev server whose watcher ignores every `unreported` file under a fresh root (every `.ts` file unless a test names
 * others), so a write to one is a missed event every time rather than on a bad day.
 */
export async function start(plugins: Plugin[], files: Record<string, string>, hmr?: false, unreported = ['**/*.ts']): Promise<Started> {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-recovery-')));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  const warnings: string[] = [];
  const logger = createLogger('warn');
  logger.warn = (msg) => void warnings.push(msg);
  const server = await createServer({
    root,
    configFile: false,
    plugins,
    server: { middlewareMode: true, watch: { ignored: unreported }, ...(hmr === false ? { hmr } : {}) },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    customLogger: logger,
  });
  const http: Server = createHttpServer(server.middlewares);
  // One address on both sides: `localhost` lets fetch try `::1` for 250 ms and then a family nothing listens on.
  await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
  const { port } = http.address() as AddressInfo;
  const pushed: HotPayload[] = [];
  vi.spyOn(server.environments.client.hot, 'send').mockImplementation((payload: unknown) => {
    if (typeof payload === 'object' && payload !== null) pushed.push(payload as HotPayload);
  });
  cleanups.push(async () => {
    await new Promise((done) => http.close(done));
    await server.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });
  const get = async (url: string, headers: Record<string, string> = {}) => (await fetch(`http://127.0.0.1:${port}${url}`, { headers })).text();
  return { root, server, get, warnings, pushed };
}

export const cleanups: (() => Promise<void>)[] = [];
/** Closes what a test started; each test file runs it after every test. */
export const cleanUp = async () => {
  vi.restoreAllMocks();
  for (const cleanup of cleanups.splice(0)) await cleanup();
};

/** Rewrites `file` and moves its modification time a minute back, so the change shows on any filesystem's clock. */
export const save = (file: string, text: string) => {
  const { mtime } = statSync(file);
  writeFileSync(file, text);
  const earlier = new Date(mtime.getTime() - 60_000);
  utimesSync(file, earlier, earlier);
};

/** Waits until a change just made is past the wait a request gives the watcher's own event. */
export const outwait = () => new Promise((done) => setTimeout(done, WATCH_LATENCY_MS + 100));

/** Saves `file`, and waits until a request would leave the change to the watcher no longer. */
export const edit = async (file: string, text: string) => {
  save(file, text);
  await outwait();
};
