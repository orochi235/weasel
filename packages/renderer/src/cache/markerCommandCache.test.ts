import { describe, it, expect, beforeEach } from 'vitest';
import * as fc from 'fast-check';
import type { CommandStroke } from '@weasel-js/paint';
import { PATH_M, PATH_L, PATH_C, PATH_Z, mat3, type PolygonPath } from '@weasel-js/geom';
import { registerMarker, getMarker, markerPlacementMap, markerPlacements, markerReach, type MarkerEntry } from '@weasel-js/stroke';
import { registerPaintDrawKind, type PaintDrawKind } from '../paintKinds';
import { cachedMarkerHeads, _markerShapesBuiltForTests, _resetMarkerCommandCacheForTests, type PlacedHead } from './markerCommandCache';
import { installFakeOffscreenCanvas, uninstallFakeOffscreenCanvas } from '../patterns/test-utils/fakeOffscreenCanvas';

/** The draws of each head, which a hit shares with the frame before. */
const cachedMarkerCommands = (...args: Parameters<typeof cachedMarkerHeads>) => cachedMarkerHeads(...args).map((h) => h.draws);
const cmdOf = (heads: PlacedHead[]) => heads[0].draws[0].cmd;

const LINE: PolygonPath = {
  kind: 'polygon',
  commands: new Uint8Array([PATH_M, PATH_L]),
  coords: new Float32Array([0, 0, 100, 0]),
  fillRule: 'nonzero',
};
const STROKE: CommandStroke = { paint: { color: '#000' }, width: 2, markerEnd: 'arrow' };

