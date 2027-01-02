import { describe, it, expect } from 'vitest';
import { cachedMarkerHeads } from './cache/markerCommandCache';
import { registerPaintDrawKindLoader, warmPaintKinds, type PaintDrawKind } from './paintKinds';
import type { Paint } from '@weasel-js/paint';
import { markerDrawCommands, placedMarkerCommands, shapeDrawsFor } from './markerCommands';
import { resolveStrokeLengths, type ResolvedCommandStroke } from './strokeLengths';
import { markerHeads, markerPlacementMap, markerPlacements, markerReach, markerShape, strokeMetricOf, type StrokeSpaces } from '@weasel-js/stroke';
import { registerMarker, type MarkerEntry } from '@weasel-js/stroke';
import { PATH_Z, PATH_M, PATH_L, mat3, boundsOfPath, flatSubpaths, pathFromD, resolveCorners, transformPath, withCorner, type PolygonPath } from '@weasel-js/geom';
import type { CommandPaint, CommandStroke } from '@weasel-js/paint';

const LINE: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L]),
  coords: new Float32Array([0, 0, 100, 0]),
  fillRule: 'nonzero',
};
const PAINT = { kind: 'solid', color: '#f00' } as const;
const BASE: ResolvedCommandStroke = { paint: PAINT, width: 2 };

function expectPath(command: ReturnType<typeof markerDrawCommands>[number]) {
  expect(command.kind).toBe('path');
  if (command.kind !== 'path') throw new Error('Expected a path command');
  return command;
}

