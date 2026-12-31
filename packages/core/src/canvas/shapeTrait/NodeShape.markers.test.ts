import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { solid, type Stroke } from '@weasel-js/paint';
import { registerMarker } from '@weasel-js/stroke';
import { pathFromParts } from 'core/scene/derived/derivedParts';
import { findNodeShape, shapeCoversPoint } from './NodeShape';
import { defaultOpenFill, pathFromD, setDefaultOpenFill, PATH_M, PATH_L, type PolygonPath } from '@weasel-js/geom';

const LINE: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L]),
  coords: new Float32Array([0, 0, 100, 0]),
  fillRule: 'nonzero',
};
const POSE = { x: 0, y: 0, width: 100, height: 1, rotation: 0 };

function nodeWith(stroke: unknown) {
  return { id: 'n1', data: { path: LINE, fill: null, stroke } } as never;
}

describe('markers on a path node', () => {
  it('emits only the stroke command when no marker is set', () => {
    const node = nodeWith({ paint: { kind: 'solid', color: '#000' }, width: 2 });
    const cmds = findNodeShape(node)!.paint!(node, POSE as never, {} as never);
    expect(cmds).toHaveLength(1);
  });

  // The renderer draws the head, where the view scale a `{ px }` size needs
  // is known; a painter only passes the marker through on its stroke.
  it('leaves the marker on the stroke for the renderer to draw', () => {
    const node = nodeWith({ paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: 'arrow' });
    const cmds = findNodeShape(node)!.paint!(node, POSE as never, {} as never);
    expect(cmds).toHaveLength(1);
    expect((cmds[0] as { stroke?: { markerEnd?: unknown } }).stroke?.markerEnd).toBe('arrow');
  });

  it('reaches past the path end for hit-testing', () => {
    const plain = nodeWith({ paint: { kind: 'solid', color: '#000' }, width: 2 });
    const marked = nodeWith({
      paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: 'arrow',
    });
    const inkOf = (n: unknown) =>
      findNodeShape(n as never)!.ink!(n as never, POSE as never, { scale: 1 } as never);
    expect(inkOf(marked)!.outset).toBeGreaterThan(inkOf(plain)!.outset);
  });

  // An open head stops the ribbon nowhere, but its arms still paint past the
  // line, and visible chrome is hittable.
  it.each(['arrow-open', 'bar'])('covers the painted extent of %s, which insets nothing', (key) => {
    const plain = nodeWith({ paint: { kind: 'solid', color: '#000' }, width: 2 });
    const marked = nodeWith({ paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: key });
    const inkOf = (n: unknown) =>
      findNodeShape(n as never)!.ink!(n as never, POSE as never, { scale: 1 } as never)!.outset;
    // A head turns with its segment, so it reaches its box's farthest corner: arrow-open's
    // (-3.367, ±2.007), bar's (-0.5, ±1.5). Both carry a 1-unit outline, half of it outside the geometry.
    const corner = key === 'arrow-open' ? Math.hypot(3.367, 2.007) : Math.hypot(0.5, 1.5);
    const reach = corner + 0.5;
    expect(inkOf(marked)).toBeCloseTo(inkOf(plain) + reach * 2, 3);
  });

  // A stroke with no paint draws its heads alone, so its line is no grab target.
  it('picks a paint-less stroke only at its heads', () => {
    const markerEnd = { key: 'test-red-arrow', drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: solid('#f00') } };
    const node = nodeWith({ paint: null, width: 2, markerEnd });
    const covers = (x: number, y: number) => shapeCoversPoint(node, POSE as never, x, y, { scale: 1 });
    expect(covers(100, 1)).toBe(true);
    expect(covers(50, 0)).toBe(false);
    expect(covers(50, 1)).toBe(false);
  });

  // A { px } head is built on screen, so its reach is screen pixels at any
  // scale, beside the world reach of the world-width line it caps.
  it('reaches a { px } marker size in screen pixels', () => {
    const node = nodeWith({
      paint: { kind: 'solid', color: '#000' }, width: 2,
      markerEnd: { key: 'arrow', size: { px: 8 } },
    });
    const ink = (scale: number) => findNodeShape(node)!.ink!(node, POSE as never, { scale } as never)!;
    // A centered 2-wide stroke reaches 1; the arrow's corner (-3, ±1.5) reaches √11.25 size units.
    for (const scale of [1, 4]) expect(ink(scale).outset).toBe(1);
    for (const scale of [1, 4]) expect(ink(scale).outsetPx).toBeCloseTo(8 * Math.hypot(3, 1.5), 9);
  });
});

