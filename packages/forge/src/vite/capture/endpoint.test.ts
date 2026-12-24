// @vitest-environment node
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type IncomingMessage, request, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { forge } from '../plugin';
import type { CaptureBrowser } from './browser';
import { hmrSocketOf, ownOrigin, serveCapture, urlHost } from './endpoint';
import type { CapturePayload } from './payload';

const launch = vi.hoisted(() => vi.fn());
const availability = vi.hoisted(() => vi.fn());
vi.mock('./browser', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./browser')>();
  return { ...actual, launchCaptureBrowser: launch, captureAvailability: availability };
});
const real = await vi.importActual<typeof import('./browser')>('./browser');

const POLLED = { usePolling: true, interval: 50 };

// The entries import forge's and labkit's published modules, which a temp root cannot resolve.
const stubs: Plugin = {
  name: 'stub-weasel',
  enforce: 'pre',
  resolveId: (id) => (id.startsWith('@weasel-js/') ? `\0stub:${id}.js` : undefined),
  load: (id) => (id.startsWith('\0stub:') ? 'export const mountCapture = () => { globalThis.mounted = true; };\n' : undefined),
};

const story = (label: string) => `export default { title: 'ui/A' };\nexport const Only = { args: { label: '${label}' } };\n`;

const payload: CapturePayload = {
  story: 'ui-a--only',
  isolate: false,
  config: { label: 'Go' },
  state: null,
  globals: {},
  overrides: {},
  playhead: null,
  box: { width: 100, height: 50 },
  layout: 'padded',
  dpr: 1,
  scroll: { left: 0, top: 0 },
  lab: { globals: {}, mode: 'light' },
  colorScheme: 'light',
};

/** A real PNG signature followed by a counter, so each capture's bytes are its own. */
const pngNumbered = (n: number) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from([n])]);

const fakeBrowser = (capture = vi.fn(async () => pngNumbered(1))) =>
  ({ capture, close: vi.fn(async () => {}) }) satisfies CaptureBrowser;

describe('urlHost', () => {
  it('writes a socket address as a URL host: IPv6 bracketed, IPv4-mapped unwrapped, a zoned address as the loopback', () => {
    expect(urlHost('127.0.0.1')).toBe('127.0.0.1');
    expect(urlHost('::1')).toBe('[::1]');
    expect(urlHost('::ffff:10.0.0.5')).toBe('10.0.0.5');
    expect(urlHost('fe80::1%en0')).toBe('[::1]');
    expect(new URL(`http://${urlHost('fe80::1%en0')}:5173/`).port).toBe('5173');
  });
});

