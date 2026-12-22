import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, BrowserContext, Page, Route } from 'playwright';
import { messageOf } from '../../messageOf.ts';
import type { CapturePayload } from './payload.ts';

/** Headless Chromium, taking screenshots of capture pages one at a time. */
export interface CaptureBrowser {
  /** A PNG of `url` rendering `payload`, loading nothing but `url`'s own origin and `allow`, and opening no WebSocket
   *  but to `url`'s origin and `hmr`, where vite's client connects when its HMR is served elsewhere. Rejects with
   *  `QUEUE_FULL` while `QUEUE_CAP` captures are outstanding, and with `CAPTURE_CLOSED` once closed. */
  capture(url: string, payload: CapturePayload, allow?: readonly string[], hmr?: string): Promise<Buffer>;
  close(): Promise<void>;
}

export const IDLE_CLOSE_MS = 120_000;
/** How long one capture may take, page load included, before it fails and frees the queue. */
export const SHOT_DEADLINE_MS = 20_000;
const CONTEXT_CLOSE_GRACE_MS = 1_000;
export const QUEUE_CAP = 8;
export const QUEUE_FULL = 'capture queue is full';
export const CAPTURE_CLOSED = 'capture browser is closed';
export const INSTALL_PLAYWRIGHT = 'install playwright';
export const INSTALL_CHROMIUM = 'install Chromium for Playwright: npx playwright install chromium';

type Playwright = typeof import('playwright');
type Load = () => Promise<Playwright>;

// Not `import()`: a dev config reloaded through vite's module runner can no longer load lazily (docs/traps/build-dev.md).
const loadPlaywright: Load = async () => createRequire(import.meta.url)('playwright') as Playwright;

/** What a capture page exposes once it has mounted. */
interface CaptureWindow {
  __forgeCapture?: { render(payload: CapturePayload): Promise<void> };
}

/** Playwright's browser registry, which names every executable it installs. */
interface Registry {
  findExecutable(name: string): { executablePath(): string | undefined } | undefined;
}

/** The modules that have held Playwright's registry, newest first: the bundle holds it a level deeper. */
const REGISTRY_MODULES = ['playwright-core/lib/coreBundle', 'playwright-core/lib/server/registry/index'];

const isRegistry = (value: unknown): value is Registry =>
  typeof (value as Partial<Registry> | undefined)?.findExecutable === 'function';

/**
 * The executable `chromium.launch({ headless: true })` starts: Playwright's headless shell, which only its registry
 * names, or the full browser's when no registry this knows can be read.
 */
export function headlessShellPath(playwright: Playwright): string {
  try {
    const fromPlaywright = createRequire(createRequire(import.meta.url).resolve('playwright'));
    for (const id of REGISTRY_MODULES) {
      let found: unknown;
      try {
        found = (fromPlaywright(id) as { registry?: unknown }).registry;
      } catch {
        continue;
      }
      const registry = isRegistry(found) ? found : (found as { registry?: unknown } | undefined)?.registry;
      if (!isRegistry(registry)) continue;
      const path = registry.findExecutable('chromium-headless-shell')?.executablePath();
      if (path) return path;
    }
  } catch {
    // No resolvable Playwright to ask: fall through to the full browser.
  }
  return playwright.chromium.executablePath();
}

/** Whether a capture could start, without starting Chromium: Playwright loads and the Chromium its headless launch
 *  starts is installed. */
export async function captureAvailability(
  load: Load = loadPlaywright,
  executableOf: (playwright: Playwright) => string = headlessShellPath,
): Promise<{ available: true } | { unavailable: string }> {
  let playwright: Playwright;
  try {
    playwright = await load();
  } catch {
    return { unavailable: INSTALL_PLAYWRIGHT };
  }
  let executable: string;
  try {
    executable = executableOf(playwright);
  } catch (err) {
    return { unavailable: messageOf(err) };
  }
  return existsSync(executable) ? { available: true } : { unavailable: INSTALL_CHROMIUM };
}

