import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import type { TextDrawCommand } from './DrawCommand';
import { registerPaintDrawKind, registerPaintDrawKindLoader, warmPaintKinds, type PaintDrawKind } from './paintKinds';
import { textCommandFromPose, textCommandFromRuns, textCommandFromRunsInto } from './textCommand';
import { laidOutText } from './textLayout';
import { movesWithView } from './retain/movesWithView';
import { holdsRawFragShader } from './paintedBounds';

const ID = 'text-test-lazy-wash';
const wash = { kind: ID, units: 'bounds' } as unknown as Paint;
const kind = {
  id: ID,
  toLocalUnits: (fill: Paint, box: object) => ({ ...fill, box: { ...box }, units: 'local' }),
  toBoundsUnits: (fill: Paint) => ({ ...fill, units: 'bounds' }),
} as unknown as PaintDrawKind;

let dispose: () => void;
beforeEach(() => { dispose = registerPaintDrawKindLoader(ID, () => Promise.resolve(kind)); });
afterEach(() => dispose());

const paints = [{ fill: { paint: wash } }, { fill: null, stroke: { paint: wash, width: 2 } }];
const RUNS = [{ text: 'Label' }];

describe('text in a paint whose kind loads on first use', () => {
  it.each<[string, () => TextDrawCommand]>(paints.flatMap((paint, i) => {
    const slot = i === 0 ? 'fill' : 'stroke';
    return [
      [`${slot}, in a known box`, () => textCommandFromRuns(3, 4, RUNS, {}, 200, 50, undefined, paint)],
      [`${slot}, in a measured box`, () => textCommandFromRuns(3, 4, RUNS, {}, undefined, undefined, undefined, paint)],
      [`${slot}, in a pose`, () => textCommandFromPose({ x: 3, y: 4, width: 200, height: 50, text: 'Label', ...paint })],
      [`${slot}, in a pose shrunk to fit`, () => textCommandFromPose({ x: 3, y: 4, width: 10, height: 50, text: 'Label', fit: 'shrink', ...paint })],
    ] as [string, () => TextDrawCommand][];
  }))('places it once the kind lands: %s', async (_, build) => {
    const held = build();
    laidOutText(held);
    const early = structuredClone(held.runs);
    await warmPaintKinds([ID]);
    laidOutText(held);
    expect(held.runs).toEqual(build().runs);
    expect(held.runs).not.toEqual(early);
  });

  it.each([1, 2, 3])('leaves %i runs put in place of its own two alone', async (count) => {
    const cmd = textCommandFromRuns(0, 0, [...RUNS, ...RUNS], {}, undefined, undefined, undefined, paints[0]);
    const mine = Array.from({ length: count }, (_, i) => ({ ...cmd.runs[0], text: `mine ${i}`, fill: { paint: { color: '#123' } } }));
    cmd.runs = mine;
    const authored = structuredClone(mine);
    await warmPaintKinds([ID]);
    laidOutText(cmd);
    expect(cmd.runs).toEqual(authored);
  });
});

it('refreshes converted text paints before classifying retained movement and fragment coordinates', async () => {
  const anchor = 'text-test-screen-anchor';
  await warmPaintKinds([ID]);
  const cmd = textCommandFromRuns(3, 4, RUNS, {}, 200, 50, undefined, paints[0]);
  const commands = [cmd];
  expect(movesWithView(commands, true)).toBe(true);
  expect(holdsRawFragShader(commands)).toBe(false);
  const stopAnchor = registerPaintDrawKind({
    id: anchor, screenAnchored: true,
    programs: { raw: { glsl: { vert: 'void main() {}', frag: 'void main() { vec4 p = gl_FragCoord; }' } } },
  });
  const stopConverter = registerPaintDrawKind({
    id: ID,
    toLocalUnits: (paint: Paint) => ({ ...paint, kind: anchor, units: 'local' }) as unknown as Paint,
    toBoundsUnits: (paint: Paint) => ({ ...paint, units: 'bounds' }) as Paint,
  });
  try {
    expect(movesWithView(commands, true)).toBe(false);
    expect(holdsRawFragShader(commands)).toBe(true);
  } finally {
    stopConverter();
    stopAnchor();
  }
});

it.each([false, true])('publishes a complete paint refresh across a nested draw or refill (%s)', async (refill) => {
  await warmPaintKinds([ID]);
  const cmd = textCommandFromRuns(0, 0, RUNS, {}, 100, 50, undefined, paints[0]);
  const previous = cmd.runs[0].fill;
  let calls = 0;
  const stop = registerPaintDrawKind({
    ...kind,
    toBoundsUnits: (paint) => paint,
    toLocalUnits: () => {
      calls++;
      laidOutText(cmd);
      expect(cmd.runs[0].fill).toBe(previous);
      if (refill) textCommandFromRunsInto(cmd, 0, 0, [{ text: 'One' }, { text: 'Two' }], {}, 100, 50,
        undefined, { fill: { paint: { color: '#00f' } } });
      return { color: '#f00' };
    },
  });
  try {
    laidOutText(cmd);
    expect(calls).toBe(1);
    expect(cmd.runs[0].fill?.paint).toEqual({ color: refill ? '#00f' : '#f00' });
    expect(cmd.runs.map((run) => run.text)).toEqual(refill ? ['One', 'Two'] : ['Label']);
  } finally {
    stop();
  }
});
