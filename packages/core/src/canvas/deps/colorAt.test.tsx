import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, renderHook } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import type { RenderLayer } from 'core/layers/render';
import type { LayerSampleArgs } from '../pixelReads/layerSample';
import { useColorAt, useColorAtDepSource, type ColorAtSource } from './colorAt';

const sampled = vi.hoisted(() => ({ calls: [] as unknown[], disposed: 0, lastOptions: undefined as unknown, opened: [] as unknown[] }));
vi.mock('../pixelReads/layerSample', () => ({
  createLayerSampler: (options: unknown) => (sampled.opened.push(options), {
    sample: (args: LayerSampleArgs) => {
      sampled.calls.push(args);
      sampled.lastOptions = options;
      return '#336699';
    },
    dispose: () => { sampled.disposed++; },
  }),
}));

beforeEach(() => {
  sampled.calls = [];
  sampled.disposed = 0;
  sampled.opened = [];
});

function Capture({ onR }: { onR: (r: DepRegistry) => void }) {
  onR(useDepRegistry());
  return null;
}

function mount(source: ColorAtSource) {
  let reg!: DepRegistry;
  function Wire() {
    useColorAtDepSource(source);
    return null;
  }
  const view = render(
    <DepRegistryProvider>
      <Wire />
      <Capture onR={(r) => { reg = r; }} />
    </DepRegistryProvider>,
  );
  return { reg: () => reg, unmount: view.unmount };
}

const layer: RenderLayer<unknown> = { id: 'doc', label: 'Doc', draw: () => [] };
const view = { x: 1, y: 2, scale: { x: 3, y: 3 } };

describe('useColorAtDepSource', () => {
  it('samples the layers it is given at the point, at the current view and pixel ratio', () => {
    const { reg } = mount({
      layers: () => [layer],
      view: () => view,
      dims: () => ({ width: 100, height: 50, dpr: 2 }),
    });
    expect(reg().get('colorAt')?.({ x: 4, y: 5 })).toBe('#336699');
    expect(sampled.calls).toEqual([
      { layers: [layer], data: undefined, view, dims: { width: 100, height: 50, dpr: 2 }, point: { x: 4, y: 5 } },
    ]);
  });

  it("opens its sampler with the canvas renderer's filtering and flatness, its defaults spelled out", () => {
    const base = { layers: () => [layer], view: () => view, dims: () => ({ width: 100, height: 50, dpr: 2 }) };
    mount(base).unmount();
    mount({ ...base, imageMinification: 'linear', flattenTolerance: { px: 1 } }).unmount();
    mount({ ...base, flattenTolerance: 0.1 }).unmount();
    expect(sampled.opened).toEqual([
      { imageMinification: 'auto', flattenTolerance: { px: 0.5 } },
      { imageMinification: 'linear', flattenTolerance: { px: 1 } },
      { imageMinification: 'auto', flattenTolerance: 0.1 },
    ]);
  });

  it('asks whoever paints the layers in its place, and samples nothing itself', async () => {
    const colorAt = vi.fn(() => Promise.resolve('#abcdef'));
    const { reg } = mount({ layers: () => [layer], view: () => view, dims: () => null, painter: () => ({ colorAt }) });
    expect(await reg().get('colorAt')?.({ x: 4, y: 5 })).toBe('#abcdef');
    expect(colorAt).toHaveBeenCalledExactlyOnceWith({ x: 4, y: 5 });
    expect(sampled.calls).toHaveLength(0);
  });

  it('answers null before the canvas has a size, without sampling', () => {
    const { reg } = mount({ layers: () => [layer], view: () => view, dims: () => null });
    expect(reg().get('colorAt')?.({ x: 4, y: 5 })).toBeNull();
    expect(sampled.calls).toHaveLength(0);
  });

  it('uses the current sampler for a reader retained across a settings change', () => {
    const source: ColorAtSource = { layers: () => [layer], view: () => view, dims: () => ({ width: 100, height: 50, dpr: 2 }) };
    const { result, rerender, unmount } = renderHook(useColorAt, { initialProps: source });
    const read = result.current;
    rerender({ ...source, imageMinification: 'linear' });
    expect(read({ x: 4, y: 5 })).toBe('#336699');
    expect(sampled.lastOptions).toMatchObject({ imageMinification: 'linear' });
    unmount();
    expect(read({ x: 4, y: 5 })).toBeNull();
  });

  it('frees its renderer on unmount', () => {
    const { unmount } = mount({ layers: () => [], view: () => view, dims: () => null });
    unmount();
    expect(sampled.disposed).toBeGreaterThan(0);
  });
});
