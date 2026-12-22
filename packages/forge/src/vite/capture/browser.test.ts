// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CAPTURE_CLOSED,
  type CaptureBrowser,
  captureAvailability,
  headlessShellPath,
  IDLE_CLOSE_MS,
  INSTALL_CHROMIUM,
  INSTALL_PLAYWRIGHT,
  launchCaptureBrowser,
  QUEUE_CAP,
  QUEUE_FULL,
  SHOT_DEADLINE_MS,
} from './browser';
import type { CapturePayload } from './payload';

const payload: CapturePayload = {
  story: 'ui-a--only',
  isolate: false,
  config: {},
  state: null,
  globals: {},
  overrides: {},
  playhead: null,
  box: { width: 100.5, height: 50 },
  layout: 'padded',
  dpr: 2,
  scroll: { left: 0, top: 0 },
  lab: { globals: {}, mode: 'light' },
  colorScheme: 'light',
};

interface FakeRoute {
  request(): { url(): string; method(): string; headers(): Record<string, string> };
  continue(): Promise<void>;
  abort(): Promise<void>;
  fulfill(response: unknown): Promise<void>;
}

/** What a route handler decided for a `method` request to `url`, and what it fulfilled the request with. */
async function route(
  handler: (route: FakeRoute) => unknown,
  url: string,
  method = 'GET',
  headers: Record<string, string> = {},
): Promise<{ decision: 'continue' | 'abort' | 'fulfill'; fulfilled?: { status: number; headers: Record<string, string> } }> {
  let decision: 'continue' | 'abort' | 'fulfill' | null = null;
  let fulfilled: { status: number; headers: Record<string, string> } | undefined;
  await handler({
    request: () => ({ url: () => url, method: () => method, headers: () => headers }),
    continue: async () => {
      decision = 'continue';
    },
    abort: async () => {
      decision = 'abort';
    },
    fulfill: async (response) => {
      decision = 'fulfill';
      fulfilled = response as typeof fulfilled;
    },
  });
  if (decision === null) throw new Error(`no decision for ${url}`);
  return { decision, fulfilled };
}

/** What a route handler decided for a request to `url`. */
async function decide(handler: (route: FakeRoute) => unknown, url: string): Promise<'continue' | 'abort' | 'fulfill'> {
  return (await route(handler, url)).decision;
}

/** A stand-in for Playwright recording what forge asks of it. `hold` keeps each screenshot pending until released;
 *  the first `hang` renders never settle. */
function fakePlaywright({ hold = false, hang = 0, holdClose = false, hangContextClose = false } = {}) {
  let hangs = hang;
  const closing: (() => void)[] = [];
  const launches: { closed: boolean; disconnect(): void; contextsClosed: number[] }[] = [];
  const pagesClosed: number[] = [];
  const contexts: number[] = [];
  const viewports: unknown[] = [];
  const media: unknown[] = [];
  const calls: string[] = [];
  const pending: (() => void)[] = [];
  const routes: ((route: FakeRoute) => unknown)[] = [];
  const sockets: ((url: URL) => boolean)[] = [];
  const contextOptions: unknown[] = [];
  const closeListeners: (() => void)[] = [];
  const page = {
    on: (event: string, listener: () => void) => {
      if (event === 'close') closeListeners.push(listener);
    },
    route: async (_pattern: string, handler: (route: FakeRoute) => unknown) => {
      routes.push(handler);
    },
    routeWebSocket: async (match: (url: URL) => boolean) => {
      sockets.push(match);
    },
    setViewportSize: async (size: unknown) => {
      viewports.push(size);
    },
    emulateMedia: async (options: unknown) => {
      media.push(options);
      calls.push('emulateMedia');
    },
    goto: async () => {
      calls.push('goto');
      return null;
    },
    waitForFunction: async () => null,
    evaluate: () => (hangs-- > 0 ? new Promise(() => {}) : Promise.resolve(undefined)),
    locator: () => ({
      screenshot: () =>
        hold
          ? new Promise<Buffer>((resolve) => pending.push(() => resolve(Buffer.from('png'))))
          : Promise.resolve(Buffer.from('png')),
    }),
    close: async () => {
      pagesClosed.push(1);
    },
  };
  const playwright = {
    chromium: {
      launch: async () => {
        const listeners: (() => void)[] = [];
        const record = { closed: false, disconnect: () => listeners.forEach((l) => l()), contextsClosed: [] as number[] };
        launches.push(record);
        return {
          on: (event: string, listener: () => void) => {
            if (event === 'disconnected') listeners.push(listener);
          },
          newContext: async (options: { deviceScaleFactor: number }) => {
            contexts.push(options.deviceScaleFactor);
            contextOptions.push(options);
            return {
              newPage: async () => page,
              close: async () => {
                if (hangContextClose && launches.length === 1) await new Promise(() => {});
                record.contextsClosed.push(options.deviceScaleFactor);
              },
            };
          },
          close: async () => {
            if (holdClose) await new Promise<void>((resolve) => closing.push(resolve));
            record.closed = true;
          },
        };
      },
    },
  };
  return {
    load: async () => playwright as never,
    launches,
    contexts,
    contextOptions,
    viewports,
    media,
    calls,
    pending,
    pagesClosed,
    routes,
    sockets,
    closePage: () => {
      for (const listener of closeListeners) listener();
    },
    /** Lets every Chromium close held by `holdClose` finish. */
    finishClosing: () => {
      for (const resolve of closing.splice(0)) resolve();
    },
  };
}