/** Headers describing the body as it came over the wire, which Node's fetch has already decoded. */
const WIRE_HEADERS = new Set(['content-encoding', 'content-length', 'transfer-encoding']);

/** `headers` as `route.fulfill` takes them: without the wire headers, and every `set-cookie` on a line of its own,
 *  which Playwright splits back into one header each. */
function fulfilledHeaders(headers: Headers): Record<string, string> {
  const out = Object.fromEntries([...headers].filter(([name]) => !WIRE_HEADERS.has(name) && name !== 'set-cookie'));
  const cookies = headers.getSetCookie();
  if (cookies.length > 0) out['set-cookie'] = cookies.join('\n');
  return out;
}

/**
 * A request to an allowlisted origin, fetched from Node so its certificate is checked even when the page's context
 * ignores certificate errors. Only GET and HEAD pass. A redirect goes back to the browser as it came, its cookies
 * included, once its target's origin passes `reach`: the browser follows it through the route again, so each URL is
 * requested once and the browser keeps its own redirect limit and credential rules. `signal` ends the fetch once the
 * page closes, so a response that never finishes does not outlive its capture.
 */
async function passThrough(route: Route, reach: (origin: string) => boolean, fetchImpl: typeof fetch, signal: AbortSignal): Promise<void> {
  const request = route.request();
  const method = request.method();
  if (method !== 'GET' && method !== 'HEAD') return route.abort();
  try {
    const url = request.url();
    const response = await fetchImpl(url, { method, headers: request.headers(), redirect: 'manual', signal });
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location !== null) {
      await response.body?.cancel().catch(() => {});
      const next = new URL(location, url);
      if (!reach(next.origin)) return await route.abort();
      return await route.fulfill({ status: response.status, headers: { ...fulfilledHeaders(response.headers), location: next.href } });
    }
    return await route.fulfill({
      status: response.status,
      headers: fulfilledHeaders(response.headers),
      body: Buffer.from(await response.arrayBuffer()),
    });
  } catch {
    // The page may be closed already, and its route with it.
    await route.abort().catch(() => {});
  }
}

/**
 * Lets `page` reach nothing but the server `url` came from and the origins in `allow`, whatever a story or an
 * override asks it to load, and open no WebSocket but that server's own. The server's own redirects are trusted as
 * its proxy is: it can already fetch anything on the page's behalf.
 */
async function guard(page: Page, url: string, allow: readonly string[], hmr: string | undefined, fetchImpl: typeof fetch): Promise<void> {
  const own = new URL(url);
  const secure = own.protocol === 'https:';
  const reach = new Set([...allow, own.origin]);
  const closed = new AbortController();
  page.on('close', () => closed.abort());
  await page.route('**/*', (route) => {
    const origin = new URL(route.request().url()).origin;
    if (origin === own.origin) return route.continue();
    if (!reach.has(origin)) return route.abort();
    return passThrough(route, (o) => reach.has(o), fetchImpl, closed.signal);
  });
  // Only vite's own client socket connects: closing it would have the client reload the page mid-capture.
  const sockets = new Set([`${secure ? 'wss:' : 'ws:'}//${own.host}`, ...(hmr ? [hmr] : [])]);
  await page.routeWebSocket(
    (u) => !sockets.has(`${u.protocol}//${u.host}`),
    (ws) => ws.close(),
  );
}