/** A derived node paints the path handed to it on the paint context rather
 *  than one on its own data — an edge in a diagram, whose geometry is computed
 *  from the two nodes it joins. */
function derivedNodeWith(stroke: unknown) {
  return {
    id: 'e1',
    data: { fill: null, stroke },
    dependsOn: ['a', 'b'],
    derivePath: () => LINE,
  } as never;
}

describe('markers on a derived path', () => {
  const STROKE = { paint: { kind: 'solid', color: '#000' }, width: 2 };
  const paint = (node: unknown) =>
    findNodeShape(node as never)!.paint!(node as never, POSE as never, { derivedPath: LINE } as never);

  it('is painted by the derived painter, not the path one', () => {
    expect(findNodeShape(derivedNodeWith(STROKE) as never)!.id).toBe('kit:derived');
  });

  it('emits only the stroke command when no marker is set', () => {
    expect(paint(derivedNodeWith(STROKE))).toHaveLength(1);
  });

  it('leaves the marker on the stroke for the renderer to draw', () => {
    const cmds = paint(derivedNodeWith({ ...STROKE, markerEnd: 'arrow' }));
    expect(cmds).toHaveLength(1);
    expect((cmds[0] as { stroke?: { markerEnd?: unknown } }).stroke?.markerEnd).toBe('arrow');
  });
});

describe('a head with no paint to draw with', () => {
  const REGISTERED = [
    { id: 'test-own-fill', fill: solid('#f00') },
    { id: 'test-ring-only', fill: 'none' as const, outline: { width: 1, paint: solid('#f00') } },
  ].map((e) => ({ ...e, path: () => ({ kind: 'rect' as const, x: -2, y: -2, width: 4, height: 4 }), reads: [] }));
  let dispose: (() => void)[] = [];
  beforeEach(() => { dispose = REGISTERED.map((e) => registerMarker(e as never)); });
  afterEach(() => { for (const d of dispose) d(); });

  const at = (markerEnd: string) => nodeWith({ width: 2, markerEnd });
  const picks = (markerEnd: string) => shapeCoversPoint(at(markerEnd), POSE as never, 100, 1, { scale: 1 });
  const drawn = (markerEnd: string) => findNodeShape(at(markerEnd))!.drawnBounds!(at(markerEnd), POSE as never, { scale: 1 } as never)!;

  it('is neither picked nor measured when it inherits the paint the stroke lacks', () => {
    expect(picks('dot')).toBe(false);
    expect(drawn('dot')).toMatchObject({ x: 0, y: 0, width: 100, height: 1 });
  });

  it.each(['test-own-fill', 'test-ring-only'])('is picked and measured when %s brings its own', (key) => {
    expect(picks(key)).toBe(true);
    expect(drawn(key).width).toBeGreaterThan(100);
  });
});


describe.each(['plain', 'derived'])('%s dashed pick regions', (kind) => {
  function pickOf(path: PolygonPath, stroke: Stroke) {
    const derivedPath = kind === 'derived' ? pathFromParts([{ path, stroke }]) : undefined;
    const node = kind === 'derived'
      ? { id: 'n', data: {}, dependsOn: ['a'], derivePath: 'k' }
      : { id: 'n', data: { path, stroke } };
    const pose = { x: 0, y: 0, width: 100, height: 100 };
    return (x: number, y: number) => shapeCoversPoint(node as never, pose, x, y, { derivedPath: derivedPath ?? undefined, scale: 1 });
  }

  it('tracks changes to registered marker geometry', () => {
    const key = 'test-dashed-marker';
    const register = (height: number) => registerMarker({
      id: key, fill: solid('#f00'), reads: [],
      path: () => ({ kind: 'rect', x: -8, y: -height / 2, width: 8, height }),
    });
    const pick = pickOf(LINE, { paint: solid('#000'), dash: [10, 10], width: 1, markerEnd: key });
    const release = register(2);
    try {
      expect(pick(97, 5)).toBe(false);
      const releaseWide = register(20);
      try {
        expect(pick(97, 5)).toBe(true);
      } finally {
        releaseWide();
      }
    } finally {
      release();
    }
  });

  it('tracks changes to the default open-fill policy', () => {
    const before = defaultOpenFill();
    const path = pathFromD('M0 0 L100 0 L100 100') as PolygonPath;
    const pick = pickOf(path, { paint: solid('#000'), dash: [20, 10], width: 8, align: 'inner' });
    try {
      setDefaultOpenFill('close');
      expect(pick(10, 2)).toBe(true);
      setDefaultOpenFill('none');
      expect(pick(10, 2)).toBe(false);
    } finally {
      setDefaultOpenFill(before);
    }
  });
});