const launched = async (load: () => Promise<never>, fetchImpl?: typeof fetch): Promise<CaptureBrowser> => {
  const result = await launchCaptureBrowser(load, fetchImpl);
  if ('unavailable' in result) throw new Error(result.unavailable);
  return result;
};

afterEach(() => vi.useRealTimers());

describe('captureAvailability', () => {
  const withExecutable = (path: string) => async () => ({ chromium: { executablePath: () => path } }) as never;
  const fullBrowser = (playwright: { chromium: { executablePath(): string } }) => playwright.chromium.executablePath();

  it('says Pixels is available when Playwright loads and its Chromium is installed, launching nothing', async () => {
    expect(await captureAvailability(withExecutable(process.execPath), fullBrowser)).toEqual({ available: true });
  });

  it('asks for Playwright when it cannot be loaded', async () => {
    expect(await captureAvailability(() => Promise.reject(new Error('Cannot find package')))).toEqual({
      unavailable: INSTALL_PLAYWRIGHT,
    });
  });

  it('asks for Chromium when Playwright has none installed', async () => {
    expect(await captureAvailability(withExecutable('/no/such/chromium'), fullBrowser)).toEqual({ unavailable: INSTALL_CHROMIUM });
  });

  it('checks the headless shell a headless launch starts, not the full browser', async () => {
    const { chromium } = await import('playwright');
    const shell = headlessShellPath({ chromium } as never);
    expect(shell).not.toBe(chromium.executablePath());
    expect(shell).toMatch(/headless.shell/);
  });
});