describe('capture endpoint', () => {
  let root: string;
  let server: ViteDevServer;
  let http: Server;
  let port: number;
  let url: string;
  /** Where vite's client connects under middleware mode with no socket configured. */
  const MIDDLEWARE_HMR = 'ws://127.0.0.1:24678';

  const start = async (base = '/', shell?: string, tls = false) => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-capture-')));
    writeFileSync(join(root, 'a.stories.tsx'), story('first'));
    if (shell) writeFileSync(join(root, 'forge.shell.tsx'), shell);
    server = await createServer({
      root,
      base,
      configFile: false,
      plugins: [stubs, forge({ stories: ['*.stories.tsx'], ...(shell ? { shellConfig: 'forge.shell.tsx' } : {}) })],
      server: { middlewareMode: true, watch: POLLED },
      appType: 'custom',
      optimizeDeps: { noDiscovery: true },
      logLevel: 'silent',
    });
    const middlewares = server.middlewares;
    // A host app's TLS server, as far as the endpoint can tell: an encrypted socket, with no `server.https` in vite.
    http = createHttpServer(tls ? (req, res) => (Object.assign(req.socket, { encrypted: true }), middlewares(req, res)) : middlewares);
    await new Promise<void>((done) => http.listen(0, '127.0.0.1', done));
    port = (http.address() as AddressInfo).port;
    url = `http://127.0.0.1:${port}${base}`;
  };
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${url}__forge/capture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  /** A POST with headers `fetch` will not let a caller write, `Host` among them. */
  const rawPost = (body: unknown, headers: Record<string, string>) =>
    new Promise<number>((resolve, reject) => {
      const req = request(`${url}__forge/capture`, { method: 'POST', headers }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on('error', reject);
      req.end(JSON.stringify(body));
    });

  beforeEach(() => {
    launch.mockReset();
    availability.mockReset();
    availability.mockResolvedValue({ available: true });
  });
  afterEach(async () => {
    await new Promise((done) => http?.close(done));
    await server?.close();
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  });

  it('reports itself unavailable without playwright, and answers a POST with 503', async () => {
    const missing = () => Promise.reject(new Error("Cannot find package 'playwright'"));
    availability.mockImplementation(() => real.captureAvailability(missing));
    launch.mockImplementation(() => real.launchCaptureBrowser(missing));
    await start();
    const status = await fetch(`${url}__forge/capture`);
    expect(status.status).toBe(200);
    expect(await status.json()).toEqual({ available: false, reason: 'install playwright' });

    const res = await post(payload);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ available: false, reason: 'install playwright' });
  });

  it('answers a GET without launching Chromium, and reports a launch failure on the first POST', async () => {
    launch.mockResolvedValue({ unavailable: 'Executable doesn’t exist' });
    await start();
    expect(await (await fetch(`${url}__forge/capture`)).json()).toEqual({ available: true });
    expect(launch).not.toHaveBeenCalled();

    const res = await post(payload);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ available: false, reason: 'Executable doesn’t exist' });
  });

  it('keeps answering a GET with a launch failure the install check cannot see, until a launch succeeds', async () => {
    launch.mockResolvedValue({ unavailable: 'missing libnss3.so' });
    await start();
    expect((await post(payload)).status).toBe(503);
    const status = async () => (await fetch(`${url}__forge/capture`)).json();
    expect(await status()).toEqual({ available: false, reason: 'missing libnss3.so' });

    launch.mockResolvedValue(fakeBrowser());
    expect(await status()).toEqual({ available: true });
    const launches = launch.mock.calls.length;
    expect(await status()).toEqual({ available: true });
    expect((await post(payload)).status).toBe(200);
    expect(launch).toHaveBeenCalledTimes(launches);
  });

  it('answers a malformed payload with 400, naming the field', async () => {
    launch.mockResolvedValue(fakeBrowser());
    await start();
    const res = await post({ ...payload, dpr: 9 });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.stringContaining('dpr') });
  });

  it('loads the capture page from its own socket, whatever Host the request names', async () => {
    const browser = fakeBrowser();
    launch.mockResolvedValue(browser);
    await start();
    const status = await rawPost(payload, { 'Content-Type': 'application/json', Host: '203.0.113.5:1234' });
    expect(status).toBe(200);
    expect(browser.capture).toHaveBeenCalledWith(`http://127.0.0.1:${port}/__forge/capture.html`, payload, [], MIDDLEWARE_HMR);
  });

  it("loads the capture page over TLS when a host app's TLS server mounts vite in middleware mode", async () => {
    const browser = fakeBrowser();
    launch.mockResolvedValue(browser);
    await start('/', undefined, true);
    const own = `https://127.0.0.1:${port}`;
    expect(await rawPost(payload, { 'Content-Type': 'application/json', Origin: own })).toBe(200);
    expect(browser.capture).toHaveBeenCalledWith(`${own}/__forge/capture.html`, payload, [], expect.anything());
  });

  it('answers a full queue as busy, with 429, not as captures being unavailable', async () => {
    launch.mockResolvedValue(fakeBrowser(vi.fn(async () => Promise.reject(new Error(real.QUEUE_FULL)))));
    await start();
    const res = await post(payload);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('1');
    expect(await res.json()).toEqual({ error: real.QUEUE_FULL });
  });

  it('refuses a POST that is not JSON with 415', async () => {
    launch.mockResolvedValue(fakeBrowser());
    await start();
    const res = await post(payload, { 'Content-Type': 'text/plain' });
    expect(res.status).toBe(415);
  });

  it('answers 413 once a body passes 16 MB, without reading the rest of it', async () => {
    launch.mockResolvedValue(fakeBrowser());
    await start();
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(`${url}__forge/capture`, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      });
      req.on('error', (err: NodeJS.ErrnoException) => (err.code === 'ECONNRESET' || err.code === 'EPIPE' ? undefined : reject(err)));
      // The request is never ended: a server reading to the end of the body would never answer.
      req.write(Buffer.alloc(16 * 1024 * 1024 + 1, 0x20));
    });
    expect(status).toBe(413);
    expect(launch).not.toHaveBeenCalled();
  });

  it('refuses a POST from another origin with 403, and takes one from its own', async () => {
    const browser = fakeBrowser();
    launch.mockResolvedValue(browser);
    await start();
    expect((await post(payload, { Origin: 'http://203.0.113.5:8080' })).status).toBe(403);
    expect(browser.capture).not.toHaveBeenCalled();
    expect((await post(payload, { Origin: `http://localhost:${port}` })).status).toBe(200);
    expect((await post(payload, { Origin: `http://127.0.0.1:${port}` })).status).toBe(200);
  });

  it('serves a cached capture without launching again, and captures afresh after a story edit', async () => {
    let n = 0;
    const browser = fakeBrowser(vi.fn(async () => pngNumbered((n += 1))));
    launch.mockResolvedValue(browser);
    await start();

    const first = await post(payload);
    expect(first.status).toBe(200);
    expect(first.headers.get('content-type')).toBe('image/png');
    const firstBytes = Buffer.from(await first.arrayBuffer());
    expect(firstBytes).toEqual(pngNumbered(1));
    expect(browser.capture).toHaveBeenCalledWith(`${url}__forge/capture.html`, payload, [], MIDDLEWARE_HMR);

    const again = await post(payload);
    expect(Buffer.from(await again.arrayBuffer())).toEqual(firstBytes);
    expect(browser.capture).toHaveBeenCalledTimes(1);
    expect(launch).toHaveBeenCalledTimes(1);

    // The client graph has to hold the story for vite to hand the edit to `hotUpdate`.
    await server.environments.client.transformRequest(join(root, 'a.stories.tsx'));
    writeFileSync(join(root, 'a.stories.tsx'), story('second'));
    await vi.waitFor(
      async () => {
        const res = await post(payload);
        expect(Buffer.from(await res.arrayBuffer())).toEqual(pngNumbered(2));
      },
      { timeout: 15_000, interval: 100 },
    );
    expect(browser.capture).toHaveBeenCalledTimes(2);
    expect(launch).toHaveBeenCalledTimes(1);

    await server.close();
    expect(browser.close).toHaveBeenCalledTimes(1);
  });

  it('launches no Chromium for a capture that arrives once the server is closing, and reports itself unavailable', async () => {
    const browser = fakeBrowser();
    launch.mockResolvedValue(browser);
    await start();
    expect((await post(payload)).status).toBe(200);
    await server.close();
    const late = await post({ ...payload, dpr: 2 });
    expect(late.status).toBe(503);
    expect(launch).toHaveBeenCalledTimes(1);
    expect(await (await fetch(`${url}__forge/capture`)).json()).toEqual({ available: false, reason: 'the dev server is closing' });
  });

  it("lets a capture load the origins the shell config's capture.allowOrigins lists", async () => {
    const browser = fakeBrowser();
    launch.mockResolvedValue(browser);
    const shell = `export default { capture: { allowOrigins: ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'] } };\n`;
    await start('/', shell);
    expect((await post(payload)).status).toBe(200);
    expect(browser.capture).toHaveBeenCalledWith(`${url}__forge/capture.html`, payload, [
      'https://fonts.googleapis.com',
      'https://fonts.gstatic.com',
    ], MIDDLEWARE_HMR);
  });

  it('captures an isolated story on the frame page', async () => {
    const browser = fakeBrowser();
    launch.mockResolvedValue(browser);
    await start();
    await post({ ...payload, isolate: true });
    expect(browser.capture).toHaveBeenCalledWith(`${url}__forge/capture-frame.html`, { ...payload, isolate: true }, [], MIDDLEWARE_HMR);
  });

  it('serves the capture pages under base', async () => {
    launch.mockResolvedValue(fakeBrowser());
    await start('/base/');
    const shell = await fetch(`${url}__forge/capture.html`);
    expect(shell.status).toBe(200);
    expect(shell.headers.get('content-type')).toBe('text/html');
    expect(await shell.text()).toContain('capture-entry.js');
    const frame = await fetch(`${url}__forge/capture-frame.html`);
    expect(await frame.text()).toContain('capture-frame-entry.js');
    expect((await fetch(`${url}__forge/capture`)).status).toBe(200);
    expect((await fetch(url.replace('/base/', '/') + '__forge/capture.html')).status).toBe(404);

    const entry = (await server.environments.client.transformRequest('virtual:forge/capture-entry.js'))?.code ?? '';
    expect(entry).toContain('mountCapture');
  });
});

