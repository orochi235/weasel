/** A path with a shaped corner, whose colors, widths, and trims all name the anchors it was authored with. */
import { describe, expect, expectTypeOf, it } from 'vitest';
import { PathBuilder, withCorner, type PolygonPath } from '@weasel-js/geom';
import type { CommandStroke, StrokeTrim } from '@weasel-js/paint';
import type { DrawCommand, PathDrawCommand } from './DrawCommand';
import { dispatch } from './draw';
import { FLOATS_PER_VERTEX } from './drawBatch';
import { createRecorderCtx, stagedVertices } from './testing/recorderCtx';

/** Where a staged vertex holds its color, after its position. */
const COLOR = 2;

/** Down one side of a square and back, its second anchor rounded, then `tail` more anchors far to the right. */
function cornered(tail = 0): PolygonPath {
  const b = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100);
  for (let k = 0; k < tail; k++) b.lineTo(300 + k, (k % 2) * 9);
  return withCorner(b.build() as PolygonPath, 1, { shape: 'round', radius: 20 });
}

const stroked = (path: PolygonPath, stroke: Partial<CommandStroke>): DrawCommand =>
  ({ kind: 'path', path, stroke: { width: 4, paint: { color: '#ffffff' }, ...stroke } }) as DrawCommand;

/** What the batch staged for `cmd`, by vertex. */
function staged(cmd: DrawCommand): { x: number; y: number; color: number[] }[] {
  const { ctx } = createRecorderCtx();
  dispatch(ctx, cmd);
  const v = stagedVertices(ctx);
  return Array.from({ length: v.length / FLOATS_PER_VERTEX }, (_, i) => {
    const at = i * FLOATS_PER_VERTEX;
    return { x: v[at], y: v[at + 1], color: Array.from(v.subarray(at + COLOR, at + COLOR + 4)) };
  });
}

/** The longest cut a clipped ribbon's draws were given. */
function clippedTo(cmd: DrawCommand): number {
  const { ctx, calls } = createRecorderCtx();
  dispatch(ctx, cmd);
  return Math.max(...calls.filter((c) => c.name === 'uniform2f').map((c) => c.args[2] as number).filter((to) => to < 1e30));
}

const RED = [1, 0, 0, 1], GREEN = [0, 1, 0, 1], BLUE = [0, 0, 1, 1], WHITE = [1, 1, 1, 1];
/** The length from the start to the third anchor, the corner rounded. */
const TO_THIRD = 160 + 10 * Math.PI;

describe('a path with a shaped corner', () => {
  it.each<[string, (anchors: number) => StrokeTrim]>([
    ['an anchor', () => ({ end: { anchor: 2 } })],
    ['a fraction paced by anchors', (anchors) => ({ end: 2 / (anchors - 1), pace: 'anchor' })],
  ])('ends a stroke trimmed to %s on the authored anchor, batched or clipped', (_name, trim) => {
    const short = staged(stroked(cornered(), { trim: trim(4) }));
    expect(Math.max(...short.map((v) => v.y))).toBeCloseTo(100, 3);
    expect(Math.min(...short.filter((v) => v.y > 50).map((v) => v.x))).toBeCloseTo(98, 3);

    const to = clippedTo(stroked(cornered(1200), { trim: trim(1204) }));
    // The window stops a pixel short of the cut, whose end is drawn as geometry.
    expect(to).toBeGreaterThan(TO_THIRD - 1.2);
    expect(to).toBeLessThan(TO_THIRD);
  });

  it('colors a fill and a stroke by authored anchor', () => {
    const colors = [...RED, ...GREEN, ...BLUE, ...WHITE];
    const fill = staged({ kind: 'path', path: cornered(), fill: { paint: { color: '#ffffff' } }, vertexColors: colors } as DrawCommand);
    const stroke = staged(stroked(cornered(), { vertexColors: colors }));
    for (const drawn of [fill, stroke]) {
      const near = (x: number, y: number) => drawn.filter((v) => Math.hypot(v.x - x, v.y - y) < 3).map((v) => v.color);
      expect(near(0, 0)).toContainEqual(RED);
      // Both ends of the cut are the rounded anchor's.
      expect(near(80, 0)).toContainEqual(GREEN);
      expect(near(100, 20)).toContainEqual(GREEN);
      expect(near(100, 100)).toContainEqual(BLUE);
    }
  });

  it('reads one array as widths and as colors, each by its own count to the anchor', () => {
    const shared = [1, 0, 0, 1];
    const apart = { vertexWidths: [...shared], vertexColors: [...shared] };
    expect(staged(stroked(cornered(), { vertexWidths: shared, vertexColors: shared }))).toEqual(staged(stroked(cornered(), apart)));
  });
});

it('requires a painted fill for path vertex colors', () => {
  type Colored = { kind: 'path'; path: PolygonPath; vertexColors: number[] };
  expectTypeOf<Colored>().not.toExtend<PathDrawCommand>();
  expectTypeOf<Colored & { fill: { paint?: undefined } }>().not.toExtend<PathDrawCommand>();
  expectTypeOf<Colored & { fill: { paint: { color: string } } }>().toExtend<PathDrawCommand>();
});
