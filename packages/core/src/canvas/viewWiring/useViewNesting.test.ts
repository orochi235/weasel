import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { SelectionApi } from '@weasel-js/routing';
import { useViewNesting, type ViewNestingInputs } from './useViewNesting';
import type { ViewRegistration, ViewRegistry } from '../subviews/viewRegistry';
import type { ViewShape } from '../subviews/canvasViewProps';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const layer = (id: string) => ({ id }) as unknown as RenderLayer<unknown>;
const SURFACE = [layer('scene:a'), layer('scene:b')];

function harness(surface: readonly RenderLayer<unknown>[] = SURFACE, markers: readonly RenderLayer<unknown>[] = []) {
  const regs = new Map<string, ViewRegistration>();
  const registry = {
    get: (id: string) => regs.get(id),
    markerLayers: () => markers,
    surface: () => ({ layers: () => surface }),
  } as unknown as ViewRegistry;
  const mount = (id: string, inputs: Partial<ViewNestingInputs>, shape?: ViewShape) => {
    const live = { current: { shared: {} as SelectionApi, bounds: { x: 0, y: 0, width: 10, height: 10 }, ...inputs } };
    const { result } = renderHook(() => useViewNesting(registry, live));
    regs.set(id, {
      id,
      layer: { resolvable: (outer: View, dims: { width: number; height: number }) => ({
        id, view: VIEW, rect: result.current.rectAt(outer, dims), clip: result.current.frameIn(outer, dims)?.clip,
        within: result.current.frameIn(outer, dims)?.within, shape,
      }) },
      drawnLayers: () => result.current.drawnLayers(),
      layerIsPainted: (l: string) => result.current.layerIsPainted(l),
    } as unknown as ViewRegistration);
    return result;
  };
  return { mount };
}

