/**
 * What a gradient costs a frame on WebGL and WebGPU, 2560×1600 device pixels, for `tests/perf/ab.mjs`: many full-canvas
 * layers of each kind of gradient, where nearly all the time is fragments; a solid and a pattern drawn the same way, which
 * share the batch program and read no ramp; small gradients; and ramps made anew each frame.
 * Run by `browser-bench-run.mjs gradient-fill renderer`, which copies it to a `*.browser.test.ts`.
 */
import { afterAll, it } from 'vitest';
import { PATH_L as L, PATH_M as M, PATH_Z as Z } from '@weasel-js/geom';
import type { GradientPaint, Paint } from '@weasel-js/paint';
import type { DrawCommand } from './src/DrawCommand';
import { registerTexture } from './src/index';
import { closeBackends, openBackends, releaseDevice } from './src/testing/parityHarness';
import { stencilledEvenOdd } from './src/testing/stencilledEvenOdd';

const W = 1280, H = 800, DPR = 2;
const LAYERS = 40, SMALL = 2000;
const WARMUP = 3, SAMPLES = 15, BURST = 4;

const hex = (n: number) => (n % 256).toString(16).padStart(2, '0');
const stops = (count: number, seed = 0): GradientPaint['stops'] => Array.from({ length: count }, (_, i) => (
  { offset: i / (count - 1), color: `#${hex(i * 67 + seed * 31 + 40)}${hex(i * 151 + seed * 7 + 90)}${hex(i * 37 + (seed >> 8) + 160)}` }));
/** `count` jumps, `count + 1` bands of a flat color each. */
const hard = (count: number): GradientPaint['stops'] => stops(count + 1).flatMap((stop, i) => (
  [i, i + 1].map((k) => ({ offset: k / (count + 1), color: (stop as { color: string }).color }))));
const linear = (s: GradientPaint['stops'], rest = {}, w = W) => ({ kind: 'linear-gradient', units: 'local', from: { x: 0, y: 0 }, to: { x: w, y: w / 3 }, stops: s, opacity: 0.5, ...rest }) as Paint;
const radial = (s: GradientPaint['stops'], rest = {}) => ({ kind: 'radial-gradient', units: 'local', center: { x: W / 2, y: H / 2 }, radius: W / 2, stops: s, opacity: 0.5, ...rest }) as Paint;
const conic = (s: GradientPaint['stops'], rest = {}) => ({ kind: 'conic-gradient', units: 'local', center: { x: W / 2, y: H / 2 }, angle: 0, stops: s, opacity: 0.5, ...rest }) as Paint;
const EASES = ['ease-in-out', { bezier: [0.3, 0, 0.1, 1] }, { steps: 4 }] as const;
const eased = stops(8).map((stop, i) => (i === 0 ? stop : { ...(stop as object), ease: EASES[i % 3] })) as GradientPaint['stops'];

const RECT = { kind: 'rect', x: 0, y: 0, width: W, height: H } as const;
const OWN = stencilledEvenOdd({
  kind: 'polygon', commands: new Uint8Array([M, L, L, L, Z]), coords: new Float32Array([0, 0, W, 0, W, H, 0, H]),
} as Parameters<typeof stencilledEvenOdd>[0]);
const layers = (paint: Paint, path: object = RECT, count = LAYERS) =>
  Array.from({ length: count }, () => ({ kind: 'path', path, fill: { paint } }) as unknown as DrawCommand);
const small = (paint: (i: number) => Paint, count = SMALL) => Array.from({ length: count }, (_, i) => {
  const x = (i % 50) * 25, y = Math.floor(i / 50) * 20;
  return { kind: 'path', path: { kind: 'rect', x, y, width: 20, height: 16 }, fill: { paint: paint(i) } } as unknown as DrawCommand;
});

async function checker() {
  const canvas = new OffscreenCanvas(16, 16), c = canvas.getContext('2d')!;
  c.fillStyle = '#808080';
  c.fillRect(0, 0, 8, 8);
  return registerTexture(canvas.transferToImageBitmap());
}

const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

afterAll(() => releaseDevice());
it('frames', async () => {
  const texture = await checker();
  let fresh = 0;
  const still = (commands: DrawCommand[]) => () => commands;
  const scenes: [string, () => DrawCommand[]][] = [
    ['solid layers', still(layers({ color: 'rgba(40, 90, 200, 0.5)' }))],
    ['pattern layers', still(layers({ kind: 'texture', texture, width: 16, height: 16, opacity: 0.5 } as unknown as Paint))],
    ['linear, 2 stops', still(layers(linear(stops(2))))],
    ['linear, 8 stops', still(layers(linear(stops(8))))],
    ['linear, 32 stops', still(layers(linear(stops(32))))],
    ['linear, 2 stops, oklch', still(layers(linear(stops(2), { interpolate: 'oklch' })))],
    ['linear, 8 stops, oklch, eased', still(layers(linear(eased, { interpolate: 'oklch' })))],
    ['linear, 1 hard stop', still(layers(linear(hard(1))))],
    ['linear, 8 hard stops', still(layers(linear(hard(8))))],
    ['radial, 2 stops', still(layers(radial(stops(2))))],
    ['conic, 2 stops', still(layers(conic(stops(2))))],
    ['linear, 2 stops, own program', still(layers(linear(stops(2)), OWN, 10))],
    ['small solids', still(small((i) => ({ color: `#${hex(i)}8040` })))],
    ['small gradients, 64 ramps', still(small((i) => linear(stops(2, i % 64), {}, 20)))],
    ['200 new ramps a frame', () => small(() => linear(stops(3, ++fresh), {}, 20), 200)],
    ['200 new oklch ramps a frame', () => small(() => linear(stops(3, ++fresh), { interpolate: 'oklch' }, 20), 200)],
  ];
  const b = await openBackends({ width: W, height: H, dpr: DPR });
  const pixel = new Uint8Array(4);
  const settle = {
    webgl: async () => { b.glContext.readPixels(0, 0, 1, 1, b.glContext.RGBA, b.glContext.UNSIGNED_BYTE, pixel); },
    webgpu: async () => { await b.device.queue.onSubmittedWorkDone(); },
  };
  const records: object[] = [];
  for (const [backend, r] of [['webgl', b.gl], ['webgpu', b.gpu]] as const) {
    for (const [scene, commands] of scenes) {
      const times: number[] = [], cpu: number[] = [];
      for (let k = 0; k < WARMUP; k++) r.render(commands());
      await settle[backend]();
      for (let s = 0; s < SAMPLES; s++) {
        const frames = Array.from({ length: BURST }, commands);
        const t0 = performance.now();
        for (const frame of frames) r.render(frame);
        const t1 = performance.now();
        await settle[backend]();
        times.push((performance.now() - t0) / BURST);
        cpu.push((t1 - t0) / BURST);
      }
      records.push({ case: `${backend}, ${scene}`, unit: 'ms', times, cpu: median(cpu) });
      console.log(`${backend} | ${scene} | ${median(times).toFixed(3)} ms | cpu ${median(cpu).toFixed(3)}`);
    }
  }
  await closeBackends();
  console.log(`PERF_RECORDS ${JSON.stringify({ records })}`);
}, 240_000);