describe('launchCaptureBrowser', () => {
  it('reports "install playwright" when Playwright cannot be loaded', async () => {
    expect(await launchCaptureBrowser(() => Promise.reject(new Error('Cannot find package')))).toEqual({
      unavailable: INSTALL_PLAYWRIGHT,
    });
  });

  it('reports a Chromium launch failure by its message', async () => {
    const load = async () => ({ chromium: { launch: () => Promise.reject(new Error('Executable doesn’t exist')) } }) as never;
    expect(await launchCaptureBrowser(load)).toEqual({ unavailable: 'Executable doesn’t exist' });
  });

  it('opens a fresh context for every capture at its DPR, so no storage carries over, and closes it after', async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://x/', payload);
    await browser.capture('http://x/', payload);
    await browser.capture('http://x/', { ...payload, dpr: 1 });
    expect(fake.contexts).toEqual([2, 2, 1]);
    expect(fake.launches[0]!.contextsClosed).toEqual([2, 2, 1]);
    expect(fake.viewports[0]).toEqual({ width: 101, height: 50 });
    expect(fake.launches).toHaveLength(1);
    await browser.close();
  });

  it("emulates the payload's color scheme before the page loads", async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://x/', { ...payload, colorScheme: 'dark' });
    await browser.capture('http://x/', payload);
    expect(fake.media).toEqual([{ colorScheme: 'dark' }, { colorScheme: 'light' }]);
    expect(fake.calls.slice(0, 2)).toEqual(['emulateMedia', 'goto']);
    await browser.close();
  });

  it('closes Chromium after 120 s idle, and starts one again for the next capture', async () => {
    vi.useFakeTimers();
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://x/', payload);
    await vi.advanceTimersByTimeAsync(IDLE_CLOSE_MS - 1);
    expect(fake.launches[0]!.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.launches[0]!.closed).toBe(true);

    await browser.capture('http://x/', payload);
    expect(fake.launches).toHaveLength(2);
    expect(fake.launches[1]!.closed).toBe(false);
    await browser.close();
    expect(fake.launches[1]!.closed).toBe(true);
  });

  it('starts no Chromium for a capture, nor finishes closing, until an idle Chromium has finished closing', async () => {
    vi.useFakeTimers();
    const fake = fakePlaywright({ holdClose: true });
    const browser = await launched(fake.load);
    await browser.capture('http://x/', payload);
    await vi.advanceTimersByTimeAsync(IDLE_CLOSE_MS);
    const next = browser.capture('http://x/', payload);
    await vi.advanceTimersByTimeAsync(0);
    expect(fake.launches).toHaveLength(1);
    fake.finishClosing();
    await next;
    expect(fake.launches).toHaveLength(2);
    expect(fake.launches[0]!.closed).toBe(true);

    await vi.advanceTimersByTimeAsync(IDLE_CLOSE_MS);
    let shut = false;
    const closing = browser.close().then(() => {
      shut = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(shut).toBe(false);
    fake.finishClosing();
    await closing;
    expect(fake.launches[1]!.closed).toBe(true);
  });

  it('starts a new Chromium for the next capture once the one it had disconnects', async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://localhost:5173/x', payload);
    fake.launches[0]!.disconnect();
    await browser.capture('http://localhost:5173/x', payload);
    expect(fake.launches).toHaveLength(2);
    expect(fake.contexts).toEqual([2, 2]);
    await browser.close();
  });

  it('fails a capture that has not finished in 20 s, closes its context, and takes the next', async () => {
    vi.useFakeTimers();
    const fake = fakePlaywright({ hang: 1 });
    const browser = await launched(fake.load);
    const stuck = browser.capture('http://x/', payload);
    const failed = expect(stuck).rejects.toThrow('capture took longer than 20 s');
    await vi.advanceTimersByTimeAsync(SHOT_DEADLINE_MS);
    await failed;
    expect(fake.launches[0]!.contextsClosed).toEqual([2]);

    await expect(browser.capture('http://x/', payload)).resolves.toEqual(Buffer.from('png'));
    await browser.close();
  });

  it('retires Chromium when a timed-out capture cannot close its context', async () => {
    vi.useFakeTimers();
    const fake = fakePlaywright({ hang: 1, hangContextClose: true });
    const browser = await launched(fake.load);
    const failed = expect(browser.capture('http://x/', payload)).rejects.toThrow('capture took longer than 20 s');
    const next = browser.capture('http://x/', payload);
    await vi.advanceTimersByTimeAsync(SHOT_DEADLINE_MS + 1_000);
    await failed;
    await expect(next).resolves.toEqual(Buffer.from('png'));
    expect(fake.launches).toHaveLength(2);
    expect(fake.launches[0]?.closed).toBe(true);
    await browser.close();
  });

  it('lets the capture page reach only the dev server it came from', async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://127.0.0.1:5173/__forge/capture.html', payload);
    const [handler] = fake.routes;
    expect(handler).toBeDefined();
    expect(await decide(handler!, 'http://127.0.0.1:5173/@id/virtual:forge/index.js')).toBe('continue');
    expect(await decide(handler!, 'http://10.0.0.1/any.png')).toBe('abort');
    expect(await decide(handler!, 'http://127.0.0.1:8080/other')).toBe('abort');
    expect(await decide(handler!, 'https://fonts.example.com/face.woff2')).toBe('abort');
    await browser.close();
  });

  it('lets the capture page reach the origins it is given as well, fetched from Node, and still nothing else', async () => {
    const fake = fakePlaywright();
    const fetched: string[] = [];
    const fetchImpl = (async (input: string) => {
      fetched.push(input);
      return new Response('ok');
    }) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('http://127.0.0.1:5173/__forge/capture.html', payload, ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']);
    const [handler] = fake.routes;
    expect(await decide(handler!, 'https://fonts.googleapis.com/css2?family=Oswald')).toBe('fulfill');
    expect(await decide(handler!, 'https://fonts.gstatic.com/s/oswald/v53/face.woff2')).toBe('fulfill');
    expect(await decide(handler!, 'http://127.0.0.1:5173/@id/virtual:forge/index.js')).toBe('continue');
    expect(await decide(handler!, 'https://fonts.example.com/face.woff2')).toBe('abort');
    expect(await decide(handler!, 'http://fonts.gstatic.com/s/face.woff2')).toBe('abort');
    expect(fetched).toEqual(['https://fonts.googleapis.com/css2?family=Oswald', 'https://fonts.gstatic.com/s/oswald/v53/face.woff2']);
    await browser.close();
  });

  it('blocks service workers, and ignores certificate errors only for a dev server served over https', async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://127.0.0.1:5173/__forge/capture.html', payload);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload);
    expect(fake.contextOptions).toEqual([
      { deviceScaleFactor: 2, ignoreHTTPSErrors: false, serviceWorkers: 'block' },
      { deviceScaleFactor: 2, ignoreHTTPSErrors: true, serviceWorkers: 'block' },
    ]);
    await browser.close();
  });

  it("closes every WebSocket but the dev server's own", async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://127.0.0.1:5173/__forge/capture.html', payload);
    const [denied] = fake.sockets;
    expect(denied!(new URL('ws://127.0.0.1:5173/?token=x'))).toBe(false);
    expect(denied!(new URL('ws://10.0.0.1:5173/'))).toBe(true);
    expect(denied!(new URL('ws://127.0.0.1:8080/'))).toBe(true);
    expect(denied!(new URL('wss://fonts.googleapis.com/'))).toBe(true);
    await browser.close();
  });

  it('lets vite open its HMR socket where the server serves HMR apart from the page', async () => {
    const fake = fakePlaywright();
    const browser = await launched(fake.load);
    await browser.capture('http://127.0.0.1:5173/__forge/capture.html', payload, [], 'ws://127.0.0.1:24678');
    const [denied] = fake.sockets;
    expect(denied!(new URL('ws://127.0.0.1:24678/'))).toBe(false);
    expect(denied!(new URL('ws://127.0.0.1:5173/'))).toBe(false);
    expect(denied!(new URL('ws://127.0.0.1:8080/'))).toBe(true);
    await browser.close();
  });

  it('fetches an allowlisted origin from Node under an https dev server, so its certificate is still checked', async () => {
    const fake = fakePlaywright();
    const fetched: string[] = [];
    const fetchImpl = (async (input: string) => {
      fetched.push(input);
      return new Response('font');
    }) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://fonts.gstatic.com']);
    const [handler] = fake.routes;
    expect(await decide(handler!, 'https://fonts.gstatic.com/s/face.woff2')).toBe('fulfill');
    expect(fetched).toEqual(['https://fonts.gstatic.com/s/face.woff2']);
    expect(await decide(handler!, 'https://127.0.0.1:5173/@vite/client')).toBe('continue');
    expect(await decide(handler!, 'https://fonts.example.com/face.woff2')).toBe('abort');
    await browser.close();
  });

  it.each(['http', 'https'])(
    'hands an allowlisted redirect back to the browser, and aborts one leaving the allowed origins, under an %s dev server',
    async (protocol) => {
      const fake = fakePlaywright();
      const fetched: { url: string; redirect?: RequestRedirect }[] = [];
      const hops: Record<string, string> = {
        'https://fonts.gstatic.com/s/face.woff2': '/s/v2/face.woff2',
        'https://fonts.gstatic.com/leak': 'http://10.0.0.1/secret',
      };
      const fetchImpl = (async (input: string, init?: RequestInit) => {
        fetched.push({ url: input, redirect: init?.redirect });
        const location = hops[input];
        return location ? new Response(null, { status: 302, headers: { location } }) : new Response('font');
      }) as typeof fetch;
      const browser = await launched(fake.load, fetchImpl);
      await browser.capture(`${protocol}://127.0.0.1:5173/__forge/capture.html`, payload, ['https://fonts.gstatic.com']);
      const [handler] = fake.routes;
      const { decision, fulfilled } = await route(handler!, 'https://fonts.gstatic.com/s/face.woff2');
      expect(decision).toBe('fulfill');
      expect(fulfilled?.status).toBe(302);
      expect(fulfilled?.headers).toEqual({ location: 'https://fonts.gstatic.com/s/v2/face.woff2' });
      expect(await decide(handler!, 'https://fonts.gstatic.com/leak')).toBe('abort');
      expect(fetched).toEqual([
        { url: 'https://fonts.gstatic.com/s/face.woff2', redirect: 'manual' },
        { url: 'https://fonts.gstatic.com/leak', redirect: 'manual' },
      ]);
      await browser.close();
    },
  );

  it('passes the cookies a redirect sets on to the browser, which sends them to its target', async () => {
    const fake = fakePlaywright();
    const fetchImpl = (async () =>
      new Response(null, {
        status: 302,
        headers: [
          ['location', '/image.png'],
          ['set-cookie', 'grant=1; Path=/'],
        ],
      })) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://img.example']);
    const [handler] = fake.routes;
    const { fulfilled } = await route(handler!, 'https://img.example/start');
    expect(fulfilled).toEqual({
      status: 302,
      headers: { location: 'https://img.example/image.png', 'set-cookie': 'grant=1; Path=/' },
    });
    await browser.close();
  });

  it('requests a redirect target once, when the browser follows the redirect, so a one-time URL still loads', async () => {
    const fake = fakePlaywright();
    const counts: Record<string, number> = {};
    const fetchImpl = (async (input: string) => {
      counts[input] = (counts[input] ?? 0) + 1;
      return input.endsWith('/a')
        ? new Response(null, { status: 302, headers: { location: '/b?token=once' } })
        : new Response('png');
    }) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://cdn.example']);
    const [handler] = fake.routes;
    const first = await route(handler!, 'https://cdn.example/a');
    const location = first.fulfilled?.headers.location;
    expect(location).toBe('https://cdn.example/b?token=once');
    expect((await route(handler!, location!)).fulfilled?.status).toBe(200);
    expect(counts).toEqual({ 'https://cdn.example/a': 1, 'https://cdn.example/b?token=once': 1 });
    await browser.close();
  });

  it('cancels the body of every redirect it follows or refuses, so no hop holds its connection', async () => {
    const fake = fakePlaywright();
    const canceled: string[] = [];
    const hops: Record<string, string> = {
      'https://a.example/x': '/y',
      'https://a.example/out': 'https://elsewhere.example/',
    };
    const fetchImpl = (async (input: string) => {
      const location = hops[input];
      if (!location) return new Response('ok');
      const body = new ReadableStream({ cancel: () => void canceled.push(input) });
      return new Response(body, { status: 302, headers: { location } });
    }) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://a.example']);
    const [handler] = fake.routes;
    expect(await decide(handler!, 'https://a.example/x')).toBe('fulfill');
    expect(await decide(handler!, 'https://a.example/out')).toBe('abort');
    expect(canceled).toEqual(['https://a.example/x', 'https://a.example/out']);
    await browser.close();
  });

  it('ends an allowlisted fetch whose response never finishes once its page closes, and aborts its request', async () => {
    const fake = fakePlaywright();
    let signal: AbortSignal | undefined;
    const fetchImpl = ((_input: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>((_, reject) => signal?.addEventListener('abort', () => reject(signal!.reason)));
    }) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://img.example']);
    const [handler] = fake.routes;
    const decided = route(handler!, 'https://img.example/slow.png');
    expect(signal?.aborted).toBe(false);
    fake.closePage();
    expect(signal?.aborted).toBe(true);
    expect((await decided).decision).toBe('abort');
    await browser.close();
  });

  it('serves a pass-through body without the encoding headers Node already decoded it from', async () => {
    const fake = fakePlaywright();
    const fetchImpl = (async () =>
      new Response('font', {
        headers: { 'content-type': 'font/woff2', 'content-encoding': 'gzip', 'content-length': '24', 'transfer-encoding': 'chunked' },
      })) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://fonts.gstatic.com']);
    const [handler] = fake.routes;
    const { fulfilled } = await route(handler!, 'https://fonts.gstatic.com/s/face.woff2');
    expect(fulfilled?.headers).toEqual({ 'content-type': 'font/woff2' });
    await browser.close();
  });

  it('passes every Set-Cookie header of an allowlisted response through, one per line as Playwright splits them', async () => {
    const fake = fakePlaywright();
    const fetchImpl = (async () =>
      new Response('ok', {
        headers: [
          ['content-type', 'text/plain'],
          ['set-cookie', 'session=1; Path=/'],
          ['set-cookie', 'csrf=2; Path=/'],
        ],
      })) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://api.example']);
    const [handler] = fake.routes;
    const { fulfilled } = await route(handler!, 'https://api.example/me');
    expect(fulfilled?.headers).toEqual({ 'content-type': 'text/plain', 'set-cookie': 'session=1; Path=/\ncsrf=2; Path=/' });
    await browser.close();
  });

  it('passes only GET and HEAD through to an allowlisted origin, and aborts anything else', async () => {
    const fake = fakePlaywright();
    const fetched: string[] = [];
    const fetchImpl = (async (_input: string, init?: RequestInit) => {
      fetched.push(init?.method ?? 'GET');
      return new Response(init?.method === 'HEAD' ? null : 'font');
    }) as typeof fetch;
    const browser = await launched(fake.load, fetchImpl);
    await browser.capture('https://127.0.0.1:5173/__forge/capture.html', payload, ['https://fonts.gstatic.com']);
    const [handler] = fake.routes;
    expect((await route(handler!, 'https://fonts.gstatic.com/s/face.woff2', 'HEAD')).decision).toBe('fulfill');
    expect((await route(handler!, 'https://fonts.gstatic.com/log', 'POST')).decision).toBe('abort');
    expect(fetched).toEqual(['HEAD']);
    await browser.close();
  });

  it('refuses a capture past eight outstanding, and takes captures one at a time', async () => {
    const fake = fakePlaywright({ hold: true });
    const browser = await launched(fake.load);
    const queued = Array.from({ length: QUEUE_CAP }, () => browser.capture('http://x/', payload));
    await expect(browser.capture('http://x/', payload)).rejects.toThrow(QUEUE_FULL);
    await vi.waitFor(() => expect(fake.pending).toHaveLength(1));
    // Only one screenshot is in flight; each next one starts once the one before it is done.
    for (let i = 0; i < QUEUE_CAP; i += 1) {
      await vi.waitFor(() => expect(fake.pending).toHaveLength(i + 1));
      fake.pending[i]!();
    }
    await expect(Promise.all(queued)).resolves.toHaveLength(QUEUE_CAP);
    const next = browser.capture('http://x/', payload);
    await vi.waitFor(() => expect(fake.pending).toHaveLength(QUEUE_CAP + 1));
    fake.pending[QUEUE_CAP]!();
    await expect(next).resolves.toEqual(expect.any(Buffer));
    await browser.close();
  });

  it('fails the captures still queued once closed, and every capture after, without starting Chromium again', async () => {
    const fake = fakePlaywright({ hold: true });
    const browser = await launched(fake.load);
    const first = browser.capture('http://x/', payload);
    const queued = browser.capture('http://x/', payload);
    await vi.waitFor(() => expect(fake.pending).toHaveLength(1));
    await browser.close();
    fake.pending[0]!();
    await first;
    await expect(queued).rejects.toThrow(CAPTURE_CLOSED);
    await expect(browser.capture('http://x/', payload)).rejects.toThrow(CAPTURE_CLOSED);
    expect(fake.launches).toHaveLength(1);
  });
});
