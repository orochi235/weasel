import { describe, expect, it, vi } from 'vitest';
import { type AnyScene, asNodeId, createScene, type RectPose, type Scene, type SnapMods } from '@weasel-js/core';
import { createSnapSession2dForTests } from '@weasel-js/core/test-seams';
import { measureHitAt, measureEndSource } from './measureHit';
import { measureNode } from './measurement';

const FREE: SnapMods = { suspend: false, constrain: false };
const ONE = { x: 1, y: 1 };

function scene() {
  const s = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  s.add(measureNode(asNodeId('m'), 'main', { x: 0, y: 0 }, { x: 100, y: 50 }) as never);
  return s as unknown as Scene<unknown, string, unknown>;
}

/** The measurement with its far end shown at (200, 50) by a data override, as a gesture moving it publishes. */
function shownMoved(s: Scene<unknown, string, unknown>) {
  s.overrides.set(asNodeId('m'), { data: () => ({ measure: { start: { x: 0, y: 0 }, end: { x: 200, y: 50 } } }) });
  return s;
}

function at(p: { x: number; y: number }, exclude: string[] = [], reach = 8, sc = scene()) {
  const s = createSnapSession2dForTests({
    gesture: 'point', press: p, ...(exclude.length ? { ids: exclude } : {}),
    sources: [measureEndSource()],
    view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
    reachPx: reach,
    scene: sc as AnyScene,
  });
  return s.at(p, FREE);
}

describe('measureEndSource', () => {
  it('snaps to a measure end within 8px and not beyond it', () => {
    const hit = at({ x: 96, y: 54 });
    expect(hit.held).toBe(true);
    expect(hit.point).toEqual({ x: expect.closeTo(100, 9), y: expect.closeTo(50, 9) });
    expect(hit.marks).toEqual([{ kind: 'point', at: { x: 100, y: 50 }, glyph: 'center' }]);
    expect(at({ x: 91, y: 50 }).held).toBe(false);
  });

  it("takes the canvas's reach", () => {
    expect(at({ x: 90, y: 50 }, [], 12).held).toBe(true);
    expect(at({ x: 90, y: 50 }).held).toBe(false);
  });

  it('offers no end of a measurement the gesture is moving', () => {
    expect(at({ x: 3, y: 2 }, ['m']).held).toBe(false);
  });

  it('snaps to an end where it is shown', () => {
    expect(at({ x: 196, y: 54 }, [], 8, shownMoved(scene())).held).toBe(true);
  });
});

describe('measureHitAt', () => {
  it('finds an end where it is shown', () => {
    const s = shownMoved(scene());
    expect(measureHitAt(s, { layer: 'main' }, { x: 199, y: 50 }, 4, ONE)).toEqual({ id: 'm', part: 'end' });
  });

  it("takes the preferred measurement's end over a newer one's coinciding end", () => {
    const s = scene();
    s.add(measureNode(asNodeId('n'), 'main', { x: 100, y: 50 }, { x: 150, y: 90 }) as never);
    expect(measureHitAt(s, { layer: 'main' }, { x: 100, y: 50 }, 4, ONE)).toEqual({ id: 'n', part: 'start' });
    expect(measureHitAt(s, { layer: 'main' }, { x: 100, y: 50 }, 4, ONE, asNodeId('m'))).toEqual({ id: 'm', part: 'end' });
  });

  it("reads only the measurement layer's nodes, not the whole scene", () => {
    const s = scene();
    const walk = vi.spyOn(s, 'renderOrderNodes');
    expect(measureHitAt(s, { layer: 'main' }, { x: 99, y: 50 }, 4, ONE)).toEqual({ id: 'm', part: 'end' });
    // A proxy for the cost: a hit test per pointer move should not walk every node of every layer.
    expect(walk).not.toHaveBeenCalled();
  });

  it('measures an end on screen under unequal zoom, on either axis, mirrored or not', () => {
    const s = scene();
    // The end at (100, 50); x drawn 4×, y 1×: 2 world units along x are 8 px, along y 2 px.
    for (const sx of [4, -4]) {
      expect(measureHitAt(s, { layer: 'main' }, { x: 102, y: 50 }, 6, { x: sx, y: 1 })).toBeNull();
      expect(measureHitAt(s, { layer: 'main' }, { x: 101, y: 50 }, 6, { x: sx, y: 1 })).toEqual({ id: 'm', part: 'end' });
      expect(measureHitAt(s, { layer: 'main' }, { x: 100, y: 55 }, 6, { x: 1, y: sx })).toBeNull();
      expect(measureHitAt(s, { layer: 'main' }, { x: 100, y: 51 }, 6, { x: 1, y: sx })).toEqual({ id: 'm', part: 'end' });
    }
  });

  it('measures the line on screen under unequal zoom, on either axis, mirrored or not', () => {
    const s = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    s.add(measureNode(asNodeId('h'), 'main', { x: 0, y: 0 }, { x: 100, y: 0 }) as never);
    s.add(measureNode(asNodeId('v'), 'main', { x: 0, y: 200 }, { x: 0, y: 300 }) as never);
    const sc = s as unknown as Scene<unknown, string, unknown>;
    for (const k of [4, -4]) {
      // 2 world units off the horizontal line: 8 px with y drawn 4×, 2 px with x drawn 4×.
      expect(measureHitAt(sc, { layer: 'main' }, { x: 50, y: 2 }, 6, { x: 1, y: k })).toBeNull();
      expect(measureHitAt(sc, { layer: 'main' }, { x: 50, y: 2 }, 6, { x: k, y: 1 })).toEqual({ id: 'h', part: 'line' });
      expect(measureHitAt(sc, { layer: 'main' }, { x: 2, y: 250 }, 6, { x: k, y: 1 })).toBeNull();
      expect(measureHitAt(sc, { layer: 'main' }, { x: 2, y: 250 }, 6, { x: 1, y: k })).toEqual({ id: 'v', part: 'line' });
    }
  });

  it('takes the nearer end of a four-pixel measurement pressed on either handle', () => {
    const s = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    s.add(measureNode(asNodeId('m'), 'main', { x: 10, y: 10 }, { x: 14, y: 10 }) as never);
    const sc = s as unknown as Scene<unknown, string, unknown>;
    expect(measureHitAt(sc, { layer: 'main' }, { x: 10, y: 10 }, 6, ONE)).toEqual({ id: 'm', part: 'start' });
    expect(measureHitAt(sc, { layer: 'main' }, { x: 14, y: 10 }, 6, ONE)).toEqual({ id: 'm', part: 'end' });
    expect(measureHitAt(sc, { layer: 'main' }, { x: 11, y: 11 }, 6, ONE)).toEqual({ id: 'm', part: 'start' });
  });
});
