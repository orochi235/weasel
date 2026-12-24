import { describe, it, expect } from 'vitest';
import { PATH_C, PATH_L, PATH_M, PATH_Z, PathBuilder } from '@weasel-js/core/math';
import { boundsOfPath } from '@weasel-js/geom';
import { outlinePath } from './outline';
import { outlinePolyline, outlineRings, portsOnOutline, rayHit } from './onOutline';
import { portsOf } from './ports';
import type { Bounds } from './outline';
import type { Port } from './types';

const BOX: Bounds = { x: 0, y: 0, width: 100, height: 40 };
const CENTER = { x: 50, y: 20 };

const port = (x: number, y: number): Port =>
  ({ id: 'p', nodeId: 'n', point: { x, y }, normal: null });

describe('outlinePolyline', () => {
  it('walks a rect as a closed ring', () => {
    expect(outlinePolyline('rect', BOX))
      .toEqual([0, 0, 100, 0, 100, 40, 0, 40, 0, 0]);
  });

  it('closes a polygon that did not repeat its first point', () => {
    const poly = outlinePolyline('diamond', BOX);
    expect(poly.slice(0, 2)).toEqual(poly.slice(-2));
  });

  it('flattens a stadium\'s curves into many segments', () => {
    expect(outlinePolyline('stadium', BOX).length).toBeGreaterThan(20);
  });
});

describe('outlineRings', () => {
  /** A body below a separate head, in the unit square. */
  const twoPiece = new PathBuilder()
    .moveTo(0.2, 0.4).lineTo(0.8, 0.4).lineTo(0.8, 1).lineTo(0.2, 1).close()
    .moveTo(0.4, 0).lineTo(0.6, 0).lineTo(0.6, 0.2).lineTo(0.4, 0.2).close()
    .build();
  const SQUARE: Bounds = { x: 0, y: 0, width: 100, height: 100 };

  it('keeps each subpath its own closed ring', () => {
    const rings = outlineRings(twoPiece, SQUARE);
    expect(rings).toHaveLength(2);
    for (const ring of rings) expect(ring.slice(0, 2)).toEqual(ring.slice(-2));
    expect(outlineRings('person', SQUARE)).toHaveLength(2);
  });

  it('puts a port on a piece of the shape, never on the step between two pieces', () => {
    // The ray to the painted box's north-west corner, (20, 0), leaves the body's top edge at (44, 40),
    // and passes beside the head; the step from body to head would meet it at (30.9, 18.2).
    const [moved] = portsOnOutline([port(0, 0)], twoPiece, SQUARE);
    expect(moved!.point.x).toBeCloseTo(44);
    expect(moved!.point.y).toBeCloseTo(40);
  });
});

describe('a ray that only just meets the outline', () => {
  const at = (outline: string, anchor: { u: number; v: number }, box: Bounds) =>
    portsOf({ id: 'n', kind: 'mark', data: { diagram: { outline, ports: [{ id: 'p', at: anchor }] } } }, box)[0]!.point;

  it('ends at the end of a line it runs to, wherever the box sits', () => {
    // The north-west corner of a boundary's figure is the top of its wall.
    for (let y = 0; y < 300; y++) {
      const p = at('boundary', { u: 0, v: 0 }, { x: 0, y, width: 7, height: 11 });
      expect(p.x, `${y}`).toBeCloseTo(0.04 * 7, 3);
    }
  });

  it('is not stopped by a line it starts on, wherever the box sits', () => {
    for (let x = 0; x < 100; x++) {
      const box = { x, y: 2 * x, width: 60, height: 100 };
      expect(at('actor', { u: 1, v: 0.5 }, box).x - x, `${x}`).toBeCloseTo(51, 3);
      expect(at('actor', { u: 0, v: 0.5 }, box).x - x, `${x}`).toBeCloseTo(9, 3);
    }
  });

  it('puts a port that meets nothing where portsOf does', () => {
    const box = { x: 0, y: 0, width: 1, height: 2 };
    const [moved] = portsOnOutline([port(1, 1)], 'user', box);
    expect(moved!.point).toEqual(at('user', { u: 1, v: 0.5 }, box));
  });
});

describe('rayHit', () => {
  const square = [0, 0, 100, 0, 100, 100, 0, 100, 0, 0];

  it('finds where a ray leaves the shape', () => {
    expect(rayHit(square, { x: 50, y: 50 }, { x: 200, y: 50 })).toEqual({ x: 100, y: 50 });
  });

  it('reaches the boundary even when the probe is inside it', () => {
    expect(rayHit(square, { x: 50, y: 50 }, { x: 60, y: 50 })).toEqual({ x: 100, y: 50 });
  });

  it('takes the far crossing, so a concave outline attaches on its outside', () => {
    // A bowtie: the ray along y=50 crosses at x=20 and again at x=80.
    const bowtie = [0, 0, 20, 50, 0, 100, 80, 100, 80, 50, 80, 0, 0, 0];
    expect(rayHit(bowtie, { x: 10, y: 50 }, { x: 40, y: 50 })!.x).toBe(80);
  });

  it('answers null for a ray with no direction', () => {
    expect(rayHit(square, CENTER, CENTER)).toBeNull();
  });

  it('answers null when nothing is in the way', () => {
    expect(rayHit([0, 0, 1, 0], { x: 50, y: 50 }, { x: 50, y: 100 })).toBeNull();
  });
});