describe('markerDrawCommands', () => {
  it('hands a head the width it was given for a stroke that omits its own', () => {
    const widths: unknown[] = [];
    const dispose = registerMarker({
      id: 'app:stem',
      path: ({ stroke }) => { widths.push(stroke.width); return pathFromD('M0 0L-2 1L-2 -1Z') as PolygonPath; },
    });
    try {
      markerDrawCommands(LINE, { paint: PAINT, markerEnd: 'app:stem' }, 1, undefined);
      const drawn: CommandStroke = { paint: PAINT, markerEnd: 'app:stem' };
      cachedMarkerHeads(LINE, drawn, drawn, 1, undefined);
      expect(widths).toEqual([1, 1]);
    } finally {
      dispose();
    }
  });

  it('draws no head on a stroke with no width, one sized on its own included', () => {
    expect(markerDrawCommands(LINE, { ...BASE, width: 0, markerEnd: { key: 'arrow', size: 4 } }, 0, undefined)).toEqual([]);
  });

  it('emits nothing for a stroke with no markers', () => {
    expect(markerDrawCommands(LINE, BASE, 2, undefined)).toEqual([]);
  });

  it('emits one filled command for a filled head', () => {
    const cmds = markerDrawCommands(LINE, { ...BASE, markerEnd: 'arrow' }, 2, undefined);
    expect(cmds).toHaveLength(1);
    expect(expectPath(cmds[0]).fill).toEqual({ paint: PAINT });
    expect(expectPath(cmds[0]).stroke).toBeUndefined();
  });

  it('emits one outlined command for an open head', () => {
    const cmds = markerDrawCommands(LINE, { ...BASE, markerEnd: 'arrow-open' }, 2, undefined);
    expect(cmds).toHaveLength(1);
    expect(expectPath(cmds[0]).fill).toBeUndefined();
    expect(expectPath(cmds[0]).stroke?.paint).toEqual(PAINT);
    // outline width 1 marker unit at size 2.
    expect(expectPath(cmds[0]).stroke?.width).toBeCloseTo(2, 6);
  });

  it('emits an outline-only command for the hollow built-in', () => {
    const cmds = markerDrawCommands(LINE, { ...BASE, markerEnd: 'diamond-hollow' }, 2, undefined);
    expect(cmds).toHaveLength(1);
    expect(expectPath(cmds[0]).fill).toBeUndefined();
    expect(expectPath(cmds[0]).stroke).toBeDefined();
  });

  it.each([0, -1, Number.NaN])('emits nothing for an unfilled head whose outline is %s wide', (width) => {
    const dispose = registerMarker({
      id: 'app:thin', fill: 'none', outline: { width, paint: PAINT },
      path: () => pathFromD('M0 0L-2 1L-2 -1Z') as PolygonPath,
    });
    try {
      const unpainted: ResolvedCommandStroke = { width: 2, markerEnd: 'app:thin' };
      expect(placedMarkerCommands(LINE, unpainted, 2, undefined, {}, 'own')).toEqual([]);
      expect(markerDrawCommands(LINE, { ...BASE, markerEnd: 'app:thin' }, 2, undefined)).toEqual([]);
    } finally {
      dispose();
    }
  });

  it('sizes a head given on screen by the transform resolveStrokeLengths resolved it against', () => {
    const zoom3 = new Float32Array([3, 0, 0, 0, 3, 0, 0, 0, 1]);
    const raw: CommandStroke = { ...BASE, markerEnd: { key: 'dot', size: { px: 12 } } };
    const { cmd, spaces } = resolveStrokeLengths(zoom3, { kind: 'path', path: LINE, stroke: raw }, { quantize: false });
    const [onScreen] = markerDrawCommands(LINE, cmd.stroke, 2, undefined, spaces);
    const [inWorld] = markerDrawCommands(LINE, { ...BASE, markerEnd: { key: 'dot', size: 4 } }, 2, undefined);
    expect(boundsOfPath(expectPath(onScreen).path)).toEqual(boundsOfPath(expectPath(inWorld).path));
    // @ts-expect-error an unresolved `{ px }` size has no transform to resolve against here
    markerDrawCommands(LINE, raw, 2, undefined);
  });

  it.each([5, 10, 21])('reuses the placement scale for a %s px marker outline', (px) => {
    const model = mat3.fromAffine([2, 0, 0, 0.605, 0, 0]);
    const paint: CommandPaint = {
      kind: 'radial-gradient',
      center: { x: 0, y: 0 },
      radius: 100,
      stops: [{ offset: 0, color: '#fff' }, { offset: 1, color: '#000' }],
      units: 'local',
    };
    const dispose = registerMarker({
      id: 'app:screen-ring',
      fill: 'none',
      outline: { width: 0.1 },
      path: ({ size }) => pathFromD(`M0 0L${size} 0`) as PolygonPath,
    });
    try {
      const raw: CommandStroke = { paint, width: 2, markerEnd: { key: 'app:screen-ring', size: { px } } };
      const { cmd, spaces } = resolveStrokeLengths(model, { kind: 'path', path: LINE, stroke: raw });
      const [head] = cachedMarkerHeads(LINE, raw, cmd.stroke, 2, undefined, spaces);
      const [group] = placedMarkerCommands(LINE, cmd.stroke, 2, undefined, spaces);
      expect(group).toMatchObject({ kind: 'group', transform: head.transform, keepPaintFrame: true });
      if (group.kind !== 'group') throw new Error('Expected a placement group');
      const [outline] = group.children;
      expect(outline).toEqual(head.draws[0].cmd);
      if (outline.kind !== 'path' || !outline.stroke) throw new Error('Expected an outline path');
      const resolved = resolveStrokeLengths(mat3.multiply(model, group.transform!), { ...outline, stroke: outline.stroke });
      expect(resolved.cmd.stroke?.width).toBe(head.draws[0].cmd.stroke?.width);
    } finally {
      dispose();
    }
  });

  it('emits fill and outline together when an entry declares both', () => {
    // The UML aggregation diamond: filled *and* outlined. This is the case a
    // single `mode: 'fill' | 'stroke'` field could not express, and the reason
    // an entry carries the two independently.
    const dispose = registerMarker({
      id: 'app:both',
      inset: 2,
      fill: { kind: 'solid', color: '#fff' },
      outline: { width: 0.5 },
      path: ({ size }) => ({
        kind: 'polygon',
        commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
        coords: new Float32Array([0, 0, -2 * size, -size, -2 * size, size]),
        fillRule: 'nonzero',
      }),
    });
    try {
      const cmds = markerDrawCommands(LINE, { ...BASE, markerEnd: 'app:both' }, 2, undefined);
      expect(cmds).toHaveLength(2);
      expect(cmds[0]).toMatchObject({
        kind: 'group', children: [{ kind: 'path', fill: { paint: { kind: 'solid', color: '#fff' } } }],
      });
      expect(expectPath(cmds[1]).stroke?.paint).toEqual(PAINT);
      expect(expectPath(cmds[1]).stroke?.width).toBeCloseTo(1, 6);
    } finally {
      dispose();
    }
  });

  it("gives under paints: 'own' each head with a part in its own paint whole, fill before outline, and no other", () => {
    const tri = ({ size }: { size: number }): PolygonPath => ({
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
      coords: new Float32Array([0, 0, -2 * size, -size, -2 * size, size]), fillRule: 'nonzero',
    });
    const white = { kind: 'solid', color: '#fff' } as const;
    const dispose = registerMarker({ id: 'app:own-fill-line-ring', fill: white, outline: { width: 0.5 }, path: tri });
    try {
      const stroke: ResolvedCommandStroke = { ...BASE, markerStart: 'arrow', markerEnd: 'app:own-fill-line-ring' };
      const own = placedMarkerCommands(LINE, stroke, 2, undefined, {}, 'own');
      expect(own).toEqual(markerDrawCommands(LINE, { ...BASE, markerEnd: 'app:own-fill-line-ring' }, 2, undefined));
      expect(own).toHaveLength(2);
      expect(own[0]).toMatchObject({ kind: 'group', children: [{ fill: { paint: white } }] });
      expect(expectPath(own[1]).stroke?.paint).toEqual(PAINT);
    } finally {
      dispose();
    }
  });

  it("resolves a head's own bounds-relative fill against the head's box", () => {
    const dispose = registerMarker({
      id: 'app:shaded',
      inset: 2,
      fill: {
        kind: 'linear-gradient',
        from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
        stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
        units: 'bounds',
      },
      path: ({ size }) => ({
        kind: 'polygon',
        commands: new Uint8Array([PATH_M, PATH_L, PATH_L]),
        coords: new Float32Array([0, 0, -2 * size, -size, -2 * size, size]),
        fillRule: 'nonzero',
      }),
    });
    try {
      const vertical = { ...LINE, coords: new Float32Array([0, 0, 0, 100]) };
      const [cmd] = markerDrawCommands(vertical, { ...BASE, markerEnd: 'app:shaded' }, 2, undefined);
      expect(cmd).toMatchObject({
        kind: 'group',
        children: [{ fill: { paint: { units: 'local', from: { x: -4 }, to: { x: 0 } } } }],
      });
      if (cmd.kind !== 'group') throw new Error('Expected a group command');
      expect(cmd.transform![0]).toBeCloseTo(0);
      expect(cmd.transform![1]).toBeCloseTo(1);
    } finally {
      dispose();
    }
  });

  it('places the head at the line end, rotated to point along it', () => {
    const cmds = markerDrawCommands(LINE, { ...BASE, markerEnd: 'arrow' }, 2, undefined);
    const path = expectPath(cmds[0]).path as PolygonPath;
    // Anchor vertex lands on the line's end point.
    expect(path.coords[0]).toBeCloseTo(100, 4);
    expect(path.coords[1]).toBeCloseTo(0, 4);
    // Body trails back toward -X.
    expect(path.coords[2]).toBeLessThan(100);
  });

  it('emits a command per subpath end', () => {
    const two: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_L, PATH_M, PATH_L]),
      coords: new Float32Array([0, 0, 10, 0, 20, 0, 30, 0]),
      fillRule: 'nonzero',
    };
    const cmds = markerDrawCommands(two, { ...BASE, markerEnd: 'arrow' }, 2, undefined);
    expect(cmds).toHaveLength(2);
  });

  it('drops an unregistered key without throwing', () => {
    expect(markerDrawCommands(LINE, { ...BASE, markerEnd: 'app:nope' }, 2, undefined)).toEqual([]);
  });

  it('honours a fixed orient angle, ignoring the line direction', () => {
    // A vertical bar that must stay vertical whatever the line does.
    const dispose = registerMarker({
      id: 'app:fixed',
      orient: 0,
      path: ({ size }) => ({
        kind: 'polygon',
        commands: new Uint8Array([PATH_M, PATH_L]),
        coords: new Float32Array([0, -size, 0, size]),
        fillRule: 'nonzero',
      }),
      fill: 'none',
      outline: { width: 1 },
    });
    try {
      // A line running up-and-right; with orient 'auto' the bar would tilt.
      const diagonal: PolygonPath = {
        kind: 'polygon',
        commands: new Uint8Array([PATH_M, PATH_L]),
        coords: new Float32Array([0, 0, 50, 50]),
        fillRule: 'nonzero',
      };
      const cmds = markerDrawCommands(diagonal, { ...BASE, markerEnd: 'app:fixed' }, 2, undefined);
      const path = expectPath(cmds[0]).path as PolygonPath;
      // Both endpoints share an x — the bar did not rotate with the line.
      expect(path.coords[0]).toBeCloseTo(path.coords[2], 6);
    } finally {
      dispose();
    }
  });
});