describe('capture cache', () => {
  let http: Server | null = null;
  afterEach(() => void http?.close());

  /** Serves the endpoint alone, with `allowed` as its origins, on `listen`, and answers a POST of a payload, sent to
   *  `host`, by the PNG's last byte. */
  const serve = async (allowed: () => readonly string[], listen = '127.0.0.1') => {
    let handler: ((req: IncomingMessage, res: unknown, next: () => void) => void) | null = null;
    const vite = { middlewares: { use: (fn: typeof handler) => (handler = fn) }, config: { server: {} }, resolvedUrls: null };
    serveCapture(vite as never, '/', allowed);
    http = createHttpServer((req, res) => handler!(req, res, () => ((res.statusCode = 404), res.end())));
    await new Promise<void>((done) => http!.listen(0, listen, done));
    const { port } = http.address() as AddressInfo;
    return async (body: unknown, host = '127.0.0.1') => {
      const res = await fetch(`http://${host}:${port}/__forge/capture`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return new Uint8Array(await res.arrayBuffer()).at(-1);
    };
  };

  beforeEach(() => {
    let n = 0;
    launch.mockReset();
    launch.mockResolvedValue(fakeBrowser(vi.fn(async () => pngNumbered((n += 1)))));
  });

  it('captures a payload whose config holds the same keys in another order apart, since it renders in that order', async () => {
    const post = await serve(() => []);
    expect(await post({ ...payload, config: { a: 1, b: 2 } })).toBe(1);
    expect(await post({ ...payload, config: { b: 2, a: 1 } })).toBe(2);
    expect(await post({ ...payload, config: { a: 1, b: 2 } })).toBe(1);
  });

  it('captures a payload again once the origins it may load change', async () => {
    let allowed = ['https://fonts.example.test'];
    const post = await serve(() => allowed);
    expect(await post(payload)).toBe(1);
    expect(await post(payload)).toBe(1);
    allowed = [];
    expect(await post(payload)).toBe(2);
  });

  it("captures a payload again for a request on another of the server's addresses, which the page renders at", async () => {
    const post = await serve(() => [], '::');
    expect(await post(payload, '127.0.0.1')).toBe(1);
    expect(await post(payload, '[::1]')).toBe(2);
    expect(await post(payload, '127.0.0.1')).toBe(1);
  });
});

it('waits for the same browser shutdown when endpoint close is called twice', async () => {
  type Handler = (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => void;
  let handle: Handler | undefined;
  const server = { middlewares: { use: (handler: Handler) => { handle = handler; } }, config: { server: {} } };
  const endpoint = serveCapture(server as unknown as ViteDevServer, '/');
  let release!: () => void;
  const shutdown = new Promise<void>((resolve) => { release = resolve; });
  const browser = { ...fakeBrowser(), close: vi.fn(() => shutdown) };
  launch.mockResolvedValue(browser);
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(payload))]), {
    headers: { 'content-type': 'application/json' },
    method: 'POST',
    url: '/__forge/capture',
    socket: { localPort: 5173 },
  });
  await new Promise<void>((resolve, reject) => {
    const res = { setHeader() {}, end: () => resolve() };
    handle!(req as unknown as IncomingMessage, res as unknown as ServerResponse, reject);
  });

  const first = endpoint.close();
  const second = endpoint.close();
  release();
  await Promise.all([first, second]);
  expect(second).toBe(first);
  expect(browser.close).toHaveBeenCalledOnce();
});

