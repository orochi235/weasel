/**
 * What a frame of stroked lines costs on the CPU, against a recording GL context, with no marker, with built-in
 * markers, and with markers their strokes carry: the lookup each stroke makes, at 100 and 5,000 strokes.
 *
 * "warm" redraws the same commands, every cache filled; "cold" draws paths no cache has seen; "box" measures what
 * the commands can paint, which asks each marker its reach. Run on the fleet, bundled, since it compares two trees
 * in one job: `node markerStrokes.mjs --label <tree> --out <file.jsonl>`. Appends every sample.
 */
import { appendFileSync } from 'node:fs';
import { cpus, hostname, loadavg } from 'node:os';
import { PATH_L, PATH_M, type PolygonPath } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { DrawCommand } from './DrawCommand';
import { commandsBox } from './paintedBounds';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';

/** The value after flag `name`, or `undefined` when the flag is absent. A flag present with no value, an empty
 *  one, or another flag where its value should be throws, before anything is measured or written. */
const arg = (name: string): string | undefined => {
  const at = process.argv.indexOf(name);
  if (at < 0) return undefined;
  const value = process.argv[at + 1];
  if (value === undefined || value === '' || value.startsWith('--')) throw new Error(`${name} needs a value`);
  return value;
};
const label = arg('--label') ?? '';
const out = arg('--out');
/** Runs only the cases whose `<strokes> <markers> <kind>` name matches. */
const only = new RegExp(arg('--only') ?? '');
const samplesArg = arg('--samples');
const samples = samplesArg === undefined ? 40 : Number(samplesArg);
if (!Number.isSafeInteger(samples) || samples < 1 || samples > 0xffff_ffff) {
  throw new RangeError('--samples must be a positive integer within the array length limit');
}

const D = 'M0 0L-2 1L-2 -1Z';
const STROKES: Record<string, Partial<CommandStroke>> = {
  'no marker': {},
  'built-in end': { markerEnd: 'arrow' },
  'built-in both, sized': { markerStart: { key: 'dot', size: 3 }, markerEnd: { key: 'arrow', size: 4 } },
  'carried end': { markerEnd: { key: 'tip', drawing: { d: D, inset: 2 } } as CommandStroke['markerEnd'] },
};

const line = (i: number): PolygonPath => ({
  kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L]), fillRule: 'nonzero',
  coords: new Float32Array([i % 700, i % 500, (i % 700) + 40, (i % 500) + 10, (i % 700) + 80, i % 500]),
});
const commandsOf = (n: number, extra: Partial<CommandStroke>): DrawCommand[] => {
  const stroke: CommandStroke = { paint: { color: '#204080' }, width: 2, ...extra };
  return Array.from({ length: n }, (_, i) => ({ kind: 'path', path: line(i), stroke }));
};

const machine = { host: hostname(), cpu: cpus()[0]?.model, cpus: cpus().length, load: loadavg() };
for (const n of [100, 5000]) {
  const reps = n === 100 ? 50 : 1;
  for (const [name, extra] of Object.entries(STROKES)) {
    const recorder = createGLRecorder();
    const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    const frame = (cmds: DrawCommand[]) => { recorder.reset(); r.render(cmds); };
    const fixed = commandsOf(n, extra);
    const time = (run: (k: number) => void): number => {
      const t0 = performance.now();
      for (let k = 0; k < reps; k++) run(k);
      return (performance.now() - t0) / reps;
    };
    const cases: [string, () => number][] = [
      ['warm', () => time(() => frame(fixed))],
      ['cold', () => { const fresh = Array.from({ length: reps }, () => commandsOf(n, extra)); return time((k) => frame(fresh[k]!)); }],
      ['box', () => time(() => { commandsBox(fixed); })],
    ];
    for (const [kind, run] of cases) {
      if (!only.test(`${n} ${name} ${kind}`)) continue;
      for (let i = 0; i < 10; i++) run();
      const ms = Array.from({ length: samples }, run);
      if (out) appendFileSync(out, `${JSON.stringify({ label, machine, n, stroke: name, kind, ms })}\n`);
      const sorted = [...ms].sort((a, b) => a - b);
      const half = sorted.length >> 1;
      const mid = sorted.length % 2 ? sorted[half]! : (sorted[half - 1]! + sorted[half]!) / 2;
      process.stdout.write(`${label.padEnd(8)} ${String(n).padStart(5)} ${name.padEnd(22)} ${kind.padEnd(5)} ${mid.toFixed(4)} ms\n`);
    }
    r.dispose();
  }
}