describe('portsOnOutline', () => {
  it('leaves a rect port where it was — the box is the shape', () => {
    expect(portsOnOutline([port(100, 20)], 'rect', BOX)[0]!.point).toEqual({ x: 100, y: 20 });
  });

  it("pulls a diamond's east port in to its vertex", () => {
    expect(portsOnOutline([port(100, 20)], 'diamond', BOX)[0]!.point).toEqual({ x: 100, y: 20 });
  });

  it("pulls a diamond's corner anchor onto an edge", () => {
    const moved = portsOnOutline([port(100, 0)], 'diamond', BOX)[0]!.point;
    expect(moved.x).toBeLessThan(100);
    expect(moved.y).toBeGreaterThan(0);
  });

  it('leaves a port with no direction to cast alone', () => {
    expect(portsOnOutline([port(50, 20)], 'diamond', BOX)[0]!.point).toEqual({ x: 50, y: 20 });
  });

  it('leaves everything alone for a zero-area node', () => {
    const ports = [port(0, 0)];
    expect(portsOnOutline(ports, 'diamond', { x: 0, y: 0, width: 0, height: 0 }))
      .toEqual(ports);
  });
});

describe('portsOf — on the outline', () => {
  const node = (outline: string) =>
    ({ id: 'n', kind: 'mark' as const, data: { diagram: { outline } } });

  it("puts a parallelogram's west port on its sloped edge, not beside it", () => {
    const ports = portsOf(node('parallelogram'), BOX);
    const west = ports.find((p) => p.id === 'w')!;
    // The lean is a fifth of the width, so the west edge runs from x=20 at the
    // top to x=0 at the bottom; at mid-height it is x=10.
    expect(west.point.x).toBeCloseTo(10, 6);
    expect(west.point.y).toBeCloseTo(20, 6);
  });

  it("keeps a rect's ports on its bounds", () => {
    const ports = portsOf(node('rect'), BOX);
    expect(ports.find((p) => p.id === 'e')!.point).toEqual({ x: 100, y: 20 });
  });

  it("puts a figure's side ports on the figure it draws over its label strip", () => {
    const b = { x: 0, y: 0, width: 40, height: 160 };
    const figure = boundsOfPath(outlinePath('event', b));
    const ports = portsOf(node('event'), b);
    for (const [id, x] of [['e', 40], ['w', 0]] as const) {
      const p = ports.find((q) => q.id === id)!.point;
      expect(p.x).toBeCloseTo(x, 3);
      expect(p.y).toBeCloseTo(figure.y + figure.height / 2, 3);
    }
  });

  it('leaves a participant with no outline on its bounds', () => {
    const ports = portsOf({ id: 'n', kind: 'mark', data: { diagram: {} } }, BOX);
    expect(ports.find((p) => p.id === 'w')!.point).toEqual({ x: 0, y: 20 });
  });
});

describe('outlineRings on a custom path', () => {
  const FAR: Bounds = { x: 200, y: 100, width: 100, height: 40 };
  const unit = (commands: number[], coords: number[], extra: object = {}) =>
    ({ kind: 'polygon', commands: Uint8Array.from(commands), coords: Float32Array.from(coords), fillRule: 'nonzero', ...extra }) as const;

  it('draws rounded corners as the painter does, so a corner port lands on the arc', () => {
    const round = { shape: 'round', radius: 0.25 } as const;
    const square = { ...unit([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [0, 0, 1, 0, 1, 1, 0, 1]), corners: [round, round, round, round] };
    const box = { x: 0, y: 0, width: 100, height: 100 };
    const [ne] = portsOnOutline([port(100, 0)], square as never, box);
    expect(ne!.point.x).toBeCloseTo(75 + 25 / Math.SQRT2, 0);
    expect(ne!.point.y).toBeCloseTo(25 - 25 / Math.SQRT2, 0);
  });

  it('starts a path that opens with a line at the path\'s origin, in a box away from the world origin', () => {
    const square = unit([PATH_L, PATH_L, PATH_L, PATH_Z], [1, 0, 1, 1, 0, 1]);
    expect(outlineRings(square as never, FAR)).toEqual([[200, 100, 300, 100, 300, 140, 200, 140, 200, 100]]);
    expect(portsOnOutline([port(200, 100)], square as never, FAR)[0]!.point).toEqual({ x: 200, y: 100 });
  });

  it('starts a path that opens with a curve at the path\'s origin', () => {
    const square = unit([PATH_C, PATH_L, PATH_L, PATH_Z], [0.25, 0, 0.75, 0, 1, 0, 1, 1, 0, 1]);
    const [ring] = outlineRings(square as never, FAR);
    expect(ring!.slice(0, 2)).toEqual([200, 100]);
    expect(Math.min(...ring!.filter((_, i) => i % 2 === 1))).toBe(100);
  });

  it('closes an open outline only where its fill does', () => {
    const vee = (openFill: 'close' | 'none') => unit([PATH_M, PATH_L, PATH_L], [0, 0, 0.5, 1, 1, 0], { openFill });
    expect(outlineRings(vee('close') as never, FAR)).toEqual([[200, 100, 250, 140, 300, 100, 200, 100]]);
    expect(outlineRings(vee('none') as never, FAR)).toEqual([[200, 100, 250, 140, 300, 100]]);
  });
});