describe('ownOrigin', () => {
  it('recognizes browser-confirmed same-origin HTTPS behind a TLS-terminating proxy', () => {
    const server = { config: { server: { allowedHosts: ['dev.test'] }, preview: {} }, resolvedUrls: null } as ViteDevServer;
    const requestWith = (site?: string) => ({ headers: { 'sec-fetch-site': site }, socket: { localAddress: '127.0.0.1', localPort: 5173 } }) as IncomingMessage;
    expect(ownOrigin('https://dev.test', requestWith('same-origin'), 'http', server)).toBe(true);
    for (const site of ['same-site', 'cross-site', undefined]) {
      expect(ownOrigin('https://dev.test', requestWith(site), 'http', server)).toBe(false);
    }
    expect(ownOrigin('http://dev.test', requestWith('same-origin'), 'http', server)).toBe(false);
  });

  const server = { resolvedUrls: null, config: { server: {}, preview: {} } } as unknown as ViteDevServer;
  const reqOn = (localPort: number, localAddress = '127.0.0.1') => ({ headers: {}, socket: { localAddress, localPort } }) as unknown as IncomingMessage;

  it("takes a page served on its protocol's default port, whose Origin names no port", () => {
    expect(ownOrigin('http://127.0.0.1', reqOn(80), 'http', server)).toBe(true);
    expect(ownOrigin('http://localhost', reqOn(80), 'http', server)).toBe(true);
    expect(ownOrigin('https://localhost', reqOn(443), 'https', server)).toBe(true);
    expect(ownOrigin('http://localhost', reqOn(8080), 'http', server)).toBe(false);
  });

  it('takes a page at any name the host check accepts for this server, on its port, and no other', () => {
    const named = {
      resolvedUrls: null,
      config: { server: { allowedHosts: ['dev.test'], origin: 'https://proxy.example' }, preview: {} },
    } as unknown as ViteDevServer;
    expect(ownOrigin('http://app.localhost:5173', reqOn(5173), 'http', named)).toBe(true);
    expect(ownOrigin('http://dev.test:5173', reqOn(5173), 'http', named)).toBe(true);
    expect(ownOrigin('http://proxy.example:5173', reqOn(5173), 'http', named)).toBe(true);
    expect(ownOrigin('https://proxy.example', reqOn(5173), 'http', named)).toBe(true);
    expect(ownOrigin('http://dev.test:8080', reqOn(5173), 'http', named)).toBe(false);
    expect(ownOrigin('http://evil.test:5173', reqOn(5173), 'http', named)).toBe(false);
    expect(ownOrigin('http://203.0.113.5:5173', reqOn(5173), 'http', named)).toBe(false);
  });
});

