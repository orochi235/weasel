/**
 * What a frame of small strokes costs on the CPU, against a recording GL context, by whether each could show ground it
 * covers twice and whether it does: opaque, translucent, and vertex-colored, crossing themselves or not. The draws a
 * frame makes are printed too, since a stroke marked in the stencil leaves the batch and a recorder draws for free.
 *
 * "warm" redraws the same commands, every cache filled; "cold" draws paths no cache has seen. Run on the fleet,
 * bundled, since it compares two trees in one job: `node strokeOnce.mjs <tree> <file.jsonl>`. Appends every sample.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { PATH_L, PATH_M, type PolygonPath } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { DrawCommand } from './DrawCommand';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';

const [label = '', out] = process.argv.slice(2);
const SAMPLES = 40;

/** Twelve points: a zigzag that never crosses itself, or one whose last side runs back across the others. */
function path(i: number, crosses: boolean): PolygonPath {
  const x = i % 700, y = (i * 7) % 500;
  const coords = Array.from({ length: 12 }, (_, k) => [x + k * 8, y + (k % 2) * 12]).flat();
  if (crosses) coords.splice(22, 2, x, y + 6);
  return {
    kind: 'polygon', commands: new Uint8Array(12).fill(PATH_L).fill(PATH_M, 0, 1), fillRule: 'nonzero',
    coords: new Float32Array(coords),
  };
}

const STROKES: Record<string, Partial<CommandStroke>> = {
  opaque: {},
  translucent: { paint: { color: '#204080', opacity: 0.5 } },
  'vertex colors': { vertexColors: Array.from({ length: 12 }, (_, k) => [k / 11, 0, 1, 1]).flat() },
};

const machine = { host: hostname(), cpu: cpus()[0]?.model, cpus: cpus().length, load: loadavg() };
for (const n of [100, 5000]) {
  const reps = n === 100 ? 50 : 1;
  for (const [name, extra] of Object.entries(STROKES)) {
    for (const crosses of [false, true]) {
      const commands = (): DrawCommand[] => Array.from({ length: n }, (_, i) => ({
        kind: 'path', path: path(i, crosses), stroke: { paint: { color: '#204080' }, width: 2, ...extra },
      }));
      const recorder = createGLRecorder();
      const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
      const frame = (cmds: DrawCommand[]) => { recorder.reset(); r.render(cmds); };
      const fixed = commands();
      const time = (sets: DrawCommand[][]): number => {
        const t0 = performance.now();
        for (const set of sets) frame(set);
        return (performance.now() - t0) / sets.length;
      };
      const cases: [string, () => number][] = [
        ['warm', () => time(Array.from({ length: reps }, () => fixed))],
        ['cold', () => time(Array.from({ length: reps }, commands))],
      ];
      for (const [kind, run] of cases) {
        for (let i = 0; i < 10; i++) run();
        const ms = Array.from({ length: SAMPLES }, run);
        const draws = recorder.calls.filter((c) => c.name === 'drawElements').length;
        if (out) appendFileSync(out, `${JSON.stringify({ label, machine, n, stroke: name, crosses, kind, draws, ms })}\n`);
        const sorted = [...ms].sort((a, b) => a - b);
        const mid = (sorted[SAMPLES / 2 - 1]! + sorted[SAMPLES / 2]!) / 2;
        process.stdout.write(`${label.padEnd(8)} ${String(n).padStart(5)} ${name.padEnd(14)} ${crosses ? 'crosses' : 'apart  '} ${kind} ${mid.toFixed(4)} ms ${draws} draws\n`);
      }
      r.dispose();
    }
  }
}
