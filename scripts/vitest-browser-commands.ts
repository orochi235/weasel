import type { BrowserCommand } from 'vitest/node';
import type {} from '@vitest/browser-playwright';
import type { Download, Page } from '@playwright/test';
import { createServer, type Server } from 'node:net';
import { waitForOwnFrame } from './vitest-own-frame.ts';
import { HOST_GPU_ARGS } from './chromium-gpu-args.ts';
import { noteNetworkChanged } from './lib/load-reruns.mjs';

// Server-side commands for the `browser` vitest project, reached from a test
// through `commands` in 'vitest/browser'. They run against the Playwright
// page and context the test's iframe lives in.

const downloads = new Map<string, Promise<Download | null>>();

/** Grant clipboard read and write to the test page's origin. */
const grantClipboard: BrowserCommand<[]> = async (ctx) => {
  await ctx.context.grantPermissions(['clipboard-read', 'clipboard-write']);
};

/** Start listening for the page's next download. Call before the action that
 *  triggers it; `takeDownload` collects it. */
const armDownload: BrowserCommand<[timeoutMs: number]> = async (ctx, timeoutMs) => {
  downloads.set(
    ctx.sessionId,
    ctx.page.waitForEvent('download', { timeout: timeoutMs }).catch(() => null),
  );
};

/** The download `armDownload` waited for, or null if none arrived in time. */
const takeDownload: BrowserCommand<[]> = async (ctx) => {
  const pending = downloads.get(ctx.sessionId);
  downloads.delete(ctx.sessionId);
  const download = await pending;
  if (!download) return null;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  await download.delete();
  return { filename: download.suggestedFilename(), text };
};

// Test files share the real clipboard, so a test that uses it holds this port while it does.
// A port, not a file: it holds off a second run on the machine too, and is freed when a run dies.
const CLIPBOARD_PORT = 47_611;
const clipboardHolds = new Map<string, Server>();

const listenOnce = (): Promise<Server | null> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', (err: NodeJS.ErrnoException) =>
      err.code === 'EADDRINUSE' ? resolve(null) : reject(err));
    server.listen(CLIPBOARD_PORT, '127.0.0.1', () => resolve(server));
  });

/** Take the machine's clipboard for this test, waiting for any other test that has it.
 *  `dropClipboard` gives it back. */
const holdClipboard: BrowserCommand<[timeoutMs: number]> = async (ctx, timeoutMs) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const server = await listenOnce();
    if (server) {
      clipboardHolds.set(ctx.sessionId, server);
      return;
    }
    if (Date.now() > deadline) throw new Error(`the clipboard was held for ${timeoutMs} ms (port ${CLIPBOARD_PORT})`);
    await new Promise((r) => setTimeout(r, 25));
  }
};

const dropClipboard: BrowserCommand<[]> = async (ctx) => {
  const server = clipboardHolds.get(ctx.sessionId);
  clipboardHolds.delete(ctx.sessionId);
  if (server) await new Promise((r) => server.close(r));
};

/** Run a full garbage collection in the renderer the test page lives in. Chromium only:
 *  elsewhere there is no CDP, and this does nothing. */
const collectGarbage: BrowserCommand<[]> = async (ctx) => {
  const engine = ctx.context.browser()?.browserType().name();
  if (engine && engine !== 'chromium') return;
  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  try {
    await cdp.send('HeapProfiler.collectGarbage');
  } finally {
    await cdp.detach();
  }
};

/** Turn the page's `forced-colors` emulation on (`'active'`, Windows high contrast) or off (`'none'`). */
const forcedColors: BrowserCommand<[mode: 'active' | 'none']> = async (ctx, mode) => {
  await ctx.page.emulateMedia({ forcedColors: mode });
};

/** Turn the page's `prefers-reduced-motion` emulation to `'reduce'` or back to `'no-preference'`. */
const reducedMotion: BrowserCommand<[mode: 'reduce' | 'no-preference']> = async (ctx, mode) => {
  await ctx.page.emulateMedia({ reducedMotion: mode });
};

/** Wait until vitest's own commands, `userEvent.keyboard` among them, find this file's frame. */
const settleFrame: BrowserCommand<[]> = async (ctx) => {
  if (ctx.testPath) await waitForOwnFrame(ctx.page, ctx.testPath);
};

// A test file can fail to load with only "Failed to fetch dynamically imported module", and vite logs
// neither a 404 nor an aborted request, so the page's own view of each failed load goes to stdout,
// stamped in the same epoch ms as the `browserv` query vitest puts on every test import.
const watchedPages = new WeakSet<Page>();
const LOADS = new Set(['script', 'document', 'stylesheet']);

/** Print every request of the test page that fails or answers 400 or more, once per page. */
const watchRequests: BrowserCommand<[]> = async (ctx) => {
  const page = ctx.page;
  if (watchedPages.has(page)) return;
  watchedPages.add(page);
  const log = (what: string, type: string, url: string) =>
    console.log(`weasel-request ${Date.now()} ${new Date().toISOString()} ${what} ${type} ${url}`);
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? 'failed';
    // A frame torn down mid-load aborts its images and fonts; only a module or page load matters here.
    if (failure === 'net::ERR_ABORTED' && !LOADS.has(request.resourceType())) return;
    if (failure === 'net::ERR_NETWORK_CHANGED') noteNetworkChanged();
    log(failure, request.resourceType(), request.url());
  });
  page.on('response', (response) => {
    if (response.status() < 400) return;
    log(String(response.status()), response.request().resourceType(), response.url());
  });
};

/** One step of a real mouse: a move to a client point of the test's frame, a
 *  press, or a release of the primary button. */
export type PointerStep =
  | { to: [x: number, y: number] }
  | { down: true }
  | { up: true }
  | { wheel: [dx: number, dy: number] };

