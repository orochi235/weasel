import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { SelectionApi } from '@weasel-js/routing';
import { useViewNesting, type ViewNestingInputs } from './useViewNesting';
import type { ViewRegistration, ViewRegistry } from './viewRegistry';

const VIEW: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const layer = (id: string) => ({ id }) as unknown as RenderLayer<unknown>;
const SURFACE = [layer('scene:a'), layer('scene:b')];

function harness() {
  const regs = new Map<string, ViewRegistration>();
  const registry = {
    get: (id: string) => regs.get(id),
    surface: () => ({ layers: () => SURFACE }),
  } as unknown as ViewRegistry;
  const mount = (id: string, inputs: Partial<ViewNestingInputs>) => {
    const live = { current: { shared: {} as SelectionApi, bounds: { x: 0, y: 0, width: 10, height: 10 }, ...inputs } };
    const { result } = renderHook(() => useViewNesting(registry, live));
    regs.set(id, {
      id,
      layer: { resolvable: (outer: View, dims: { width: number; height: number }) => ({
        id, view: VIEW, rect: result.current.rectAt(outer, dims), clip: result.current.frameIn(outer, dims)?.clip,
      }) },
      drawnLayers: () => result.current.drawnLayers(),
      layerIsPainted: (l: string) => result.current.layerIsPainted(l),
    } as unknown as ViewRegistration);
    return result;
  };
  return { mount };
}

describe('useViewNesting', () => {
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

  it('derives a camera against the same empty frame its rect collapses to while its parent is missing', () => {
    const { mount } = harness();
    const v = mount('v', { parent: 'ghost' });
    expect(v.current.rectAt(VIEW, { width: 100, height: 80 })).toMatchObject({ width: 0, height: 0 });
    const seen = v.current.derivedAt((_o, dims) => dims, VIEW, { width: 100, height: 80 });
    expect(seen).toMatchObject({ width: 0, height: 0 });
  });
});