describe('useViewNesting', () => {
  it('keeps an explicitly shown layer inherited through both a parent and a followed view', () => {
    const hidden = { ...layer('scene:a'), defaultVisible: false };
    const { mount } = harness([hidden]);
    mount('parent', { layerVisibility: { 'scene:a': true } });
    mount('leader', { layerVisibility: { 'scene:a': true } });
    const child = mount('child', { parent: 'parent', follows: () => 'leader' });
    expect(child.current.drawnLayers()).toEqual([hidden]);
  });

  it('places markers in the explicit order and leaves them out of inherited layers', () => {
    const marker = layer('view-marker:marker');
    const { mount } = harness(SURFACE, [marker]);
    const omitted = mount('omitted', { layerOrder: ['scene:a'] });
    expect(omitted.current.paintedStack('omitted')).toEqual([SURFACE[0]]);
    const included = mount('included', { layerOrder: [marker.id, 'scene:a'] });
    expect(included.current.paintedStack('included')).toEqual([marker, SURFACE[0]]);
    expect(included.current.drawnLayers()).toEqual([SURFACE[0]]);
  });

  it('finds nothing painted in views whose parents loop, rather than overflowing the stack', () => {
    const { mount } = harness();
    const a = mount('a', { parent: 'b' });
    mount('b', { parent: 'a' });
    expect(a.current.drawnLayers()).toEqual([]);
    expect(a.current.layerIsPainted('a')).toBe(false);
  });

  it('keeps the parent gate on a nested view that follows another', () => {
    const { mount } = harness();
    mount('parent', { layers: (s) => s.filter((l) => l.id === 'scene:a') });
    mount('leader', {});
    const v = mount('v', { parent: 'parent', follows: () => 'leader' });
    expect(v.current.drawnLayers().map((l) => l.id)).toEqual(['scene:a']);
    expect(v.current.layerIsPainted('a')).toBe(true);
    expect(v.current.layerIsPainted('b')).toBe(false);
  });

  it('cuts a view to every view around it, not to the outermost alone', () => {
    const { mount } = harness();
    mount('outer', { bounds: { x: 0, y: 0, width: 100, height: 100 } });
    mount('middle', { parent: 'outer', bounds: { x: 10, y: 10, width: 30, height: 200 } });
    const v = mount('v', { parent: 'middle', bounds: { x: 0, y: 0, width: 90, height: 90 } });
    expect(v.current.frameIn(VIEW, { width: 400, height: 400 })?.clip).toEqual({ x: 10, y: 10, width: 30, height: 90 });
  });

  it('cuts a view to the outline of every round view around it', () => {
    const { mount } = harness();
    mount('outer', { bounds: { x: 0, y: 0, width: 100, height: 100 } }, 'round');
    mount('middle', { parent: 'outer', bounds: { x: 10, y: 10, width: 30, height: 40 } });
    mount('inner', { parent: 'middle', bounds: { x: 5, y: 5, width: 20, height: 20 } }, 'round');
    const v = mount('v', { parent: 'inner' });
    expect(v.current.frameIn(VIEW, { width: 400, height: 400 })?.within)
      .toEqual([{ x: 0, y: 0, width: 100, height: 100 }, { x: 15, y: 15, width: 20, height: 20 }]);
  });

  it('derives a camera against the same empty frame its rect collapses to while its parent is missing', () => {
    const { mount } = harness();
    const v = mount('v', { parent: 'ghost' });
    expect(v.current.rectAt(VIEW, { width: 100, height: 80 })).toMatchObject({ width: 0, height: 0 });
    const seen = v.current.derivedAt((_o, dims) => dims, VIEW, { width: 100, height: 80 });
    expect(seen).toMatchObject({ width: 0, height: 0 });
  });

  it("gates a nested view's picks on what it draws of its parent's layers, not of the surface's", () => {
    const { mount } = harness([layer('bg'), layer('scene:a'), layer('scene:b')]);
    mount('parent', { layers: (s) => s.filter((l) => l.id.startsWith('scene:')) });
    const child = mount('child', { parent: 'parent', layers: (s) => s.slice(1) });
    expect(child.current.drawnLayers().map((l) => l.id)).toEqual(['scene:b']);
    expect(child.current.layerIsPainted('a')).toBe(false);
    expect(child.current.layerIsPainted('b')).toBe(true);
  });

  it('reads a stable layers selector afresh at each ask, so a flag it reads takes effect', () => {
    const { mount } = harness();
    let pick = 'scene:a';
    const v = mount('v', { layers: (s) => s.filter((l) => l.id === pick) });
    expect(v.current.layerIsPainted('a')).toBe(true);
    pick = 'scene:b';
    expect(v.current.layerIsPainted('a')).toBe(false);
    expect(v.current.layerIsPainted('b')).toBe(true);
  });

  it('answers the pick gate as membership in drawnLayers over random nestings, follows, selectors, visibility and order', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const surface = [layer('bg'), ...ids.map((id) => layer(`scene:${id}`)), layer('scene:a')];
    let seed = 0x5eed1764;
    const rand = (): number => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pickOf = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
    for (let round = 0; round < 60; round++) {
      const { mount } = harness(surface);
      const flag = { on: rand() < 0.5 };
      const selectors: (ViewNestingInputs['layers'] | undefined)[] = [
        undefined,
        (s) => s.slice(1),
        (s) => [...s].reverse(),
        (s) => s.filter((l) => (flag.on ? l.id !== 'scene:a' : l.id !== 'scene:b')),
      ];
      const names = ['v0', 'v1', 'v2', 'v3', 'v4'];
      const views = names.map((id, i) => {
        const others = names.filter((n) => n !== id);
        const parent = rand() < 0.5 ? undefined : pickOf([...others.slice(0, i), 'ghost']);
        const followed = rand() < 0.3 ? pickOf(others) : null;
        const hidden = Object.fromEntries(ids.filter(() => rand() < 0.25).map((l) => [`scene:${l}`, false]));
        const layerOrder = rand() < 0.4 ? surface.map((l) => l.id).filter(() => rand() < 0.8).sort(() => rand() - 0.5) : undefined;
        return mount(id, {
          ...(parent !== undefined ? { parent } : {}),
          ...(followed !== null ? { follows: () => followed } : {}),
          layers: pickOf(selectors),
          layerVisibility: hidden,
          ...(layerOrder ? { layerOrder } : {}),
        });
      });
      const check = () => {
        for (const v of views) {
          const drawn = new Set(v.current.drawnLayers().map((l) => l.id));
          for (const id of ids) expect(v.current.layerIsPainted(id)).toBe(drawn.has(`scene:${id}`));
        }
      };
      check();
      flag.on = !flag.on;
      check();
    }
  });
});
