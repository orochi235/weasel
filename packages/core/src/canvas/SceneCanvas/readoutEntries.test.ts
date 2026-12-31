import { describe, expect, it } from 'vitest';
import type { RenderLayer } from 'core/layers/render';
import { composeOrderedLayers } from '../layers/layerOrder';
import { readoutEntries } from './useSceneCanvasLayers';

const layer = (id: string): RenderLayer<unknown> => ({ id, label: id, space: 'screen', draw: () => [] });

function order(pathEditing: boolean, gesture: boolean): string[] {
  const map: Record<string, unknown> = {
    effectSources: { layer: layer('effectSources'), after: 'scene' },
    ...(gesture ? { dispatcherOverlay: { layer: layer('dispatcherOverlay'), after: 'effectSources' } } : {}),
    ...(pathEditing ? { pathEditingOverlay: { layer: layer('pathEditingOverlay'), after: 'selectionOverlay' } } : {}),
    ...readoutEntries({ pathEditing, snapReadout: layer('snapReadout'), slops: layer('slopsDebug') }),
  };
  return composeOrderedLayers(map, { scene: layer('scene'), selectionOverlay: layer('selectionOverlay') }).map((l) => l.id);
}

describe('readoutEntries', () => {
  it('paints the snap readout and the slops halos above the selection chrome whichever overlay slots are off', () => {
    for (const [pathEditing, gesture] of [[true, true], [false, true], [false, false]] as const) {
      const ids = order(pathEditing, gesture);
      expect(ids.indexOf('snapReadout')).toBeGreaterThan(ids.indexOf('selectionOverlay'));
      expect(ids.indexOf('slopsDebug')).toBeGreaterThan(ids.indexOf('snapReadout'));
    }
  });
});
