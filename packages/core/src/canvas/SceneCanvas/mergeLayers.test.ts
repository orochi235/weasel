import { describe, it, expect } from 'vitest';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { layersOverPresets, mergeLayersWithDefaults } from './mergeLayers';

describe('mergeLayersWithDefaults', () => {
  it('keeps the default painter and culling under a scene field given as undefined', () => {
    const merged = mergeLayersWithDefaults({ scene: { drawOne: undefined, paintBounds: undefined } });
    const scene = merged.scene as { drawOne?: unknown; paintBounds?: unknown };
    expect(scene.drawOne).toBe(defaultDrawOne);
    expect(scene.paintBounds).toBeTypeOf('function');
  });

  it('keeps the default handle size under a selection-overlay field given as undefined', () => {
    const merged = mergeLayersWithDefaults({ selectionOverlay: { handles: undefined } });
    const overlay = merged.selectionOverlay as { handles?: { size: number } };
    expect(overlay.handles?.size).toBeGreaterThan(0);
  });

  it('keeps the device-scaled handle size under a handles override that leaves it out', () => {
    const merged = mergeLayersWithDefaults({ selectionOverlay: { handles: { fill: undefined } } }, 2);
    const overlay = merged.selectionOverlay as { handles?: { size: number } };
    expect(overlay.handles?.size).toBe((mergeLayersWithDefaults(undefined, 2).selectionOverlay as { handles: { size: number } }).handles.size);
  });

  it('keeps handles turned off', () => {
    const merged = mergeLayersWithDefaults({ selectionOverlay: { handles: false } });
    expect((merged.selectionOverlay as { handles?: unknown }).handles).toBe(false);
  });
});

describe('layersOverPresets', () => {
  const grid = { layer: {} };

  it("keeps a preset's layer under a slot given as undefined", () => {
    expect(layersOverPresets({ grid } as never, { grid: undefined }))
      .toEqual({ grid });
  });

  it("drops a preset's layer under a slot given as null", () => {
    expect(layersOverPresets({ grid } as never, { grid: null })).toEqual({ grid: null });
  });
});
