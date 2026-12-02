import { describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import { asNodeId, type ChromeState, createScene, type RectPose, type AnyScene } from '@weasel-js/core';
import { createWarpHandleLayer } from './warpHandles';
import { createWarpLive } from './warpActions';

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
