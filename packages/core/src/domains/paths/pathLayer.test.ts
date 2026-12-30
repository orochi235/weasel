import { describe, expect, it, vi } from 'vitest';
import { createPathLayer, pathLayerIndexKey } from './pathLayer';
import { polygonFromPoints, rectPath, type Path } from '@weasel-js/geom';
import type { CommandStroke, CommandFill } from '@weasel-js/paint';
import { createColorOverrideRegistry, createTrimOverrideRegistry } from '@weasel-js/animator';

// createPathLayer emits raw world-space PathDrawCommands. The viewToMat3
// wrap is applied at drawLayers orchestration time, not in the layer itself
// (see src/core/layers/render.test.ts for the wrap behavior).

describe('createPathLayer', () => {
  it('emits one path command per visible node', () => {
    const path: Path = rectPath(0, 0, 10, 10);
    const fill: CommandFill = { paint: { kind: 'solid', color: '#fff' } };
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }, { id: 'b' }],
      getPath: () => path,
      getFill: () => fill,
    });
    const tree = layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(tree).toHaveLength(2);
    expect(tree[0]).toMatchObject({ kind: 'path', path, fill });
    expect(tree[1]).toMatchObject({ kind: 'path', path, fill });
  });

  it('draws a node token that is null or a primitive, keyed by its index', () => {
    const path: Path = rectPath(0, 0, 10, 10);
    const fill: CommandFill = { paint: { kind: 'solid', color: '#fff' } };
    const layer = createPathLayer<null | number>({ getNodes: () => [null, 7], getPath: () => path, getFill: () => fill });
    const tree = layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(tree).toHaveLength(2);
  });

  it('skips hidden nodes', () => {
    const path: Path = rectPath(0, 0, 10, 10);
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }, { id: 'b' }],
      getPath: () => path,
      getFill: () => ({ paint: { kind: 'solid', color: '#f00' } }),
      isHidden: (n) => n.id === 'b',
    });
    const tree = layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(tree).toHaveLength(1);
  });

  it('skips nodes with no fill and no stroke', () => {
    const path: Path = rectPath(0, 0, 10, 10);
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => path,
      // no getFill or getStroke
    });
    const tree = layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(tree).toHaveLength(0);
  });

  it('passes stroke through when getStroke returns a stroke', () => {
    const path: Path = rectPath(0, 0, 10, 10);
    const stroke: CommandStroke = { paint: { kind: 'solid', color: '#000' }, width: 2 };
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => path,
      getStroke: () => stroke,
    });
    const tree = layer.draw(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 100, height: 100, dpr: 1 });
    expect(tree[0]).toMatchObject({ kind: 'path', path, stroke });
  });
});