type CommandContext = Parameters<BrowserCommand<[]>>[0];

/** Maps a client point of the test's frame to the page point the mouse moves to. */
async function frameToPage(ctx: CommandContext): Promise<(at: [number, number]) => [number, number]> {
  const frame = await ctx.frame();
  const element = await frame.frameElement();
  const box = await element.boundingBox();
  if (!box) throw new Error('the test frame has no box');
  // The orchestrator may scale the frame to fit; its client box is the unscaled one.
  const [width, left, top] = await element.evaluate(
    (el) => {
      const box = el as HTMLElement;
      return [box.clientWidth, box.clientLeft, box.clientTop] as const;
    },
  );
  const scale = box.width / (width + 2 * left);
  return ([x, y]) => [box.x + (left + x) * scale, box.y + (top + y) * scale];
}

/** Drive the real mouse through `steps`, as a person would: each move is one
 *  trusted `mousemove` and its pointer events, with the button state the steps
 *  before it left. */
const pointer: BrowserCommand<[steps: PointerStep[]]> = async (ctx, steps) => {
  const toPage = await frameToPage(ctx);
  for (const step of steps) {
    if ('to' in step) await ctx.page.mouse.move(...toPage(step.to));
    else if ('down' in step) await ctx.page.mouse.down();
    else if ('wheel' in step) await ctx.page.mouse.wheel(...step.wheel);
    else await ctx.page.mouse.up();
  }
};

/** Take the real mouse off the page. One tab runs many files and the mouse stays where the last left it, so
 *  whatever a later file draws under it is hovered: a menu bar with a menu open switches to the title there. */
const parkMouse: BrowserCommand<[]> = async (ctx) => {
  await ctx.page.mouse.move(-1, -1);
};

/** Two clicks at a client point of the test's frame, the first release's
 *  handling followed by a `stallMs` long task: the second click happens on time
 *  and is handled once the stall ends. */
const clickAcrossStall: BrowserCommand<[at: [number, number], stallMs: number]> = async (ctx, at, stallMs) => {
  const [x, y] = (await frameToPage(ctx))(at);
  const frame = await ctx.frame();
  const cdp = await ctx.page.context().newCDPSession(ctx.page);
  try {
    await frame.evaluate((ms) => {
      window.addEventListener('pointerup', () => {
        const end = performance.now() + ms;
        while (performance.now() < end) { /* the long task */ }
      }, { once: true });
    }, stallMs);
    // All four sent in one burst: a round trip between the clicks would put
    // the second outside the window whenever the runner is slow.
    const press = (clickCount: number) => [
      cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount }),
      cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount }),
    ];
    await Promise.all([...press(1), ...press(2)]);
  } finally {
    await cdp.detach();
  }
};

/** One render `renderInNode` made: its pixels, base64, or the message it rejected with. */
export type NodeRender = { width: number; height: number; base64: string } | { error: string };

/** What `renderInNode` returns: each render's result, and whether the host refused a render once
 *  disposed. */
export interface NodeRenders {
  images: NodeRender[];
  refusedAfterDispose: boolean;
}

/** Render each of `renders` through one `@weasel-js/headless` host, built from source, in a
 *  Chromium of its own launched from this Node process, on the rasterizer the browser project's is;
 *  then dispose it. `page` names the page script's entry under `packages/headless/src`, default
 *  the package's own. */
const renderInNode: BrowserCommand<[renders: object[], page?: string]> = async (_ctx, renders, page): Promise<NodeRenders> => {
  if (page !== undefined && !/^testing\/[\w-]+\.ts$/.test(page)) {
    throw new Error(`renderInNode: page must name a script in packages/headless/src/testing, got ${page}`);
  }
  const { headlessHost, headlessPageScript } = await import('./headless-source.ts');
  const [{ createNodeRasterHost }, pageScript] = await Promise.all([headlessHost(), headlessPageScript(page)]);
  const host = createNodeRasterHost({ pageScript, launch: { args: HOST_GPU_ARGS } });
  const images: NodeRender[] = [];
  try {
    for (const args of renders) {
      try {
        const image = await host.render(args as Parameters<typeof host.render>[0]);
        images.push({ width: image.width, height: image.height, base64: Buffer.from(image.data).toString('base64') });
      } catch (err) {
        images.push({ error: err instanceof Error ? err.message : String(err) });
      }
    }
  } finally {
    await host.dispose();
  }
  const refusedAfterDispose = await host.render(renders[0] as Parameters<typeof host.render>[0]).then(() => false, () => true);
  return { images, refusedAfterDispose };
};

export const browserCommands = {
  renderInNode,
  grantClipboard, holdClipboard, dropClipboard, armDownload, takeDownload, collectGarbage, settleFrame,
  watchRequests, pointer, parkMouse, clickAcrossStall, forcedColors, reducedMotion,
};

declare module 'vitest/browser' {
  interface BrowserCommands {
    grantClipboard: () => Promise<void>;
    holdClipboard: (timeoutMs: number) => Promise<void>;
    dropClipboard: () => Promise<void>;
    armDownload: (timeoutMs: number) => Promise<void>;
    takeDownload: () => Promise<{ filename: string; text: string } | null>;
    collectGarbage: () => Promise<void>;
    settleFrame: () => Promise<void>;
    watchRequests: () => Promise<void>;
    pointer: (steps: PointerStep[]) => Promise<void>;
    parkMouse: () => Promise<void>;
    clickAcrossStall: (at: [x: number, y: number], stallMs: number) => Promise<void>;
    renderInNode: (renders: object[], page?: string) => Promise<NodeRenders>;
    forcedColors: (mode: 'active' | 'none') => Promise<void>;
    reducedMotion: (mode: 'reduce' | 'no-preference') => Promise<void>;
  }
}