describe('hmrSocketOf', () => {
  const page = new URL('http://127.0.0.1:5173/__forge/capture.html');

  it("names the page's own origin when HMR is not configured apart", () => {
    expect(hmrSocketOf(page, {})).toBe('ws://127.0.0.1:5173');
    expect(hmrSocketOf(new URL('https://localhost/'), { hmr: true })).toBe('wss://localhost');
    expect(hmrSocketOf(page, { hmr: false })).toBeUndefined();
    expect(hmrSocketOf(page, { ws: false })).toBeUndefined();
  });

  it("falls back to the page's host and protocol for an empty one, as vite's client does", () => {
    expect(hmrSocketOf(page, { hmr: { host: '', protocol: '' } })).toBe('ws://127.0.0.1:5173');
  });

  it("follows vite's client to a configured HMR port, client port, host and protocol", () => {
    expect(hmrSocketOf(page, { hmr: { port: 24678 } })).toBe('ws://127.0.0.1:24678');
    expect(hmrSocketOf(page, { hmr: { port: 24678, clientPort: 443, protocol: 'wss', host: 'dev.example' } })).toBe('wss://dev.example');
    expect(hmrSocketOf(page, { hmr: true, ws: { port: 24679 } })).toBe('ws://127.0.0.1:24679');
  });

  it("names vite's own HMR port in middleware mode, unless the socket is handed a server", () => {
    expect(hmrSocketOf(page, { middlewareMode: true })).toBe('ws://127.0.0.1:24678');
    expect(hmrSocketOf(page, { middlewareMode: true, hmr: {} })).toBe('ws://127.0.0.1:24678');
    expect(hmrSocketOf(page, { middlewareMode: true, ws: { server: {} as never } })).toBe('ws://127.0.0.1:5173');
  });
});
