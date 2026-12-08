/**
 * What the shape-following selection outline costs a frame, drawn the two
 * ways the overlay can draw it, over `WEASEL_PERF_COUNTS` (default `1,10,50`)
 * selected paths of 200 cubics each at 1280x800, dpr 2:
 *
 * - `traced`: each path's ink edge, built once, stroked outward.
 * - `grown`: the ink drawn, dilated on the GPU and cut back out; the same ink each frame.
 * - `grown moving`: the same, with the ink somewhere new each frame, as a drag draws it.
 *
 * Each frame also draws the paths themselves. Variants are timed interleaved:
 * the frame through a one-pixel read less the least frame, and timer-query GPU
 * time. Run with `npx playwright test -c tests/perf/playwright.config.ts selection-highlight`.
 * Raw runs are kept in `selection-highlight.runs.jsonl`. This reports; it does not gate.
 */
import { test, expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { isolate } from './lib/isolate';
import { metric, startRun } from './lib/result';
import type { Setup, VariantTiming } from './lib/selectionHighlight.page';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const W = 1280;
const H = 800;
const DPR = 2;
const COUNTS = (process.env.WEASEL_PERF_COUNTS ?? '1,10,50').split(',').map(Number);
const SAMPLES = Number(process.env.WEASEL_PERF_SAMPLES ?? 40);

const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const call = <T>(page: Page, fn: string, arg?: unknown) => page.evaluate(
  ([f, a]) => (globalThis as unknown as { __sh: Record<string, (x: unknown) => unknown> }).__sh[f](a),
  [fn, arg] as const,
) as Promise<T>;

test.setTimeout(1_800_000);

test('selection outline by how it is drawn and how much is selected', async ({ page, browser, browserName }) => {
  const run = startRun('selection-highlight', { viewport: `${W}x${H}`, dpr: DPR, counts: COUNTS, samples: SAMPLES });
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await isolate(page);
  await page.goto('/weasel/#animation');
  await page.waitForSelector('canvas');
  // The first import can send vite looking for dependencies, and it reloads the page once it has them.
  for (let attempt = 0; ; attempt++) {
    try {
      await page.evaluate(async (root) => {
        (globalThis as { __sh?: unknown }).__sh = await import(/* @vite-ignore */ `/weasel/@fs${root}/tests/perf/lib/selectionHighlight.page.ts`);
      }, repoRoot);
      break;
    } catch (e) {
      if (attempt >= 3 || !String(e).includes('Execution context was destroyed')) throw e;
      await page.waitForLoadState('load');
      await page.waitForSelector('canvas');
    }
  }
  const setup: Setup = { root: repoRoot, w: W, h: H, dpr: DPR, counts: COUNTS };
  const { glRenderer, timer } = await call<{ glRenderer: string; timer: boolean }>(page, 'init', setup);
  console.log(`\nSelection outline at ${W}x${H} dpr ${DPR}, on ${glRenderer}; timer query ${timer ? 'on' : 'absent'}\n`);
  const timed = await call<VariantTiming[]>(page, 'time', SAMPLES);
  await call(page, 'close');
  timed.forEach((t, i) => {
    const gpus = t.gpu.filter((x): x is number => x !== null);
    const net = med(t.net);
    const gpu = gpus.length ? med(gpus) : null;
    console.log(`  ${String(i + 1).padStart(2)}/${timed.length}  ${t.id.padEnd(16)}  ${net.toFixed(3).padStart(8)} ms/frame  gpu ${gpu === null ? '       -' : gpu.toFixed(3).padStart(8)}`);
    run.item(t.id, {
      net: metric(net, 'ms', `median of ${SAMPLES} single-frame samples less the least frame that draws`, t.net),
      ...(gpu === null ? {} : { gpu: metric(gpu, 'ms', 'median timer-query time of the frame', gpus) }),
    });
  });
  expect(errors, `page errors:\n${errors.join('\n')}`).toEqual([]);
  run.machine({ glRenderer, browser: `${browserName} ${browser.version()}` });
  run.write();
});
