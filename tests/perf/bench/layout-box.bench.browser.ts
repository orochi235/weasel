/**
 * What measuring an element's box costs, in Chromium: one `layoutBoxOf`, and one `clientToCanvas`, which a pointer
 * move pays through `contentBoxOf` (`dragPointOf`, `useClientToWorld`), on a bordered canvas nested 5, 15, and 30
 * elements deep, with no ancestor transformed and with one (the outermost, `scale(1.5)`). The third mode writes a
 * style to the canvas before each call, as a frame between two moves can, so the call resolves style afresh.
 *
 * `performance.now` is coarsened to 5 µs or more, so a sample is the mean over `BATCH` calls back to back, and the
 * median and p95 are of those means. Each case prints one `BENCH {json}` line with its raw per-call times in µs,
 * which the config writes to `WEASEL_PERF_OUT`. `ab.mjs` runs it on both sides of a change; README.md has the command.
 */
import { clientToCanvas, layoutBoxOf } from '@weasel-js/routing';
import { it } from 'vitest';

const DEPTHS = [5, 15, 30];
const BATCH = 400;
const SAMPLES = 150;
const WARM = 20;

function nest(depth: number, transformed: boolean): { outer: HTMLElement; canvas: HTMLCanvasElement } {
  const outer = document.createElement('div');
  outer.style.cssText = 'position:absolute;left:10px;top:10px;padding:1px';
  if (transformed) outer.style.transform = 'scale(1.5)';
  let at: HTMLElement = outer;
  for (let i = 1; i < depth; i++) {
    const d = document.createElement('div');
    d.style.padding = '1px';
    at = at.appendChild(d);
  }
  const canvas = at.appendChild(document.createElement('canvas'));
  canvas.width = 300;
  canvas.height = 150;
  canvas.style.cssText = 'display:block;border:1px solid black;outline:1px solid red';
  document.body.appendChild(outer);
  return { outer, canvas };
}

type Mode = 'layoutBoxOf' | 'clientToCanvas' | 'clientToCanvas after a style write';

function timesOf(canvas: HTMLCanvasElement, mode: Mode): number[] {
  let sink = 0;
  const colors = ['red', 'blue'];
  const call = (i: number) => {
    if (mode === 'layoutBoxOf') {
      sink += layoutBoxOf(canvas).width;
    } else {
      if (mode !== 'clientToCanvas') canvas.style.outlineColor = colors[i & 1] as string;
      sink += clientToCanvas(canvas, 100 + (i & 7), 80)?.[0] ?? 0;
    }
  };
  const times: number[] = [];
  for (let s = -WARM; s < SAMPLES; s++) {
    const t0 = performance.now();
    for (let i = 0; i < BATCH; i++) call(i);
    const us = ((performance.now() - t0) * 1000) / BATCH;
    if (s >= 0) times.push(us);
  }
  if (!Number.isFinite(sink)) throw new Error('a measurement came back unbounded');
  return times;
}

it('times measuring a box by depth and ancestor transform', () => {
  for (const transformed of [false, true]) {
    for (const depth of DEPTHS) {
      const { outer, canvas } = nest(depth, transformed);
      const scale = layoutBoxOf(canvas).scale.x;
      if (Math.abs(scale - (transformed ? 1.5 : 1)) > 1e-6) throw new Error(`depth ${depth}: scale ${scale}`);
      for (const mode of ['layoutBoxOf', 'clientToCanvas', 'clientToCanvas after a style write'] as const) {
        const name = `${mode}, depth ${depth}, ${transformed ? 'one ancestor scaled' : 'no transforms'}`;
        console.log(`BENCH ${JSON.stringify({ case: name, unit: 'us', times: timesOf(canvas, mode) })}`);
      }
      outer.remove();
    }
  }
}, 300_000);
