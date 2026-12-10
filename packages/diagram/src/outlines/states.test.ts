import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/geom';
import { boxForContent, contentBox, outlinePath, outlineSolid } from '../outline';

const WIDE = { x: 0, y: 0, width: 64, height: 20 };
const TALL = { x: 0, y: 0, width: 20, height: 80 };
const DOT = { x: 0, y: 0, width: 40, height: 40 };

const box = (path: Parameters<typeof boundsOfPath>[0]) => {
  const b = boundsOfPath(path);
  return { x: +b.x.toFixed(6), y: +b.y.toFixed(6), width: +b.width.toFixed(6), height: +b.height.toFixed(6) };
};

describe('state outlines', () => {
  it('draws start as a dot filled in its stroke, over a label strip as tall', () => {
    expect(box(outlinePath('start', DOT))).toEqual({ x: 10, y: 0, width: 20, height: 20 });
    expect(box(outlineSolid('start', DOT)!)).toEqual({ x: 10, y: 0, width: 20, height: 20 });
    expect(contentBox('start', DOT)).toEqual({ x: 0, y: 20, width: 40, height: 20 });
  });

  it('draws end as a ring around a smaller solid dot', () => {
    const dot = box(outlineSolid('end', DOT)!);
    expect(dot.width).toBeCloseTo(11);
    expect(dot.x + dot.width / 2).toBeCloseTo(20);
  });

  it('draws bar along the box\'s longer side, thin across it', () => {
    expect(box(outlinePath('bar', WIDE))).toEqual({ x: 0, y: 0, width: 64, height: 6 });
    expect(box(outlineSolid('bar', TALL)!)).toEqual({ x: 7, y: 0, width: 6, height: 80 });
  });

  it.each(['start', 'end', 'bar'])('lays a %s\'s rows under the figure, sizing a box they fit in', (outline) => {
    const want = { width: 80, height: 20 };
    const b = { x: 0, y: 0, ...boxForContent(outline, want) };
    const figure = boundsOfPath(outlinePath(outline, b));
    const c = contentBox(outline, b);
    expect(c.y).toBeGreaterThanOrEqual(figure.y + figure.height - 1e-6);
    expect(c.width).toBeGreaterThanOrEqual(want.width);
    expect(c.height).toBeGreaterThanOrEqual(want.height - 1e-9);
  });

  it('fills nothing solid for an outline with no solid part', () => {
    expect(outlineSolid('rect', WIDE)).toBeNull();
  });
});
