import { describe, it, expect, vi } from 'vitest';
import { gateLayer } from './gateLayer';
import { drawLayers, drawOneLayer, isLayerPainted, type RenderLayer } from './render';
import { createTileHost } from './tileHost';
import type { DrawCommand } from '@weasel-js/renderer';

const stubView = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const stubDims = { width: 100, height: 100, dpr: 1 };

function makeLayer(): RenderLayer<undefined> {
  const drawFn = vi.fn((): DrawCommand[] => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 } }]);
  return {
    id: 'inner',
    label: 'Inner',
    draw: drawFn,
  };
}

describe('gateLayer', () => {
  it('emits the wrapped layer\'s commands when `visible()` returns true', () => {
    const inner = makeLayer();
    const visible = true;
    const gated = gateLayer({ layer: inner, visible: () => visible });
    const out = drawOneLayer(gated, undefined, stubView, stubDims);
    expect(out.length).toBe(1);
    expect(inner.draw).toHaveBeenCalledTimes(1);
    void visible;
  });

  it('emits an empty array (and does not call inner draw) when `visible()` returns false', () => {
    const inner = makeLayer();
    const gated = gateLayer({ layer: inner, visible: () => false });
    const out = drawOneLayer(gated, undefined, stubView, stubDims);
    expect(out).toEqual([]);
    expect(inner.draw).not.toHaveBeenCalled();
  });

  it('reads the predicate live each call (does not capture at construction time)', () => {
    const inner = makeLayer();
    let visible = false;
    const gated = gateLayer({ layer: inner, visible: () => visible });
    expect(drawOneLayer(gated, undefined, stubView, stubDims)).toEqual([]);
    visible = true;
    expect(drawOneLayer(gated, undefined, stubView, stubDims).length).toBe(1);
    visible = false;
    expect(drawOneLayer(gated, undefined, stubView, stubDims)).toEqual([]);
  });

  it('preserves id, label, defaultVisible, alwaysOn, space from the wrapped layer', () => {
    const inner: RenderLayer<undefined> = {
      id: 'x',
      label: 'X',
      draw: () => [],
      defaultVisible: false,
      alwaysOn: true,
      space: 'screen',
    };
    const gated = gateLayer({ layer: inner, visible: () => true });
    expect(gated.id).toBe('x');
    expect(gated.label).toBe('X');
    expect(gated.defaultVisible).toBe(false);
    expect(gated.alwaysOn).toBe(true);
    expect(gated.space).toBe('screen');
  });

  it('omits optional fields not present on the inner layer', () => {
    const inner = makeLayer(); // no defaultVisible, alwaysOn, or space
    const gated = gateLayer({ layer: inner, visible: () => true });
    expect(gated.defaultVisible).toBeUndefined();
    expect(gated.alwaysOn).toBeUndefined();
    expect(gated.space).toBeUndefined();
  });

  it('carries the wrapped layer\'s effects through', () => {
    const effects = [{ kind: 'blur', radius: 4 }] as unknown as NonNullable<RenderLayer<undefined>['effects']>;
    const gated = gateLayer({ layer: { ...makeLayer(), effects }, visible: () => true });
    expect(gated.effects).toBe(effects);
  });

  it('hit-tests the wrapped layer only while it is visible', () => {
    let visible = true;
    const hit = { kind: 'handle', owner: 'inner' } as unknown as ReturnType<NonNullable<RenderLayer<undefined>['hitTest']>>;
    const gated = gateLayer({ layer: { ...makeLayer(), hitTest: () => hit }, visible: () => visible });
    expect(gated.hitTest!(0, 0, undefined, stubView, stubDims)).toBe(hit);
    visible = false;
    expect(isLayerPainted(gated, {}, undefined)).toBe(false);
    expect(gated.hitTest!(0, 0, undefined, stubView, stubDims)).toBeNull();
  });

  it('skips a nested closed mask gate before evaluating dependencies', () => {
    const deps = vi.fn(() => ['a']);
    const mask = gateLayer({ layer: { ...makeLayer(), alwaysOn: true, deps }, visible: () => false });
    const outer = gateLayer({ layer: mask, visible: () => true });
    expect(drawLayers([outer], undefined, {}, undefined, stubView, stubDims, new Map(), undefined, [
      { id: 'mask', layers: [mask.id], composite: 'destination-in' },
    ])).toEqual([]);
    expect(deps).not.toHaveBeenCalled();
  });

  it('forwards optional methods as they are added and removed', () => {
    const layer = makeLayer();
    const gated = gateLayer({ layer, visible: () => true });
    expect(gated.deps).toBeUndefined();
    expect(gated.hitTest).toBeUndefined();
    layer.deps = function () { return [this.id]; };
    layer.hitTest = function () { expect(this).toBe(layer); return null; };
    expect(gated.deps?.(undefined, stubView, stubDims)).toEqual([layer.id]);
    gated.hitTest?.(0, 0, undefined, stubView, stubDims);
    delete layer.deps;
    delete layer.hitTest;
    expect(gated.deps).toBeUndefined();
    expect(gated.hitTest).toBeUndefined();
  });

  it('calls a class layer\'s methods on the layer itself', () => {
    const hit = { kind: 'handle', owner: 'inner' } as unknown as ReturnType<NonNullable<RenderLayer<undefined>['hitTest']>>;
    class Inner {
      id = 'inner'; label = 'Inner'; dep = 'd'; moved = 0;
      draw() { return []; }
      deps() { return [this.dep]; }
      hitTest() { return this.dep === 'd' ? hit : null; }
      onUncapturedMove() { this.moved++; }
    }
    const inner = new Inner();
    const gated = gateLayer<undefined>({ layer: inner, visible: () => true });
    expect(gated.deps!(undefined, stubView, stubDims)).toEqual(['d']);
    expect(gated.hitTest!(0, 0, undefined, stubView, stubDims)).toBe(hit);
    gated.onUncapturedMove!(0, 0, {} as PointerEvent, stubView, stubDims);
    expect(inner.moved).toBe(1);
  });

  it('paints none of a tiled layer\'s held tiles while hidden', () => {
    let visible = true;
    const rect: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 50 } };
    const inner: RenderLayer<undefined> = { id: 'tiled', label: 'Tiled', tiles: { tilePx: 64, fadeMs: 0, bounds: () => [0, 0, 100, 100] }, draw: () => [rect] };
    const gated = gateLayer({ layer: inner, visible: () => visible });
    const texture = (size: number) => ({ kind: 'tile-texture' as const, size });
    const baker = {
      generation: 0, bytes: 0, idle: () => {}, release: () => {},
      bake: (_c: readonly DrawCommand[], size: number) => texture(size),
      begin: (size: number) => ({ size, draw: () => true, finish: () => texture(size), cancel: () => {} }),
    };
    const host = createTileHost(baker, { ms: Infinity, tiles: 100 }, () => 0);
    const paint = () => JSON.stringify(drawLayers([gated], undefined, {}, undefined, stubView, stubDims, undefined, undefined, undefined, undefined, false, host));
    paint();
    expect(paint()).toContain('"kind":"tile"');
    visible = false;
    expect(paint()).not.toContain('"kind":"tile"');
    visible = true;
    paint();
    expect(paint()).toContain('"kind":"tile"');
  });
});

it('forwards live accessors and methods on a class layer', () => {
  class Source implements RenderLayer<undefined> {
    id = 'class-effects';
    label = 'Class effects';
    nested = false;
    get tilesWithin() { return this.nested; }
    draw() { return []; }
    effects() { return [{ program: { id: this.id, effect: true as const } }]; }
  }
  const layer = new Source();
  const gated = gateLayer({ layer, visible: () => true });
  layer.nested = true;
  expect(gated.tilesWithin).toBe(true);
  expect(typeof gated.effects === 'function' && gated.effects(stubView, stubDims)).toEqual(layer.effects());
});

it('reports a throwing tile gate as a layer draw failure', () => {
  const error = new Error('visibility unavailable');
  const layer = gateLayer({ layer: { ...makeLayer(), tiles: {} }, visible: () => { throw error; } });
  const report = vi.fn();
  expect(drawLayers([layer], undefined, {}, undefined, stubView, stubDims, undefined, report)).toEqual([]);
  expect(report).toHaveBeenCalledExactlyOnceWith({ layerId: layer.id, error, stage: 'draw', owner: 'layer' });
});