/** A head whose length is the stroke's miter limit, in marker units. */
function growingHead(reads?: MarkerEntry['reads']): MarkerEntry {
  return {
    id: 'app-grow',
    ...(reads ? { reads } : {}),
    path: ({ size, stroke }) => {
      const len = (stroke.miterLimit ?? 1) * size;
      return {
        kind: 'polygon',
        commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
        coords: new Float32Array([0, 0, -len, -0.5 * size, -len, 0.5 * size]),
        fillRule: 'nonzero',
      };
    },
  };
}

describe('markerReach', () => {
  const at = (miterLimit: number, width = 2): CommandStroke => ({ ...BASE, width, miterLimit, markerEnd: 'app-grow' });

  it.each([
    ['a head that does not say what it reads', undefined],
    ['a head that declares the field it reads', ['miterLimit'] as const],
  ])('follows the stroke field that shapes %s', (_, reads) => {
    const dispose = registerMarker(growingHead(reads as MarkerEntry['reads']));
    try {
      // The head's farthest corner, (-len, ±size / 2), at size 2.
      expect(markerReach(at(1)).world).toBeCloseTo(2 * Math.hypot(1, 0.5), 6);
      expect(markerReach(at(10)).world).toBeCloseTo(2 * Math.hypot(10, 0.5), 6);
    } finally {
      dispose();
    }
  });

  it('measures a head once per size across equal strokes when it declares what it reads', () => {
    let built = 0;
    const head = growingHead(['miterLimit']);
    const counted: MarkerEntry = { ...head, path: (ctx) => { built++; return head.path(ctx); } };
    const dispose = registerMarker(counted);
    try {
      markerReach(at(3));
      markerReach(at(3));
      // A head is measured at the size it is drawn, so a wider stroke's head is built again, once.
      markerReach(at(3, 5));
      markerReach(at(3, 5));
      expect(built).toBe(2);
    } finally {
      dispose();
    }
  });
});

