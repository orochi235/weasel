import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import { SceneCanvas, createScene } from '@weasel-js/core';
import { outlinesPreset } from '../pathsPreset';
import { useCreateOutlinesAdapter } from './useCreateOutlinesAdapter';
import type { CreateOutlinesAdapter } from './createOutlines';

const adapter = { getOutline: () => undefined } as unknown as CreateOutlinesAdapter;

let registry: DepRegistry | null = null;

function Host() {
  useCreateOutlinesAdapter(adapter);
  return null;
}

function Reader() {
  registry = useDepRegistry();
  return null;
}

describe('useCreateOutlinesAdapter', () => {
  it('does nothing outside a DepRegistryProvider', () => {
    expect(() => render(<Host />)).not.toThrow();
  });

  it('publishes the adapter inside one', () => {
    render(<DepRegistryProvider><Reader /><Host /></DepRegistryProvider>);
    expect(registry?.get('createOutlinesAdapter')).toBe(adapter);
  });
});

it('reads the new outline source as soon as a canvas changes documents', () => {
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  try {
    const make = (x: number) => {
      const scene = createScene({ systemLayers: [{ id: 'main' }] });
      const id = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x, y: 0, width: 10, height: 10 } });
      return { scene, id };
    };
    const old = make(0);
    const next = make(100);
    const canvas = (scene: typeof old.scene) => (
      <SceneCanvas scene={scene} width={200} height={100} features={[outlinesPreset]}><Reader /></SceneCanvas>
    );
    const { rerender } = render(canvas(old.scene));
    rerender(canvas(next.scene));
    expect(registry?.get('createOutlinesAdapter')?.getNode(next.id)).toBe(next.scene.get(next.id));
  } finally {
    context.mockRestore();
  }
});