describe('createPathLayer — getVertexColors', () => {
  it('threads per-anchor colors through to the emitted PathDrawCommand', () => {
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    const colors = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1];
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => path,
      getVertexColors: () => colors,
    });
    const out = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    const cmd = out[0] as any;
    expect(cmd.vertexColors).toEqual(colors);
    // Placeholder fill is synthesized so the renderer's gate passes.
    expect(cmd.fill).toEqual({ paint: { color: '#ffffff' } });
  });

  it('explicit fill from getFill wins over the synthesized placeholder', () => {
    const path = rectPath(0, 0, 10, 10);
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => path,
      getFill: () => ({ paint: { color: '#abcdef', opacity: 0.5 } }),
      getVertexColors: () => [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1],
    });
    const out = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    const cmd = out[0] as any;
    expect(cmd.fill).toEqual({ paint: { color: '#abcdef', opacity: 0.5 } });
  });

  it('warns and drops colors when the array length does not match 4 × anchor count (dev mode)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    // 3 anchors → expects 12 floats; supply 8.
    // Mismatched colors drop both the array and the placeholder, skipping the node entirely.
    const layer = createPathLayer({
      getNodes: () => [{ id: 'wrong' }],
      getPath: () => path,
      getVertexColors: () => [1, 0, 0, 1, 0, 1, 0, 1],
    });
    const out = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    expect(out).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('warns once per (layer-id, node-id) pair across multiple draw calls', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    const layer = createPathLayer({
      id: 'L1',
      getNodes: () => [{ id: 'wrong' }],
      getPath: () => path,
      getFill: () => ({ paint: { color: '#f00' } }), // Explicit fill so node is rendered despite bad colors
      getVertexColors: () => [1, 0, 0, 1],
    });
    layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('forgets a warning once a draw no longer meets the mismatch, so it holds only what is drawn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    let nodes = [{ id: 'wrong' }];
    const layer = createPathLayer({
      getNodes: () => nodes,
      getPath: () => path,
      getFill: () => ({ paint: { color: '#f00' } }),
      getVertexColors: () => [1, 0, 0, 1],
    });
    const draw = () => layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    draw();
    nodes = [];
    draw();
    nodes = [{ id: 'wrong' }];
    draw();
    draw();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('createPathLayer — getStrokeVertexColors', () => {
  it('threads stroke vertex colors onto Stroke.vertexColors with placeholder stroke', () => {
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    const colors = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1];
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => path,
      getStrokeVertexColors: () => colors,
    });
    const out = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    const cmd = out[0] as any;
    expect(cmd.stroke.vertexColors).toEqual(colors);
    expect(cmd.stroke.paint).toEqual({ color: '#ffffff' });
    expect(cmd.stroke.width).toBe(1);
  });

  it('threads stroke vertex colors onto an existing CommandStroke (overriding any pre-set vertexColors)', () => {
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    const colors = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1];
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => path,
      getStroke: () => ({ paint: { color: '#000' }, width: 3 }),
      getStrokeVertexColors: () => colors,
    });
    const out = layer.draw(undefined, { x: 0, y: 0, scale: { x: 1, y: 1 } } as any, { width: 100, height: 100, dpr: 1 });
    const cmd = out[0] as any;
    expect(cmd.stroke.vertexColors).toEqual(colors);
    expect(cmd.stroke.paint).toEqual({ color: '#000' });
    expect(cmd.stroke.width).toBe(3);
  });
});

