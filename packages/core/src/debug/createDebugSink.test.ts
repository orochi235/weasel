import { describe, it, expect } from 'vitest';
import { createDebugSink } from './createDebugSink';

describe('createDebugSink', () => {
  it('records when feature flag is on', () => {
    const sink = createDebugSink({ bounds: true, origins: true });
    sink.recordBounds('a', { x: 0, y: 0, width: 10, height: 10 });
    sink.recordOrigin('a', { x: 5, y: 5 });
    const s = sink.snapshot();
    expect(s.bounds).toHaveLength(1);
    expect(s.origins).toHaveLength(1);
  });

  it('records bounds for the id labels with only ids on', () => {
    const sink = createDebugSink({ ids: true });
    sink.recordBounds('a', { x: 0, y: 0, width: 10, height: 10 });
    expect(sink.snapshot().bounds.map((b) => b.id)).toEqual(['a']);
  });

  it('reads a highlight list whose entries change in place', () => {
    const highlight = ['a'];
    const sink = createDebugSink({ highlight });
    sink.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    highlight[0] = 'b';
    sink.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    sink.recordBounds('b', { x: 0, y: 0, width: 1, height: 1 });
    expect(sink.snapshot().bounds.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('no-ops when feature flag is off', () => {
    const sink = createDebugSink({ bounds: true });
    sink.recordOrigin('a', { x: 5, y: 5 });
    sink.recordHandle('a', { x: 0, y: 0 }, 'corner');
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 1, height: 1 });
    sink.snapWriter().write([{ point: { x: 0, y: 0 }, accepted: true }]);
    sink.recordLayer('scene', 'Scene', 'world', 0);
    const s = sink.snapshot();
    expect(s.origins).toHaveLength(0);
    expect(s.handles).toHaveLength(0);
    expect(s.hitboxes).toHaveLength(0);
    expect(s.snap).toHaveLength(0);
    expect(s.layers).toHaveLength(0);
  });

  it('beginFrame drops every non-snap record the previous paint showed but preserves snap', () => {
    const sink = createDebugSink({
      hitboxes: true, handles: true, bounds: true, origins: true, snap: true, layers: true,
    });
    sink.beginFrame();
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 1, height: 1 });
    sink.recordHandle('a', { x: 0, y: 0 }, 'corner');
    sink.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    sink.recordOrigin('a', { x: 0, y: 0 });
    sink.snapWriter().write([{ point: { x: 0, y: 0 }, accepted: true }]);
    sink.recordLayer('scene', 'Scene', 'world', 0);
    sink.endFrame!();
    sink.beginFrame();
    const s = sink.snapshot();
    expect(s.hitboxes).toHaveLength(0);
    expect(s.handles).toHaveLength(0);
    expect(s.bounds).toHaveLength(0);
    expect(s.origins).toHaveLength(0);
    expect(s.layers).toHaveLength(0);
    expect(s.snap).toHaveLength(1);
  });

  it('holds what is recorded between paints for the next paint to show, then drops it', () => {
    const sink = createDebugSink({ hitboxes: true, bounds: true });
    sink.beginFrame();
    sink.recordBounds('drawn', { x: 0, y: 0, width: 1, height: 1 });
    sink.endFrame!();
    // An action testing a hit on input, between paints.
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 1, height: 1 });
    sink.beginFrame();
    expect(sink.snapshot().bounds).toHaveLength(0);
    expect(sink.snapshot().hitboxes.map((h) => h.id)).toEqual(['a']);
    sink.endFrame!();
    sink.beginFrame();
    expect(sink.snapshot().hitboxes).toHaveLength(0);
  });

  it('holds only the latest record per id and kind across pointer moves with no paint', () => {
    const sink = createDebugSink({ hitboxes: true });
    sink.beginFrame();
    sink.endFrame!();
    for (let x = 0; x < 50; x++) {
      sink.recordHitbox('a', 'body', { kind: 'rect', x, y: 0, width: 1, height: 1 });
      sink.recordHitbox('a', 'handle', { kind: 'rect', x, y: 0, width: 1, height: 1 });
    }
    sink.beginFrame();
    const held = sink.snapshot().hitboxes;
    expect(held.map((h) => [h.kind, h.shape.kind === 'rect' && h.shape.x])).toEqual([['body', 49], ['handle', 49]]);
  });

  it('keeps a paint open from one beginFrame to the next for an owner that never ends one', () => {
    const sink = createDebugSink({ bounds: true });
    sink.beginFrame();
    sink.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    sink.recordBounds('a', { x: 1, y: 0, width: 1, height: 1 });
    expect(sink.snapshot().bounds).toHaveLength(2);
    sink.beginFrame();
    expect(sink.snapshot().bounds).toHaveLength(0);
  });

  it('drops held hitboxes when the live config disables them before the next paint', () => {
    const flags = { hitboxes: true };
    const sink = createDebugSink(flags);
    sink.beginFrame();
    sink.endFrame?.();
    sink.recordHitbox('held', 'body', { kind: 'rect', x: 0, y: 0, width: 2, height: 2 });
    flags.hitboxes = false;
    sink.beginFrame();
    expect(sink.snapshot().hitboxes).toEqual([]);
  });

  it('stamps each paint opened while fps is on, and forgets the stamps once it is off', () => {
    const config: { fps?: boolean } = { fps: true };
    const sink = createDebugSink(config);
    sink.beginFrame();
    sink.beginFrame();
    expect(sink.snapshot().paints).toHaveLength(2);
    config.fps = false;
    sink.beginFrame();
    expect(sink.snapshot().paints).toHaveLength(0);
  });

  it('ending a snap writer restores the frame beneath it', () => {
    const sink = createDebugSink({ snap: true, bounds: true });
    const trail = sink.snapWriter();
    const placement = sink.snapWriter();
    const previous = [{ point: { x: 1, y: 2 }, accepted: true }];
    trail.write(previous);
    placement.write([]);
    sink.recordBounds('a', { x: 0, y: 0, width: 1, height: 1 });
    expect(sink.snapshot().snap).toEqual([]);
    placement.end();
    const s = sink.snapshot();
    expect(s.snap).toEqual(previous);
    expect(s.bounds).toHaveLength(1);
  });

  it('keeps the latest viewport record across frames, replacing the previous one', () => {
    const sink = createDebugSink({ viewport: true });
    const v0 = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const v1 = { x: 10, y: 0, scale: { x: 1, y: 1 } };
    const v2 = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    sink.recordViewport('pan', v0, v1, { x: 5, y: 5 });
    sink.beginFrame();
    expect(sink.snapshot().viewport).toEqual({ kind: 'pan', from: v0, to: v1, anchor: { x: 5, y: 5 } });
    sink.recordViewport('zoom', v0, v2);
    expect(sink.snapshot().viewport).toEqual({ kind: 'zoom', from: v0, to: v2 });
  });

  it('drops viewport records when the feature is off', () => {
    const sink = createDebugSink({ bounds: true });
    const v = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    sink.recordViewport('pan', v, v);
    expect(sink.snapshot().viewport).toBeNull();
  });

  it('records frame stats only while the fps panel is on', () => {
    const stats = { paintMs: 2, drawCalls: 3, layers: [{ id: 'scene', drawCalls: 3, ms: 1.5 }] };
    const on = createDebugSink({ fps: true });
    on.recordFrame(stats);
    on.beginFrame();
    expect(on.snapshot().frame).toEqual(stats);
    const off = createDebugSink({ bounds: true });
    off.recordFrame(stats);
    expect(off.snapshot().frame).toBeNull();
  });
});
