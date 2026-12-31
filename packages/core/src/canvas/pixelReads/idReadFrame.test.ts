import { describe, it, expect, vi } from 'vitest';
import type { RenderLayer } from 'core/layers/render';
import { createDebugSink } from '../../debug/createDebugSink';
import { createDebugOverlayLayer, DEBUG_OVERLAY_ID } from '../../debug/createDebugOverlayLayer';
import { idReadHelpers, idReadLayers, lazyIdCommands } from './idReadFrame';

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
  it('retries a failed layer before freezing replay commands', () => {
    const draw = vi.fn<RenderLayer<unknown>['draw']>().mockImplementationOnce(() => { throw new Error('unavailable'); });
    draw.mockReturnValue([]);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const replay = lazyIdCommands(
        [{ id: 'scene', label: 'scene', draw }], null, {}, undefined, undefined, { width: 1, height: 1, dpr: 1 }, undefined,
      );
      replay.commands();
      expect(replay.built()).toBe(false);
      expect(error).toHaveBeenCalledTimes(1);
      const commands = replay.commands();
      expect(replay.built()).toBe(true);
      expect(replay.commands()).toBe(commands);
      expect(draw).toHaveBeenCalledTimes(2);
    } finally {
      error.mockRestore();
    }
  });

});
