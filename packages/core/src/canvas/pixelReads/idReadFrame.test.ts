import { describe, it, expect, vi } from 'vitest';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RenderLayer } from 'core/layers/render';
import { createDebugSink } from '../../debug/createDebugSink';
import { createDebugOverlayLayer, DEBUG_OVERLAY_ID } from '../../debug/createDebugOverlayLayer';
import { idReadHelpers, isIdReadReplay, lazyIdCommands } from './idReadFrame';

import { slotViewFacts } from '../nodeDraw/drawEnvelope';
import { createLodState } from '../lod/lodState';

describe('an id read replay', () => {
  it('replays a caller layer named debug-overlay and skips the debug overlay factory draw', () => {
    const dims = { width: 20, height: 20, dpr: 1 };
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const sink = createDebugSink({ hitboxes: true });
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 10, height: 10 });
    const overlay = createDebugOverlayLayer({ sink, config: { hitboxes: true } });
    expect(overlay.draw(null, view, dims)).toHaveLength(1);
    expect(overlay.draw(idReadHelpers(null), view, dims)).toEqual([]);
    const command: DrawCommand = {
      kind: 'group', pickId: 12, children: [{
        kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { color: '#000' } },
      }],
    };
    const draw = vi.fn<RenderLayer<unknown>['draw']>().mockReturnValue([command]);
    const layer = { id: DEBUG_OVERLAY_ID, label: 'Caller layer', space: 'screen' as const, draw };
    const commands = lazyIdCommands([layer], null, {}, undefined, view, dims, undefined).commands();
    expect(JSON.stringify(commands)).toContain('"pickId":12');
    expect(draw).toHaveBeenCalledOnce();
  });

  it('hands layers helpers whose getDebug answers null, so nothing records into the held set', () => {
    const sink = createDebugSink({ bounds: true });
    const helpers = { getDebug: () => sink, canvasKey: 'k' };
    const quiet = idReadHelpers(helpers) as typeof helpers;
    expect(quiet.getDebug()).toBeNull();
    expect(quiet.canvasKey).toBe('k');
    expect(helpers.getDebug()).toBe(sink);
  });

  it('reads the previous rung and fade without changing the record', () => {
    const state = createLodState();
    const last = state.begin('scene');
    const from = { rung: 'full', skip: false } as const;
    last.record('group', { rung: 'coarse', skip: true });
    const fade = { from, since: 0, t: 0.25 };
    last.recordFade?.('group', fade);
    last.end();
    const generation = state.generation?.();
    const helpers = idReadHelpers({});
    expect(isIdReadReplay(helpers)).toBe(true);
    const replay = slotViewFacts(state, helpers).lodState!.begin('scene');
    expect(replay.replay).toBe(true);
    expect(replay.prev('group')?.rung).toBe('coarse');
    expect(replay.fadeOf?.('group')).toEqual(fade);
    replay.record('group', from);
    replay.end();
    expect(state.generation?.()).toBe(generation);
    expect(state.rungOf('group')).toBe('coarse');
    expect(state.begin('scene').fadeOf?.('group')).toEqual(fade);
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