it('recomputes a trimmed marker when alignment changes the curve flattening', () => {
  const path = pathFromD('M 0 0 C 0 100 100 100 100 0');
  const centered: CommandStroke = { ...BASE, width: 2, trim: { end: 0.23 }, markerEnd: 'arrow' };
  const inner: CommandStroke = { ...centered, align: 'inner' };
  const [before] = cachedMarkerHeads(path, centered, centered, 2, 0.1);
  const [after] = cachedMarkerHeads(path, inner, inner, 2, 0.1);
  const [fresh] = cachedMarkerHeads({ ...path }, inner, inner, 2, 0.1);
  expect(after.transform).toEqual(fresh.transform);
  expect(after.transform).not.toEqual(before.transform);
});

describe('a rounded head sized on screen', () => {
  const SHAPE = pathFromD('M 0 -10 L 20 -10 L 20 10 L 0 10 Z') as PolygonPath;

  // The renderer draws the head's own shape, its corners resolved, through the placement.
  it.each([
    ['a nonuniform scale', 3, 1],
    ['a uniform scale', 4, 4],
  ])('is placed under %s with the corners the renderer draws', (_, sx, sy) => {
    const rounded = [1, 2].reduce((p, corner) => withCorner(p, corner, { shape: 'round', radius: 8 }), SHAPE);
    const dispose = registerMarker({ id: 'app:rounded', path: () => rounded });
    try {
      const { metric, scale } = strokeMetricOf(sx, 0, 0, sy);
      const spaces: StrokeSpaces = metric ? { end: { metric, pxPerUnit: scale } } : {};
      const stroke: ResolvedCommandStroke = { ...BASE, markerEnd: 'app:rounded' };
      const [at] = markerPlacements(LINE, stroke, 2, undefined, spaces);
      const drawn = transformPath(resolveCorners(markerShape(at.entry, at.size, stroke) as PolygonPath), markerPlacementMap(at));
      const outline = (p: PolygonPath) => flatSubpaths(resolveCorners(p), 0.001).closed[0];
      const want = outline(drawn as PolygonPath);
      const [head] = markerHeads(LINE, stroke, 2, undefined, spaces);
      const [command] = markerDrawCommands(LINE, stroke, 2, undefined, spaces);
      for (const path of [head.path, expectPath(command).path as PolygonPath]) {
        expect(boundsOfPath(path)).toEqual(boundsOfPath(drawn));
        const got = outline(path);
        // Every point of one outline lies on the other.
        for (let i = 0; i < got.length; i += 2) expect(distanceTo(want, got[i], got[i + 1])).toBeLessThan(0.01);
      }
    } finally {
      dispose();
    }
  });

  /** From (`x`, `y`) to the closed polyline `points`. */
  function distanceTo(points: readonly number[], x: number, y: number): number {
    let best = Infinity;
    for (let i = 0; i < points.length; i += 2) {
      const j = (i + 2) % points.length;
      const dx = points[j] - points[i], dy = points[j + 1] - points[i + 1];
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - points[i]) * dx + (y - points[i + 1]) * dy) / len2)) : 0;
      best = Math.min(best, Math.hypot(points[i] + dx * t - x, points[i + 1] + dy * t - y));
    }
    return best;
  }
});

