import { describe, it, expect } from 'vitest';
import type { RenderLayer } from 'core/layers/render';
import { createDebugSink } from '../debug/createDebugSink';
import { createDebugOverlayLayer, DEBUG_OVERLAY_ID } from '../debug/createDebugOverlayLayer';
import { idReadHelpers, idReadLayers } from './idReadFrame';

describe('an id read replay', () => {
  it('leaves the debug overlay out of the layers it replays', () => {
    const overlay = createDebugOverlayLayer({ sink: createDebugSink({ fps: true }), config: { fps: true } });
    const scene: RenderLayer<unknown> = { id: 'scene', label: 'scene', draw: () => [] };
    expect(idReadLayers([scene, overlay]).map((l) => l.id)).toEqual(['scene']);
    expect(idReadLayers([scene, overlay])).not.toContainEqual(expect.objectContaining({ id: DEBUG_OVERLAY_ID }));
  });

  it('hands layers helpers whose getDebug answers null, so nothing records into the held set', () => {
    const sink = createDebugSink({ bounds: true });
    const helpers = { getDebug: () => sink, canvasKey: 'k' };
    const quiet = idReadHelpers(helpers);
    expect(quiet.getDebug()).toBeNull();
    expect(quiet.canvasKey).toBe('k');
    expect(helpers.getDebug()).toBe(sink);
  });

  it('passes helpers with no getDebug through untouched', () => {
    const helpers = { canvasKey: 'k' };
    expect(idReadHelpers(helpers)).toBe(helpers);
    expect(idReadHelpers(null)).toBeNull();
  });
});