describe('cachedMarkerHeads', () => {
  beforeEach(() => _resetMarkerCommandCacheForTests());

  // A fresh head path every frame would miss the fill cache and re-upload.
  it('answers a repeat frame with the same commands', () => {
    const [a] = cachedMarkerCommands(LINE, STROKE, STROKE, 2, undefined);
    expect(a).toHaveLength(1);
    expect(cachedMarkerCommands(LINE, STROKE, STROKE, 2, undefined)[0]).toBe(a);
  });

  it('rebuilds when a resolved size changes', () => {
    const source: CommandStroke = { ...STROKE, markerEnd: { key: 'arrow', size: { px: 8 } } };
    const [at1] = cachedMarkerCommands(LINE, source, { ...source, markerEnd: { key: 'arrow', size: 8 } }, 2, undefined);
    const [at4] = cachedMarkerCommands(LINE, source, { ...source, markerEnd: { key: 'arrow', size: 2 } }, 2, undefined);
    expect(at4).not.toBe(at1);
  });

  it('draws a head again at the opacity its reference takes', () => {
    const dispose = registerMarker({ ...getMarker('arrow')!, id: 'red-tip', fill: { color: '#f00' } });
    try {
      const at = (opacity: number): CommandStroke => ({ ...STROKE, markerEnd: { key: 'red-tip', opacity } });
      const fill = (opacity: number) => cachedMarkerCommands(LINE, at(opacity), at(opacity), 2, undefined)[0]![0]!.cmd.fill;
      expect(fill(1)).not.toEqual(fill(0.25));
    } finally {
      dispose();
    }
  });

  it('moves its heads as the trim changes, building none', () => {
    const at = (end: number) => ({ ...STROKE, trim: { end } });
    const short = cachedMarkerHeads(LINE, at(0.4), at(0.4), 2, undefined);
    const built = _markerShapesBuiltForTests();
    const longer = cachedMarkerHeads(LINE, at(0.6), at(0.6), 2, undefined);
    expect(_markerShapesBuiltForTests()).toBe(built);
    expect(cmdOf(longer)).toBe(cmdOf(short));
    // The arrow's tip rides the window's front, 20 further on.
    expect(longer[0].transform[6] - short[0].transform[6]).toBeCloseTo(20, 4);
  });

  it('rebuilds when the registry changes', () => {
    const [before] = cachedMarkerCommands(LINE, STROKE, STROKE, 2, undefined);
    const dispose = registerMarker({ ...getMarker('arrow')!, fill: { color: '#f00' } });
    try {
      expect(cachedMarkerCommands(LINE, STROKE, STROKE, 2, undefined)[0]).not.toBe(before);
    } finally {
      dispose();
    }
  });

  it('draws each of two drawings under one key as itself, over one path and size', () => {
    const at = (d: string): CommandStroke => ({ ...STROKE, markerEnd: { key: 'tip', drawing: { d } } });
    const [short, long] = [at('M0 0L-2 1L-2 -1Z'), at('M0 0L-6 1L-6 -1Z')];
    const back = (s: CommandStroke) => Math.min(...(cmdOf(cachedMarkerHeads(LINE, s, s, 2, undefined)).path as PolygonPath).coords);
    expect([back(short), back(long), back(short)]).toEqual([-4, -12, -4]);
  });

  it('answers a repeat frame of a drawing with the same commands', () => {
    const s: CommandStroke = { ...STROKE, markerEnd: { key: 'tip', drawing: { d: 'M0 0L-2 1L-2 -1Z' } } };
    const [a] = cachedMarkerCommands(LINE, s, s, 2, undefined);
    expect(cachedMarkerCommands(LINE, { ...s }, { ...s }, 2, undefined)[0]).toBe(a);
  });

  // A painter that builds its stroke every frame — an animated vertex color,
  // an annotation rebuilt per render — still reuses its heads.
  it('answers an equal stroke in a new object with the same commands', () => {
    const [a] = cachedMarkerCommands(LINE, { ...STROKE }, { ...STROKE }, 2, undefined);
    const again = { ...STROKE, vertexColors: [1, 0, 0, 1, 0, 0, 1, 1] };
    expect(cachedMarkerCommands(LINE, again, again, 2, undefined)[0]).toBe(a);
  });

  // Per-vertex widths decide how finely a curve is flattened, which is where
  // a head on it sits and which way it points.
  it('places heads again when per-vertex widths change the flattening', () => {
    const curve: PolygonPath = {
      kind: 'polygon',
      commands: new Uint8Array([PATH_M, PATH_C]),
      coords: new Float32Array([0, 0, 0, 100, 100, 100, 100, 0]),
      fillRule: 'nonzero',
    };
    // A head that says what it reads is cached by value, across stroke objects.
    const dispose = registerMarker({ ...getMarker('arrow')!, id: 'app-arrow', reads: [] });
    try {
      // Trimmed, so the head sits inside the curve rather than at its end.
      const plain: CommandStroke = { ...STROKE, markerEnd: 'app-arrow', trim: { end: 0.47 } };
      const wide: CommandStroke = { ...plain, vertexWidths: [2, 2, 2, 80] };
      const fresh = cachedMarkerHeads(curve, wide, wide, 2, 0.5).map((h) => [...h.transform]);
      _resetMarkerCommandCacheForTests();
      cachedMarkerHeads(curve, plain, plain, 2, 0.5);
      const after = cachedMarkerHeads(curve, wide, wide, 2, 0.5).map((h) => [...h.transform]);
      expect(after).toEqual(fresh);
    } finally {
      dispose();
    }
  });

  it('repaints a head in a new paint without rebuilding its geometry', () => {
    const a = cmdOf(cachedMarkerHeads(LINE, STROKE, STROKE, 2, undefined));
    const blue: CommandStroke = { ...STROKE, paint: { color: '#00f' } };
    const b = cmdOf(cachedMarkerHeads(LINE, blue, blue, 2, undefined));
    expect(b.fill).toEqual({ paint: { color: '#00f' } });
    expect(b.path).toBe(a.path);
  });

  function lengthHead(reads?: MarkerEntry['reads']): MarkerEntry {
    return {
      id: 'app-grow',
      ...(reads ? { reads } : {}),
      path: ({ size, stroke }) => {
        const len = (stroke.miterLimit ?? 1) * size;
        return {
          kind: 'polygon',
          commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
          coords: new Float32Array([0, 0, -len, -size, -len, size]),
          fillRule: 'nonzero',
        };
      },
    };
  }

  it('rebuilds when a field a head declares it reads changes', () => {
    const dispose = registerMarker(lengthHead(['miterLimit']));
    try {
      const s1: CommandStroke = { ...STROKE, markerEnd: 'app-grow', miterLimit: 1 };
      const [a] = cachedMarkerCommands(LINE, s1, s1, 2, undefined);
      expect(cachedMarkerCommands(LINE, { ...s1 }, { ...s1 }, 2, undefined)[0]).toBe(a);
      const s2 = { ...s1, miterLimit: 4 };
      expect(cachedMarkerCommands(LINE, s2, s2, 2, undefined)[0]).not.toBe(a);
    } finally {
      dispose();
    }
  });

  it('draws and measures a head reading a paint that carries data JSON refuses', () => {
    const dispose = registerMarker(lengthHead(['paint', 'miterLimit']));
    try {
      const plain: CommandStroke = { ...STROKE, markerEnd: 'app-grow' };
      const [head] = cachedMarkerCommands(LINE, plain, plain, 2, undefined);
      expect(cachedMarkerCommands(LINE, { ...plain }, { ...plain }, 2, undefined)[0]).toBe(head);
      const model: Record<string, unknown> = {};
      const cyclic = { color: '#000', model };
      model.paint = cyclic;
      for (const paint of [cyclic, { color: '#000', id: 1n }]) {
        const s: CommandStroke = { ...plain, paint };
        const [own] = cachedMarkerCommands(LINE, s, s, 2, undefined);
        expect(own[0].cmd.path).toEqual(head[0].cmd.path);
        expect(cachedMarkerCommands(LINE, s, s, 2, undefined)[0]).toBe(own);
        expect(markerReach(s)).toEqual(markerReach(plain));
      }
    } finally {
      dispose();
    }
  });

  it('resolves a head\'s tile fill once it can, rather than keeping the draws made without it', () => {
    const dispose = registerMarker({ ...getMarker('arrow')!, id: 'tiled', fill: { kind: 'hatch', color: '#0fb5a8' } });
    try {
      const stroke: CommandStroke = { ...STROKE, markerEnd: 'tiled' };
      uninstallFakeOffscreenCanvas();
      expect(cachedMarkerCommands(LINE, stroke, stroke, 2, undefined)).toEqual([]);
      installFakeOffscreenCanvas();
      const [head] = cachedMarkerCommands(LINE, stroke, stroke, 2, undefined);
      expect(head[0].cmd.fill?.paint).toMatchObject({ kind: 'texture' });
    } finally {
      uninstallFakeOffscreenCanvas();
      dispose();
    }
  });

  it('keeps a marker key ending in @ apart from a ref to the key before it', () => {
    const disposeAt = registerMarker({ ...getMarker('arrow')!, id: 'tip@', reads: [] });
    const dispose = registerMarker({ ...lengthHead([]), id: 'tip' });
    try {
      const bare: CommandStroke = { ...STROKE, markerEnd: 'tip@' };
      const ref: CommandStroke = { ...STROKE, markerEnd: { key: 'tip' } };
      const a = cmdOf(cachedMarkerHeads(LINE, bare, bare, 2, undefined));
      const b = cmdOf(cachedMarkerHeads(LINE, ref, ref, 2, undefined));
      expect(b.path).not.toBe(a.path);
    } finally {
      dispose();
      disposeAt();
    }
  });

  // It may read any field, so only the same stroke object is known to match.
  it('rebuilds for a new stroke object when a head does not say what it reads', () => {
    const dispose = registerMarker(lengthHead());
    try {
      const s1: CommandStroke = { ...STROKE, markerEnd: 'app-grow', miterLimit: 1 };
      const [a] = cachedMarkerCommands(LINE, s1, s1, 2, undefined);
      expect(cachedMarkerCommands(LINE, s1, s1, 2, undefined)[0]).toBe(a);
      const s2 = { ...s1, miterLimit: 4 };
      expect(cachedMarkerCommands(LINE, s2, s2, 2, undefined)[0]).not.toBe(a);
    } finally {
      dispose();
    }
  });

  it('places heads where an uncached stroke does, whatever vertex widths and metric came before', async () => {
    const curve: PolygonPath = {
      kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_C]),
      coords: new Float32Array([0, 0, 40, 90, 60, -90, 100, 10]), fillRule: 'nonzero',
    };
    const length = fc.double({ min: 0.5, max: 30, noNaN: true });
    await fc.assert(fc.property(
      length, fc.array(length, { minLength: 1, maxLength: 3 }), fc.double({ min: 1, max: 12, noNaN: true }),
      (width, widths, stretch) => {
        _resetMarkerCommandCacheForTests();
        const ribbon = { metric: { p: stretch, q: 0, r: 1 / stretch }, pxPerUnit: 1 };
        const head = { ...STROKE, width, markerMid: 'arrow', markerStart: 'arrow' };
        for (const vertexWidths of [undefined, [width, width], widths, undefined]) {
          const s: CommandStroke = { ...head, vertexWidths };
          const cached = cachedMarkerHeads(curve, s, s, width, 0.25, { ribbon }).map((h) => Array.from(h.transform));
          const fresh = markerPlacements(curve, s, width, 0.25, { ribbon })
            .map((at) => Array.from(mat3.fromAffine(markerPlacementMap(at))));
          expect(cached).toEqual(fresh);
        }
      },
    ), { numRuns: 40 });
  });

  it('converts a head\'s own paint again when its kind is overridden or the override is dropped, keeping the shape', () => {
    const kind = (by: number) => ({
      id: 'marker-test-moved',
      toLocalUnits: (fill: object) => ({ ...fill, by, units: 'local' }),
      toBoundsUnits: (fill: object) => fill,
    }) as unknown as PaintDrawKind;
    const releases = [
      registerPaintDrawKind(kind(1)),
      registerMarker({ ...getMarker('arrow')!, id: 'moved', fill: { kind: 'marker-test-moved', units: 'bounds' } as never }),
    ];
    try {
      const stroke: CommandStroke = { ...STROKE, markerEnd: 'moved' };
      const paint = () => cmdOf(cachedMarkerHeads(LINE, stroke, stroke, 2, undefined)).fill?.paint;
      expect(paint()).toMatchObject({ by: 1 });
      const built = _markerShapesBuiltForTests();
      const drop = registerPaintDrawKind(kind(2));
      expect(paint()).toMatchObject({ by: 2 });
      drop();
      expect(paint()).toMatchObject({ by: 1 });
      expect(_markerShapesBuiltForTests()).toBe(built);
    } finally {
      for (const release of releases.reverse()) release();
    }
  });
});
