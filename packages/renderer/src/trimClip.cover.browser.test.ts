/** What a stroke clipped from its cached ribbon paints over its mark, read off the framebuffer. */
import { afterEach, describe, expect, it } from 'vitest';
import { countPathAnchors, pathFromD, type Path } from '@weasel-js/geom';
import { registerPaintDrawKind } from '@weasel-js/renderer';
import { paint } from '@weasel-js/renderer/testing/trimClip';
import { stencilledEvenOdd } from './testing/stencilledEvenOdd';
import { VERT_SRC } from './shaders/pathFill';
import type { DrawCommand } from './DrawCommand';

const H = 160;
const W = 200;

function at(px: Uint8Array, x: number, y: number): number[] {
  const i = ((H - 1 - y) * W + x) * 4;
  return Array.from(px.subarray(i, i + 4));
}

/** `d` with a zigzag tail off to the side, long enough that the batch does not take its stroke. */
function longPath(d: string, tail: string): Path {
  return pathFromD(`${d} ${Array.from({ length: 1200 }, (_, k) => `L ${tail} ${k % 2 ? 150 : 158}`).join(' ')}`);
}

const DISCARD = 'test/discard';

describe('a stroke clipped from its cached ribbon', () => {
  let drop: (() => void) | undefined;
  afterEach(() => { drop?.(); drop = undefined; });

  // Red runs down through (100, 60), then blue runs across it.
  const red = [1, 0, 0, 1], blue = [0, 0, 1, 1];
  const crossing = 'M 100 10 L 100 110 L 20 110 L 20 60 L 180 60';
  const anchorColors = (path: Path): number[] =>
    Array.from({ length: countPathAnchors(path) }, (_, k) => (k < 3 ? red : blue)).flat();

  it.each([[0], [1]])('colors a crossing from the part the trim shows, at clip depth %i', (depth) => {
    const path = longPath(crossing, '190');
    // Only the blue run across: 230 units in, to 390.
    const stroke = {
      width: 8, paint: { color: '#ffffff' }, vertexColors: anchorColors(path),
      trim: { start: { length: 240 }, end: { length: 380 } },
    };
    const cmd = { kind: 'path', path, stroke } as DrawCommand;
    const clip = pathFromD('M 100 0 C 200 0 200 159 100 159 C 0 159 0 0 100 0 Z');
    const { px, programs } = paint(depth ? [{ kind: 'group', clip, children: [cmd] }] : [cmd], false, true);
    expect(programs).toBe(1);
    expect(at(px, 60, 60)).toEqual([0, 0, 255, 255]);
    expect(at(px, 100, 60)).toEqual([0, 0, 255, 255]);
    expect(at(px, 100, 30)).toEqual([0, 0, 0, 0]);
  });

  it('colors a crossing of a closed subpath from the part the trim shows', () => {
    const path = pathFromD(`${crossing} ${Array.from({ length: 1200 }, (_, k) => `L 190 ${k % 2 ? 150 : 158}`).join(' ')} Z`);
    const stroke = {
      width: 8, paint: { color: '#ffffff' }, vertexColors: anchorColors(path),
      trim: { start: { length: 240 }, end: { length: 380 } },
    };
    const { px } = paint([{ kind: 'path', path, stroke } as DrawCommand], false, true);
    expect(at(px, 100, 60)).toEqual([0, 0, 255, 255]);
  });

  it.each([[0], [1]])('leaves no mark for the next even-odd fill where a registered paint discards, at clip depth %i', (depth) => {
    drop = registerPaintDrawKind({
      id: DISCARD,
      programs: { [DISCARD]: { glsl: { vert: VERT_SRC, frag: '#version 300 es\nprecision highp float;\nout vec4 outColor;\nvoid main() { if (gl_FragCoord.x > 0.0) discard; outColor = vec4(1.0); }' } } },
      bind: () => ({ program: DISCARD }),
    } as Parameters<typeof registerPaintDrawKind>[0]);
    const children: DrawCommand[] = [
      { kind: 'path', path: longPath('M 20 60 L 180 60', '190'), stroke: { width: 8, paint: { kind: DISCARD }, trim: { end: 0.5 } } } as unknown as DrawCommand,
      { kind: 'path', path: stencilledEvenOdd(pathFromD('M 30 30 L 170 30 L 170 90 L 30 90 Z')), fill: { paint: { color: '#00ff00' } } },
    ];
    const clip = pathFromD('M 100 0 C 200 0 200 159 100 159 C 0 159 0 0 100 0 Z');
    const { px } = paint(depth ? [{ kind: 'group', clip, children }] : children, false, true);
    expect(at(px, 100, 40)).toEqual([0, 255, 0, 255]);
    expect(at(px, 100, 60)).toEqual([0, 255, 0, 255]);
  });
});
