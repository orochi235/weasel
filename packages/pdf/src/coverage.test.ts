/** Holds `NATIVE_STROKE` to `writePdf`: every field of a stroke, set one at a time. */
import { describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import { sweepCoverageAsync, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import { NATIVE_STROKE } from './coverage';
import { latin1 } from './latin1';
import { NO_FONTS } from './testing/noFonts';
import { writePdf } from './writePdf';

const ink = { color: '#000000' };
const path = new PathBuilder().moveTo(10, 10).lineTo(60, 10).lineTo(60, 40).build();

async function write(stroke: CommandStroke) {
  const { bytes, skipped } = await writePdf([{ width: 100, height: 100, commands: [{ kind: 'path', path, stroke }] }], { fonts: NO_FONTS, compress: false });
  const content = latin1(bytes);
  return { content, native: /\nS\n/.test(content), skipped: skipped.map((s) => s.detail) };
}

/** Every reason the table gives for an outline, which a stroke drawn as one stands for. */
const OUTLINED = Object.values(NATIVE_STROKE).flatMap((rule) => (typeof rule === 'object' && typeof rule.lost === 'string' ? [rule.lost] : []));

const HEAD = { changes: ['arrow', { key: 'circle', size: 4 }] };

it('the native stroke does what its table says', async () => {
  expect(await sweepCoverageAsync<CommandStroke>({
    base: { paint: ink, width: 2 }, table: NATIVE_STROKE,
    write: async (stroke): Promise<Swept> => {
      const { content, native, skipped } = await write(stroke);
      return { out: content, warnings: native ? skipped : [...OUTLINED, ...skipped], ...(native ? {} : { fallback: true }) };
    },
    samples: {
      paint: { changes: [{ color: '#ff0000' }, { color: '#000000', opacity: 0.5 }], same: [{ kind: 'solid', color: '#000000' }] },
      width: { changes: [5, 0.3] }, cap: { changes: ['round', 'square'], same: ['butt'] }, join: { changes: ['round', 'bevel'], same: ['miter'] },
      miterLimit: { changes: [1, 9], same: [4] }, dash: { changes: [[4, 2], [3]], same: [[], [0, 0], [4, -1]] },
      dashOffset: { changes: [1, -1], same: [0, NaN], given: { dash: [4, 2] } }, trim: { changes: [{ start: 0.2, end: 0.8 }], same: [{ start: 0, end: 1 }] },
      markerStart: HEAD, markerMid: HEAD, markerEnd: HEAD, align: { changes: ['inner', 'outer'], same: ['center'] },
      vertexColors: { changes: [[1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1]], same: [[]] }, vertexWidths: { changes: [[1, 4, 1]], same: [[]] },
      varyingWidthJoinThreshold: { changes: [3] }, nib: { changes: [{ angle: 0, ratio: 0.5 }], same: [{ angle: 1, ratio: 1 }, { angle: 1, ratio: NaN }] },
    },
  })).toEqual([]);
});

describe('a stroke that says nothing the operator cannot', () => {
  it('is stroked natively with every field at its default', async () => {
    const { native, skipped } = await write({
      paint: ink, width: 2, cap: 'butt', join: 'miter', miterLimit: 4, align: 'center', dash: [], vertexColors: [], vertexWidths: [], nib: { angle: 0, ratio: 1 },
    });
    expect(native).toBe(true);
    expect(skipped).toEqual([]);
  });
});
