/**
 * What a frame of isolated groups costs, and the texture bytes it holds at its peak, by how many sizes of buffer the
 * groups need: the byte cap of `EffectTargets`, on WebGL and WebGPU, 2560×1600 device pixels. `frames` times the
 * renderer as it ships, for `tests/perf/ab.mjs`; `policies` times other caps and orders of eviction by turns.
 * Run by `browser-bench-run.mjs effect-targets renderer <test name>`, which copies it to a `*.browser.test.ts`.
 */
import { afterAll, it } from 'vitest';
import type { DrawCommand } from './src/DrawCommand';
import type { WeaselRenderer } from './src/WeaselRenderer';
import { closeBackends, openBackends, releaseDevice } from './src/testing/parityHarness';

const W = 1280, H = 800, DPR = 2, MB = 1024 * 1024;
const WARMUP = 3, SAMPLES = 15, BURST = 4;

/** `count` isolated groups, each needing a buffer of a size no other does, `side` CSS pixels or a little over. */
function sizes(count: number, side: number): DrawCommand[] {
  return Array.from({ length: count }, (_, i) => {
    const width = side + 32 * (i % 10), height = side + 32 * Math.floor(i / 10);
    const x = (i * 37) % (W - width), y = (i * 53) % (H - height);
    return {
      kind: 'group', isolate: true, alpha: 0.5,
      children: [
        { kind: 'path', path: { kind: 'rect', x, y, width: width - 2, height: height - 2 }, fill: { paint: { color: `hsl(${i * 31}, 60%, 50%)` } } },
        { kind: 'path', path: { kind: 'rect', x: x + 10, y: y + 10, width: 40, height: 40 }, fill: { paint: { color: '#102030' } } },
      ],
    } as unknown as DrawCommand;
  });
}
const SCENES: [string, DrawCommand[]][] = [
  ['20 sizes, small', sizes(20, 96)],
  ['30 sizes, over by a little', sizes(30, 420)],
  ['80 sizes, far over', sizes(80, 340)],
  ['one size between each of 40 others, over', sizes(40, 420).flatMap((g) => [g, ...sizes(1, 400)])],
];

interface Pool { maxBytes: number; free: unknown[]; evictionOrder?: (key: number) => unknown[]; releaseAll(): void }
const poolOf = (r: WeaselRenderer): Pool => (r as unknown as { effectTargets: Pool }).effectTargets;
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

type Order = 'oldest' | 'newest' | 'shipped';
interface Policy { name: string; cap: number | null; order?: Order }
async function measure(policies: readonly Policy[]) {
  const b = await openBackends({ width: W, height: H, dpr: DPR });
  const pixel = new Uint8Array(4);
  const settle = {
    webgl: async () => { b.glContext.readPixels(0, 0, 1, 1, b.glContext.RGBA, b.glContext.UNSIGNED_BYTE, pixel); },
    webgpu: async () => { await b.device.queue.onSubmittedWorkDone(); },
  };
  const records: object[] = [];
  for (const [backend, r] of [['webgl', b.gl], ['webgpu', b.gpu]] as const) {
    const pool = poolOf(r);
    const gpu = (r as unknown as { gpu: { createTarget(d: unknown): { bytes: number }; deleteTarget(t: { bytes: number }): void } }).gpu;
    let held = 0, peak = 0, made = 0;
    const create = gpu.createTarget.bind(gpu), remove = gpu.deleteTarget.bind(gpu);
    gpu.createTarget = (d) => { const t = create(d); held += t.bytes; peak = Math.max(peak, held); made++; return t; };
    gpu.deleteTarget = (t) => { held -= t.bytes; remove(t); };
    const shippedCap = pool.maxBytes;
    const shippedOrder = pool.evictionOrder?.bind(pool);
    const use = (p: Policy) => {
      pool.releaseAll();
      if (p.cap !== null) pool.maxBytes = p.cap;
      else pool.maxBytes = shippedCap;
      if (shippedOrder) pool.evictionOrder = (key) => {
        if (p.order === 'oldest') return [...pool.free];
        return p.order === 'newest' ? [...pool.free].reverse() : shippedOrder(key);
      };
    };
    for (const [scene, commands] of SCENES) {
      const got = policies.map(() => ({ times: [] as number[], cpu: [] as number[], peakMB: 0, madePerFrame: 0 }));
      // A few rounds of turns, each from an empty pool, so a drift in the machine reaches every policy.
      for (let round = 0; round < 3; round++) {
        for (const [i, p] of policies.entries()) {
          use(p);
          for (let k = 0; k < WARMUP; k++) r.render(commands);
          await settle[backend]();
          peak = held;
          made = 0;
          for (let s = 0; s < SAMPLES / 3; s++) {
            const t0 = performance.now();
            for (let k = 0; k < BURST; k++) r.render(commands);
            const t1 = performance.now();
            await settle[backend]();
            got[i]!.times.push((performance.now() - t0) / BURST);
            got[i]!.cpu.push((t1 - t0) / BURST);
          }
          got[i]!.peakMB = Math.round(peak / MB);
          got[i]!.madePerFrame = made / (BURST * SAMPLES / 3);
        }
      }
      for (const [i, p] of policies.entries()) {
        const g = got[i]!;
        records.push({ case: `${backend}, ${scene}${p.name && `, ${p.name}`}`, unit: 'ms', times: g.times, cpu: median(g.cpu), peakMB: g.peakMB, madePerFrame: g.madePerFrame });
        console.log(`${backend} | ${scene} | ${p.name || 'shipped'} | ${median(g.times).toFixed(2)} ms | cpu ${median(g.cpu).toFixed(2)} | peak ${g.peakMB} MB | made ${g.madePerFrame}`);
      }
    }
  }
  await closeBackends();
  console.log(`PERF_RECORDS ${JSON.stringify({ records })}`);
}

afterAll(() => releaseDevice());
it('frames', () => measure([{ name: '', cap: null }]), 120_000);
it('policies', () => measure([
  { name: 'no cap', cap: Infinity },
  ...[128, 256, 512].flatMap((mb) => (['oldest', 'newest', 'shipped'] as const).map((order): Policy => ({ name: `${mb} MB ${order}`, cap: mb * MB, order }))),
]), 180_000);
