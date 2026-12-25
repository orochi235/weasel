/** Holds the `.lbx` writer's tables to `writeLbx`: every field of a stroke and of a run, set one at a time. */
import { expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { Coverage } from '@weasel-js/registry';
import { sweepCoverageAsync, type Samples, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import type { DrawCommand } from '@weasel-js/renderer';
import type { ResolvedRun } from '@weasel-js/text';
import { tapeForWidthMm } from '../tape';
import { RUN, STROKE } from './coverage';
import { writeLbx } from './writeLbx';

const tape = tapeForWidthMm(12)!;
const ink = { color: '#000000' };

/** The objects `command` is written as. One left to the rasterizer, which is not here, stands for every reason `table` gives. */
async function write(table: object, command: DrawCommand): Promise<Swept> {
  const { config, skipped } = await writeLbx({ length: 144, tape, commands: [command] });
  const reasons = Object.values(table).flatMap((rule: { lost?: string }) => (rule.lost === undefined ? [] : [rule.lost]));
  return skipped.length > 0 ? { out: config.objects, warnings: reasons, fallback: true } : { out: config.objects, warnings: [] };
}

const HEAD = { changes: ['arrow', { key: 'circle', size: 4 }] };
const strokes: Samples<CommandStroke> = {
  paint: { changes: [{ color: '#ff0000' }, { color: '#000000', opacity: 0.5 }], same: [{ kind: 'solid', color: '#000000' }] },
  width: { changes: [5, { px: 3 }] }, cap: { changes: ['round', 'square'], same: ['butt'] }, join: { changes: ['round', 'bevel'], same: ['miter'] },
  miterLimit: { changes: [1], same: [4] }, dash: { changes: [[4, 2], [3]], same: [[], [0, 0], [4, -1]] }, dashOffset: { changes: [1] },
  trim: { changes: [{ start: 0.2, end: 0.8 }, { start: 0.2 }, { end: { length: 5 } }], same: [{ start: 0, end: 1 }, { start: 0 }, { end: 1 }, {}, { start: -1, end: 2, pace: 'anchor' }] }, markerStart: HEAD, markerMid: HEAD, markerEnd: HEAD,
  align: { changes: ['inner', 'outer'], same: ['center'] }, vertexColors: { changes: [[1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1]], same: [[]] },
  vertexWidths: { changes: [[1, 4, 1]], same: [[]] }, varyingWidthJoinThreshold: { changes: [3] },
  nib: { changes: [{ angle: 0, ratio: 0.5 }], same: [{ angle: 1, ratio: 1 }, { angle: 1, ratio: NaN }] },
};

const sweep = <T extends object>(table: Coverage<T>, base: T, samples: Samples<T>, command: (item: T) => DrawCommand) =>
  sweepCoverageAsync({ base, table, samples, write: (item) => write(table, command(item)) });

it('a line\'s stroke', async () => {
  const path = new PathBuilder().moveTo(10, 10).lineTo(60, 10).lineTo(60, 25).build();
  expect(await sweep(STROKE, { paint: ink, width: 2 }, strokes, (stroke) => ({ kind: 'path', path, stroke }))).toEqual([]);
});

it('a rectangle\'s stroke, which has no ends for a cap to shape', async () => {
  const path = { kind: 'rect', x: 10, y: 5, width: 40, height: 15 } as const;
  expect(await sweep(STROKE, { paint: ink, width: 2 }, strokes, (stroke) => ({ kind: 'path', path, stroke })))
    .toEqual(['cap = "round" is lost without a word.', 'cap = "square" is lost without a word.', 'cap is declared kept, and no value changed the output.']);
});

it('a run of text', async () => {
  const run: ResolvedRun = {
    text: 'Label', fontFamily: 'Helvetica', fontSize: 12, fontWeight: 400, fontStyle: 'normal', fill: { paint: ink },
    letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0,
  };
  expect(await sweep<ResolvedRun>(RUN, run, {
    text: { changes: ['Other', 'a\nb'] }, srcMap: { changes: [[0, 1, 2, 3, 4, 5] as never] }, fontFamily: { changes: ['Arial'] }, fontSize: { changes: [20] },
    sizeMap: { changes: [[12, 9, 9, 9, 9]], same: [[12, 12, 12, 12, 12]] }, fontWeight: { changes: [700], same: [400] }, fontStyle: { changes: ['italic'], same: ['normal'] },
    fill: { changes: [{ paint: { color: '#ff0000' } }, { paint: { color: '#000000', opacity: 0.5 } }, null] },
    stroke: { changes: [{ paint: ink, width: 1 }], same: [{ width: 1 }, { paint: ink, width: 0 }] }, letterSpacing: { changes: [1, -1], same: [0] },
    underline: { changes: [true], same: [false] }, strikethrough: { changes: [true], same: [false] }, overline: { changes: [true], same: [false] },
    baselineShift: { changes: [3], same: [0] }, strutSize: { changes: [20], same: [12] }, rotate: { changes: [90], same: [0, 360] },
    fontFeatures: { changes: [['smcp']], same: [[]] }, lang: { changes: ['sr'], same: [''] },
  }, (r) => ({ kind: 'text', x: 10, y: 4, runs: [r], width: 80, maxWidth: 80, height: 20, style: {}, verticalAlign: 'center' }))).toEqual([]);
});
