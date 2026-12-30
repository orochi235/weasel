import { describe, expect, it } from 'vitest';
import { mat3 } from '@weasel-js/geom';
import type { DrawCommand } from '../DrawCommand';
import { commandsBounds, contentBox } from './contentBounds';

const PAGE = { width: 200, height: 100 };
const square: DrawCommand = {
  kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { color: '#000' } },
};

describe('commandsBounds for a group with its own composite', () => {
  it('spans the page, or the group clip, for an operator that clears what the group leaves empty', () => {
    const clearing: DrawCommand = { kind: 'group', composite: 'destination-out', children: [square] };
    expect(commandsBounds([clearing], mat3.identity(), PAGE)).toEqual({ x: 0, y: 0, width: 11, height: 11 });
    const scaling: DrawCommand = { kind: 'group', composite: 'source-in', children: [square] };
    expect(commandsBounds([scaling], mat3.identity(), PAGE)).toEqual({ x: 0, y: 0, width: 200, height: 100 });
    const clipped: DrawCommand = { ...scaling, clip: { kind: 'rect', x: 0, y: 0, width: 50, height: 40 } };
    expect(commandsBounds([clipped], mat3.identity(), PAGE)).toMatchObject({ width: 51, height: 41 });
  });
});

describe('commandsBounds at a scale', () => {
  it('grows the box by the cull slack in device pixels, not in units', () => {
    const off: DrawCommand = { ...square, path: { kind: 'rect', x: 50.5, y: 20.5, width: 9, height: 9 } };
    expect(commandsBounds([off], mat3.identity(), PAGE, 10)).toEqual({ x: 50, y: 20, width: 10, height: 10 });
    expect(commandsBounds([off], mat3.identity(), PAGE, 0.1)).toEqual({ x: 40, y: 10, width: 30, height: 30 });
  });
});

describe('contentBox, axes scaled apart', () => {
  it('scales y by the vertical scale on a canvas rounded differently each way', () => {
    const rect: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 10, y: 990, width: 10, height: 2 }, fill: { paint: { color: '#000' } },
    };
    const box = contentBox([rect], mat3.identity(), [], { x: 100 / 100.49, y: 1001 / 1000.51 });
    expect(box.y1).toBeGreaterThanOrEqual(Math.ceil(992 * 1001 / 1000.51));
    expect(box.y0).toBeLessThanOrEqual(Math.floor(990 * 1001 / 1000.51));
  });
});

describe('bounds around a resolved surface', () => {
  it('keeps a device pixel shared by an isolated edge and a geometrically disjoint clip', () => {
    const path: DrawCommand = {
      kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10.6, height: 10 }, fill: { paint: { color: '#000' } },
    };
    const clip = { kind: 'rect', x: 10.75, y: 0, width: 10, height: 10 } as const;
    const transform = mat3.identity();
    const ordinary = contentBox([path], transform, [{ path: clip, transform }], 1);
    expect(ordinary.x0).toBe(Infinity);
    const isolated: DrawCommand = { kind: 'group', isolate: true, children: [path] };
    const enclosing = contentBox([isolated], transform, [{ path: clip, transform }], 1);
    expect(enclosing.x0).toBeLessThanOrEqual(10);
    expect(enclosing.x1).toBeGreaterThanOrEqual(11);
    expect(contentBox([{ ...isolated, clip }], transform, [], 1)).toEqual(enclosing);
  });
});