describe('a head painted in a kind that loads on first use', () => {
  it('leaves a disabled outline’s paint unloaded and the fill resolved', () => {
    const id = 'marker-test-disabled-outline';
    let requested = false;
    const off = registerPaintDrawKindLoader(id, () => {
      requested = true;
      return new Promise<PaintDrawKind>(() => {});
    });
    const shape = pathFromD('M0 0L-4 2L-4 -2Z') as PolygonPath;
    try {
      const head: MarkerEntry = {
        id: 'app:disabled-outline',
        outline: { width: 0, paint: { kind: id, units: 'bounds' } as unknown as Paint },
        path: () => shape,
      };
      const { resolved, draws } = shapeDrawsFor(head, shape, 1, BASE);
      expect(resolved).toBe(true);
      expect(draws).toHaveLength(1);
      expect(draws[0].cmd.stroke).toBeUndefined();
      expect(requested).toBe(false);
    } finally {
      off();
    }
  });

  it('is converted on the first draw after the kind lands, and cached from then on', async () => {
    const id = 'marker-test-lazy-wash';
    const kind = {
      id,
      toLocalUnits: (fill: Paint, box: { x: number; y: number }) => ({ ...fill, origin: { x: box.x, y: box.y }, units: 'local' }),
      toBoundsUnits: (fill: Paint) => ({ ...fill, units: 'bounds' }),
    } as unknown as PaintDrawKind;
    const offLoader = registerPaintDrawKindLoader(id, () => Promise.resolve(kind));
    const offMarker = registerMarker({
      id: 'app:lazy-washed', inset: 2,
      fill: { kind: id, units: 'bounds' } as unknown as Paint,
      path: () => pathFromD('M0 0L-4 2L-4 -2Z') as PolygonPath,
    });
    try {
      const stroke: CommandStroke = { ...BASE, markerEnd: 'app:lazy-washed' };
      const fillOf = () => {
        const [head] = cachedMarkerHeads(LINE, stroke, stroke, 2, undefined);
        return head.draws[0]!.cmd.fill!.paint as unknown as { units: string };
      };
      expect(fillOf().units).toBe('bounds');
      await warmPaintKinds([id]);
      const converted = fillOf();
      expect(converted).toMatchObject({ units: 'local', origin: { x: -4, y: -2 } });
      expect(fillOf()).toBe(converted);
    } finally {
      offMarker();
      offLoader();
    }
  });
});
