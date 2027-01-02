/**
 * What a worker canvas stack's snapshot costs in a real browser: `snapshotStack` over one worker canvas and two page
 * canvases, 1920×1080, page canvases on 2D and on WebGL2 contexts. Timed whole (until the image is in, read back) and up
 * to the call's return (the part that runs before the worker answers), each per snapshot over runs of ten. Copied to a `*.browser.test.ts` outside
 * `packages/core/src` and run by `browser-bench-run.mjs stack-snapshot core`, which `tests/perf/ab.mjs` runs on both sides; this prints
 * its records on a `PERF_RECORDS ` line, which the runner writes to `$WEASEL_PERF_OUT`.
 */
import { it } from 'vitest';
import { snapshotStack, type StackSurface } from './src/canvas/renderWorker/workerStack';

const W = 1920, H = 1080;
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

function pageCanvas(kind: '2d' | 'webgl2', color: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  if (kind === '2d') {
    const c = canvas.getContext('2d')!;
    c.fillStyle = `rgb(${color}, 40, 90)`;
    c.fillRect(0, 0, W / 2, H / 2);
  } else {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: true })!;
    gl.clearColor(color / 255, 0.2, 0.4, 0.5);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  return canvas;
}

function worker(): StackSurface {
  const source = new OffscreenCanvas(W, H);
  source.getContext('2d')!.fillRect(0, 0, 100, 100);
  return {
    by: 'worker', run: { by: 'worker', ids: ['scene'] },
    client: { snapshot: () => createImageBitmap(source) } as never,
  };
}

const page = (canvas: HTMLCanvasElement): StackSurface => ({ by: 'page', run: { by: 'page', ids: ['top'] }, canvas, lease: null } as never);

it('stack snapshot', async () => {
  const records: { case: string; unit: 'ms'; times: number[] }[] = [];
  for (const kind of ['2d', 'webgl2'] as const) {
    const surfaces = [worker(), page(pageCanvas(kind, 200)), page(pageCanvas(kind, 60))];
    const whole: number[] = [];
    const call: number[] = [];
    // The browser's clock steps by 0.1 ms and canvas draws run on the GPU later, so each sample is ten snapshots in
    // a row, the last read back to the CPU, which waits for every draw the ten queued.
    const probe = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    for (let i = 0; i < 25; i++) {
      let calls = 0;
      const t0 = performance.now();
      let last: ImageBitmap | null = null;
      for (let k = 0; k < 10; k++) {
        const c0 = performance.now();
        const pending = snapshotStack(surfaces, W, H);
        calls += performance.now() - c0;
        last?.close();
        last = await pending;
      }
      probe.drawImage(last!, 0, 0, 1, 1);
      probe.getImageData(0, 0, 1, 1);
      last?.close();
      const t2 = performance.now();
      if (i >= 3) { call.push(calls / 10); whole.push((t2 - t0) / 10); }
    }
    records.push({ case: `snapshot, worker + 2 ${kind} page canvases ${W}x${H}: whole`, unit: 'ms', times: whole });
    records.push({ case: `snapshot, worker + 2 ${kind} page canvases ${W}x${H}: until the call returns`, unit: 'ms', times: call });
  }
  for (const r of records) console.log(`${r.case}: median ${median(r.times).toFixed(3)} ms`);
  console.log(`PERF_RECORDS ${JSON.stringify({ records })}`);
}, 120_000);
