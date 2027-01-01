/**
 * What a frame of registered-kind paints costs on the CPU, each fill binding a program of its kind, against a recording
 * GL context and the stand-in GPU device; beside it a frame of solid fills, which bind none, a frame of one fill with
 * 50 kinds' programs compiled, and overriding a kind and dropping the override.
 *
 * Run on the fleet, bundled, since it compares two trees in one job:
 * `node kindPaints.mjs --label <tree> --out <file.jsonl>`. Appends every sample.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import type { DrawCommand } from './DrawCommand';
import { registerPaintDrawKind } from './paintKinds';
import { VERT_SRC } from './shaders/pathFill';
import { fakeGpuDevice } from './testing/fakeGpuDevice';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';

const arg = (name: string): string => {
  const value = process.argv[process.argv.indexOf(name) + 1];
  if (!process.argv.includes(name) || value === undefined || value.startsWith('--')) throw new Error(`${name} needs a value`);
  return value;
};
const label = arg('--label');
const out = arg('--out');
const SAMPLES = 60;

const KINDS = Array.from({ length: 50 }, (_, i) => `bench-${i}`);
const program = {
  glsl: { vert: VERT_SRC, frag: '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { o = vec4(1.0); }\n' },
  wgsl: { frag: 'fn fragment(in: PaintVaryings) -> vec4f { return vec4f(1.0); }' },
};
const entryOf = (id: string) => ({ id, programs: { [id]: program }, bind: () => ({ program: id }) });
for (const id of KINDS) registerPaintDrawKind(entryOf(id), { fallback: true });

const rects = (n: number, paint: (i: number) => object): DrawCommand[] => Array.from({ length: n }, (_, i) => ({
  kind: 'path', path: { kind: 'rect', x: i % 700, y: i % 500, width: 10, height: 10 }, fill: { paint: paint(i) },
} as unknown as DrawCommand));
const one = () => ({ kind: KINDS[0] });
const mixed = (i: number) => ({ kind: KINDS[i % 4] });

function backends(): [string, WeaselRenderer, () => void][] {
  const rec = createGLRecorder();
  const fake = fakeGpuDevice();
  const canvas = { width: 800, height: 600 };
  return [
    ['webgl', new WeaselRenderer({ gl: rec.gl, width: 800, height: 600, dpr: 1 }), () => { rec.reset(); }],
    ['webgpu', new WeaselRenderer({
      gpu: { device: fake.device, canvas: canvas as unknown as HTMLCanvasElement, context: fake.contextOf(canvas) },
      width: 800, height: 600, dpr: 1,
    }), () => { fake.passCalls.length = 0; fake.passes.length = 0; }],
  ];
}

const machine = { host: hostname(), cpu: cpus()[0]?.model, load: loadavg() };
async function measure(name: string, reps: number, run: () => void): Promise<void> {
  const ms: number[] = [];
  for (let i = -15; i < SAMPLES; i++) {
    const t0 = performance.now();
    for (let k = 0; k < reps; k++) run();
    if (i >= 0) ms.push((performance.now() - t0) / reps);
    await new Promise((resolve) => { setImmediate(resolve); });
  }
  appendFileSync(out, `${JSON.stringify({ label, machine, name, ms })}\n`);
}

for (const [backend, r, reset] of backends()) {
  const frame = (cmds: DrawCommand[]) => () => { reset(); r.render(cmds); };
  await measure(`${backend} 5000 fills, one kind`, 1, frame(rects(5000, one)));
  await measure(`${backend} 5000 fills, four kinds`, 1, frame(rects(5000, mixed)));
  await measure(`${backend} 5000 solid fills`, 1, frame(rects(5000, () => ({ color: '#204080' }))));
  r.render(rects(50, (i) => ({ kind: KINDS[i] })));
  await measure(`${backend} 1 fill, 50 kinds compiled`, 200, frame(rects(1, one)));
  r.dispose();
}
await measure('override a kind and drop it', 200, () => { registerPaintDrawKind(entryOf(KINDS[0]!))(); });
