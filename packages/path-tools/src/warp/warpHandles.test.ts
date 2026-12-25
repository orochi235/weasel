import { describe, expect, it } from 'vitest';
import { PathBuilder, pathFromD, transformPoint, type PolygonPath } from '@weasel-js/geom';
import { warpControls } from '@weasel-js/geom/warp';
import type { InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { asNodeId, type ChromeState, createScene, operandPathNodes, type RectPose, type AnyScene } from '@weasel-js/core';
import { createWarpHandleLayer } from './warpHandles';
import { createWarpDragAction, createWarpLive } from './warpActions';
import { freshWarp, splitByWarp } from './warpTargets';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function sceneOf(): AnyScene {
  const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
  return createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { path } }],
  }) as unknown as AnyScene;
}

/** How many draw commands a plane warp's controls paint with `selection` selected and `operands` to act on. */
function drawn(selection: string[], operands: string[]): number {
  const scene = sceneOf();
  const layer = createWarpHandleLayer({
    kind: 'plane', active: () => true, settings: () => ({}), scene: () => scene, live: createWarpLive(),
    operands: () => operands.map(asNodeId),
  });
  const state = { selection: selection.map(asNodeId), multiActive: false, boundsOf: () => null, unionBounds: null, modifiers: {} } as unknown as ChromeState;
  return layer.draw(state, VIEW as never, { width: 200, height: 200, dpr: 1 }).length;
}

describe('the warp handle layer', () => {
  it('lays its controls over the operands the warp acts on, not the selection', () => {
    expect(drawn([], ['a'])).toBeGreaterThan(0);
    expect(drawn(['a'], [])).toBe(0);
  });
});

describe('a cloth warp over a stroke with no height or no width', () => {
  /** A scene holding the open path `d`, the cloth warp's guide line vertices once control `index` is dragged by
   *  `by`, and the warp's controls, all in world space. */
  function afterDrag(d: string, pose: RectPose, index: number, by: { x: number; y: number }) {
    const path = pathFromD(d) as PolygonPath;
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: asNodeId('a'), kind: 'mark', layer: 'main', pose, data: { path } }],
    }) as unknown as AnyScene;
    const deps = { scene, operands: { get: () => ['a'], set: () => {}, clear: () => {} } } as unknown as InvocationCtx['deps'];
    const fresh = splitByWarp(operandPathNodes(deps), 'cloth');
    expect(fresh.held).toHaveLength(0);
    const settings = { rows: 2, cols: 2 };
    const box = fresh.box!;
    const before = freshWarp('cloth', box, settings);
    const from = warpControls(before)[index];
    const to = { x: from.x + by.x, y: from.y + by.y };
    const drag = (at: { x: number; y: number }) => ({
      start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y },
      affordance: { kind: 'layer:warp-cloth', payload: { warpId: null, index } },
    });
    const c = (at: { x: number; y: number }): InvocationCtx => ({
      world: at, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps, drag: drag(at),
    });
    const handle = (createWarpDragAction('cloth').invoker as OngoingInvoker).start(c(from), { params: settings });
    handle.onMove?.(c(to));
    handle.onEnd?.(c(to), 'commit');
    const [target] = splitByWarp(operandPathNodes(deps), 'cloth').held;
    const controls = warpControls(target.held.warp).map((p) => transformPoint(target.toWorld, p.x, p.y));
    const layer = createWarpHandleLayer({
      kind: 'cloth', active: () => true, settings: () => settings, scene: () => scene, live: createWarpLive(),
      operands: () => [asNodeId('a')],
    });
    const state = { selection: [], multiActive: false, boundsOf: () => null, unionBounds: null, modifiers: {} } as unknown as ChromeState;
    const vertices = (layer.draw(state, VIEW as never, { width: 400, height: 400, dpr: 1 }) as Array<{ kind: string; path?: PolygonPath; fill?: unknown }>)
      .filter((cmd) => cmd.kind === 'path' && !cmd.fill && cmd.path?.kind === 'polygon')
      .flatMap((cmd) => {
        const coords = Array.from(cmd.path!.coords);
        const o = cmd.path!.origin ?? { x: 0, y: 0 };
        return Array.from({ length: coords.length / 2 }, (_, i) => [coords[2 * i] + o.x, coords[2 * i + 1] + o.y] as const);
      });
    return { controls, vertices };
  }
  const onALine = ({ controls, vertices }: ReturnType<typeof afterDrag>) =>
    controls.every(([x, y]) => vertices.some(([vx, vy]) => Math.hypot(vx - x, vy - y) < 1e-3));

  it('keeps every control on a guide line over a horizontal stroke', () => {
    const r = afterDrag('M0 0 H100', { x: 0, y: 0, width: 100, height: 0 }, 8, { x: 0, y: -30 });
    expect(r.controls.some(([, y]) => y < -1)).toBe(true);
    expect(onALine(r)).toBe(true);
  });

  it('keeps every control on a guide line over a vertical stroke', () => {
    const r = afterDrag('M0 0 V100', { x: 0, y: 0, width: 0, height: 100 }, 8, { x: 30, y: 0 });
    expect(r.controls.some(([x]) => x > 1)).toBe(true);
    expect(onALine(r)).toBe(true);
  });
});