describe('createPathLayer color overrides', () => {
  const triangle = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }]);
  const baseFillColors = [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255];
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } } as any;
  const size = { width: 100, height: 100, dpr: 1 };

  it('keeps an explicit numeric ID separate from an anonymous path at that index', () => {
    const colorOverrides = createColorOverrideRegistry();
    const trimOverrides = createTrimOverrideRegistry();
    colorOverrides.set('1', 'fill', baseFillColors);
    trimOverrides.set('1', { end: 0.5 });
    const layer = createPathLayer({
      getNodes: () => [{ id: '1' }, {}],
      getPath: () => triangle,
      getStroke: () => ({ paint: { color: '#fff' }, width: 2 }),
      colorOverrides, trimOverrides,
    });
    const [explicit, anonymous] = layer.draw(undefined, view, size);
    expect(explicit).toMatchObject({ vertexColors: baseFillColors, stroke: { trim: { end: 0.5 } } });
    expect(anonymous).not.toHaveProperty('vertexColors');
    expect(anonymous).not.toHaveProperty('stroke.trim');
    colorOverrides.set(pathLayerIndexKey(1), 'fill', baseFillColors);
    trimOverrides.set(pathLayerIndexKey(1), { end: 0.25 });
    expect(layer.draw(undefined, view, size)[1]).toMatchObject({
      vertexColors: baseFillColors, stroke: { trim: { end: 0.25 } },
    });
  });

  it('passes the stroke descriptor palette to a function override', () => {
    const registry = createColorOverrideRegistry();
    registry.set('tri', 'stroke', (base) => base.map((value, i) => i % 4 === 3 ? value / 2 : value));
    const layer = createPathLayer({
      getNodes: () => [{ id: 'tri' }],
      getPath: () => triangle,
      getStroke: () => ({ paint: { color: '#fff' }, width: 2, vertexColors: baseFillColors }),
      colorOverrides: registry,
    });
    expect(layer.draw(undefined, view, size)[0]).toMatchObject({
      stroke: { vertexColors: baseFillColors.map((value, i) => i % 4 === 3 ? value / 2 : value) },
    });
  });

  it('keeps both base palettes when fixed overrides have stale lengths', () => {
    const registry = createColorOverrideRegistry();
    registry.set('tri', 'fill', [1, 1, 1, 1]);
    registry.set('tri', 'stroke', [1, 1, 1, 1]);
    const layer = createPathLayer({
      getNodes: () => [{ id: 'tri' }],
      getPath: () => triangle,
      getVertexColors: () => baseFillColors,
      getStrokeVertexColors: () => baseFillColors,
      colorOverrides: registry,
    });
    expect(layer.draw(undefined, view, size)[0]).toMatchObject({
      vertexColors: baseFillColors,
      stroke: { vertexColors: baseFillColors },
    });
  });

  it('falls back to the consumer accessor when no override is registered', () => {
    const layer = createPathLayer({
      getNodes: () => [{ id: 'tri' }],
      getPath: () => triangle,
      getVertexColors: () => baseFillColors,
    });
    const out = layer.draw(undefined, view, size);
    const cmd = out[0] as any;
    expect(cmd.vertexColors).toEqual(baseFillColors);
  });

  it('uses an array override when registered for fill', () => {
    const overrideColors = [128, 128, 128, 255, 128, 128, 128, 255, 128, 128, 128, 255];
    const registry = createColorOverrideRegistry();
    registry.set('tri', 'fill', overrideColors);
    const layer = createPathLayer({
      getNodes: () => [{ id: 'tri' }],
      getPath: () => triangle,
      getVertexColors: () => baseFillColors,
      colorOverrides: registry,
    });
    const out = layer.draw(undefined, view, size);
    const cmd = out[0] as any;
    expect(cmd.vertexColors).toEqual(overrideColors);
  });

  it('calls a function override with base colors and tMs', () => {
    const registry = createColorOverrideRegistry();
    let received: { base?: readonly number[]; tMs?: number } = {};
    registry.set('tri', 'fill', (base, tMs) => {
      received = { base, tMs };
      return base.map((v) => 255 - v);
    });
    const layer = createPathLayer({
      getNodes: () => [{ id: 'tri' }],
      getPath: () => triangle,
      getVertexColors: () => baseFillColors,
      colorOverrides: registry,
      now: () => 1234,
    });
    const out = layer.draw(undefined, view, size);
    const cmd = out[0] as any;
    expect(received.base).toEqual(baseFillColors);
    expect(received.tMs).toBe(1234);
    expect(cmd.vertexColors[0]).toBe(0);
  });

  it('falls back to base colors if function override returns wrong length (dev guard)', () => {
    const registry = createColorOverrideRegistry();
    registry.set('tri', 'fill', () => [1, 2, 3, 4]);
    const layer = createPathLayer({
      getNodes: () => [{ id: 'tri' }],
      getPath: () => triangle,
      getVertexColors: () => baseFillColors,
      colorOverrides: registry,
    });
    const out = layer.draw(undefined, view, size);
    const cmd = out[0] as any;
    expect(cmd.vertexColors).toEqual(baseFillColors);
  });
});

describe('createPathLayer override repaints', () => {
  it('repaints for a bare set or clear on either registry it holds', () => {
    const colorOverrides = createColorOverrideRegistry();
    const trimOverrides = createTrimOverrideRegistry();
    const layer = createPathLayer({
      getNodes: () => [{ id: 'a' }],
      getPath: () => rectPath(0, 0, 10, 10),
      colorOverrides,
      trimOverrides,
    });
    let repaints = 0;
    const off = layer.subscribe!(() => { repaints += 1; });
    trimOverrides.set('a', { end: 0.5 });
    colorOverrides.set('a', 'stroke', [1, 0, 0, 1]);
    trimOverrides.clear('a');
    expect(repaints).toBe(3);
    off();
    trimOverrides.set('a', { end: 0.5 });
    expect(repaints).toBe(3);
  });

  it('declares nothing to subscribe to with no registries', () => {
    const layer = createPathLayer({ getNodes: () => [], getPath: () => rectPath(0, 0, 10, 10) });
    expect(layer.subscribe).toBeUndefined();
  });
});