async function closeContext(context: BrowserContext): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), CONTEXT_CLOSE_GRACE_MS);
  });
  try {
    return await Promise.race([context.close().then(() => true, () => false), expired]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads Playwright and starts Chromium, or says why it cannot. Chromium closes after `IDLE_CLOSE_MS` with nothing
 * to capture and starts again for the next capture, so there is never more than one.
 */
export async function launchCaptureBrowser(
  load: Load = loadPlaywright,
  fetchImpl: typeof fetch = fetch,
): Promise<CaptureBrowser | { unavailable: string }> {
  let playwright: Playwright;
  try {
    playwright = await load();
  } catch {
    return { unavailable: INSTALL_PLAYWRIGHT };
  }
  let first: Browser;
  try {
    first = await playwright.chromium.launch({ headless: true });
  } catch (err) {
    return { unavailable: messageOf(err) };
  }

  let chromium: Promise<Browser> | null = null;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let outstanding = 0;
  let tail: Promise<unknown> = Promise.resolve();
  let closed = false;
  /** Every Chromium `shut` has let go of, closed: a launch waits for it, so there is never more than one. */
  let closing: Promise<void> = Promise.resolve();

  const shut = (): Promise<void> => {
    clearTimeout(idle);
    const open = chromium;
    chromium = null;
    if (open) closing = open.then((b) => b.close()).catch(() => {});
    return closing;
  };
  const arm = () => {
    clearTimeout(idle);
    idle = setTimeout(() => void shut(), IDLE_CLOSE_MS);
    idle.unref?.();
  };
  /** Makes `launching` the browser captures use, until it fails to start or disconnects. */
  const adopt = (launching: Promise<Browser>): Promise<Browser> => {
    chromium = launching;
    const drop = () => {
      if (chromium !== launching) return;
      chromium = null;
    };
    launching.then((b) => b.on('disconnected', drop), drop);
    return launching;
  };
  const browser = (): Promise<Browser> => {
    if (closed) return Promise.reject(new Error(CAPTURE_CLOSED));
    return chromium ?? adopt(closing.then(() => playwright.chromium.launch({ headless: true })));
  };
  const render = async (page: Page, payload: CapturePayload, url: string, allow: readonly string[], hmr: string | undefined): Promise<Buffer> => {
    await guard(page, url, allow, hmr, fetchImpl);
    await page.setViewportSize({ width: Math.ceil(payload.box.width), height: Math.ceil(payload.box.height) });
    await page.emulateMedia({ colorScheme: payload.colorScheme });
    await page.goto(url);
    await page.waitForFunction(() => (window as CaptureWindow).__forgeCapture !== undefined);
    await page.evaluate((p) => (window as CaptureWindow).__forgeCapture!.render(p), payload);
    return page.locator('[data-fg-capture]').screenshot({ type: 'png' });
  };
  /** One capture in a context of its own, so it starts from clean storage, failed and its context closed once
   *  `SHOT_DEADLINE_MS` passes, so a render that never settles cannot hold the queue. A context's scale factor is
   *  fixed when it is made, and certificate errors are ignored only for an https dev server's self-signed one. */
  const shoot = async (url: string, payload: CapturePayload, allow: readonly string[], hmr: string | undefined): Promise<Buffer> => {
    let context: BrowserContext | null = null;
    let late = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`capture took longer than ${SHOT_DEADLINE_MS / 1000} s`)), SHOT_DEADLINE_MS);
    });
    const opening = browser();
    const work = (async () => {
      const made = await (await opening).newContext({
        deviceScaleFactor: payload.dpr,
        ignoreHTTPSErrors: url.startsWith('https:'),
        serviceWorkers: 'block',
      });
      context = made;
      if (late) {
        void made.close().catch(() => {});
        throw new Error('capture timed out');
      }
      return render(await made.newPage(), payload, url, allow, hmr);
    })();
    try {
      return await Promise.race([work, deadline]);
    } finally {
      late = true;
      clearTimeout(timer);
      // Closing the context rejects whatever of the capture is still waiting on its page.
      const made = context as BrowserContext | null;
      if (made && !(await closeContext(made)) && chromium === opening) void shut();
    }
  };

  adopt(Promise.resolve(first));
  arm();
  return {
    capture(url, payload, allow = [], hmr) {
      if (closed) return Promise.reject(new Error(CAPTURE_CLOSED));
      if (outstanding >= QUEUE_CAP) return Promise.reject(new Error(QUEUE_FULL));
      outstanding += 1;
      clearTimeout(idle);
      const run = tail.then(() => shoot(url, payload, allow, hmr));
      tail = run.catch(() => {});
      return run.finally(() => {
        outstanding -= 1;
        if (outstanding === 0 && !closed) arm();
      });
    },
    async close() {
      closed = true;
      await shut();
    },
  };
}
