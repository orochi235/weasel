/**
 * In draw, a Knead stroke and a Plane Warp drag leave the last-operation panel up until another tool is picked,
 * and a change there replays the gesture in place. The brush's Size in the panel and in the options row are one setting: a change in the panel
 * is the value the row shows and the next stroke uses.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { SceneCanvas, asNodeId, createScene, type ToolsApi } from '@weasel-js/core';
import { ActionsProvider, DepRegistryProvider, useActionsRegistry } from '@weasel-js/routing/react';
import { PathBuilder, type PolygonPath } from '@weasel-js/geom';
import type { ActionsRegistry } from '@weasel-js/routing';
import { usePathToolsTools } from '@weasel-js/path-tools';
import { DRAW_FEATURES } from '../../drawFeatures';
import { drawPrefs } from '../../prefs';
import { drawToolOptionValues } from '../../toolOptions';
import { LastOperation } from '.';

beforeAll(() => {
  (HTMLCanvasElement.prototype as unknown as { getContext: () => null }).getContext = () => null;
});
afterEach(() => {
  cleanup();
  drawPrefs().reset();
});

const A = asNodeId('a');
type Pose = { x: number; y: number; width: number; height: number };

function setup() {
  const scene = createScene<{ path: PolygonPath; warp?: unknown }, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const path = new PathBuilder().moveTo(20, 50).lineTo(220, 50).lineTo(220, 150).lineTo(20, 150).close().build() as PolygonPath;
  scene.add({ id: A, kind: 'mark', layer: 'main', data: { path }, pose: { x: 20, y: 50, width: 200, height: 100 } });
  scene.setSelection([A]);
  const grabbed: { tools?: ToolsApi; registry?: ActionsRegistry | null } = {};
  function Harness() {
    grabbed.registry = useActionsRegistry();
    const tools = usePathToolsTools();
    return (
      <>
        <SceneCanvas features={DRAW_FEATURES} scene={scene} layers={{}} width={400} height={400}
          tools={tools} toolOptionValues={drawToolOptionValues()} onToolsCreated={(t) => { grabbed.tools = t; }} />
        <LastOperation />
      </>
    );
  }
  const { container } = render(<DepRegistryProvider><ActionsProvider><Harness /></ActionsProvider></DepRegistryProvider>);
  return {
    scene,
    canvas: container.querySelector('canvas')!,
    registry: () => grabbed.registry!,
    use: (id: string) => act(() => grabbed.tools!.setActive(id)),
  };
}

// jsdom's canvas rect is all zeros and the view is identity, so client coords are world coords.
function drag(canvas: HTMLCanvasElement, from: [number, number], to: [number, number]) {
  const at = (type: string, [x, y]: [number, number]) =>
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1 }));
  act(() => {
    at('pointerdown', from);
    for (let i = 1; i <= 4; i++) at('pointermove', [from[0] + ((to[0] - from[0]) * i) / 4, from[1] + ((to[1] - from[1]) * i) / 4]);
    at('pointerup', to);
  });
}

const pathOf = (scene: ReturnType<typeof setup>['scene']) => JSON.stringify(scene.get(A)!.data.path);

describe('the last-operation panel in draw', () => {
  it("replays a Knead stroke at a new Size, and makes that Size the options row's", () => {
    const { scene, canvas, registry, use } = setup();
    use('knead');
    const depth = scene.history.undoDepth();
    drag(canvas, [120, 50], [120, 30]);
    const first = pathOf(scene);
    expect(screen.getByRole('region', { name: 'Knead' })).toBeInTheDocument();
    act(() => { fireEvent.change(screen.getByRole('slider', { name: /Size/ }), { target: { value: '90' } }); });
    expect(pathOf(scene)).not.toBe(first);
    expect(scene.history.undoDepth()).toBe(depth + 1);
    expect(drawToolOptionValues().get('knead').radiusPx).toBe(90);
    expect(registry().paramsOf('knead')).toMatchObject({ radiusPx: 90 });
  });

  it('replays a Plane Warp drag as Perspective, as one undo entry', () => {
    const { scene, canvas, use } = setup();
    use('plane');
    const depth = scene.history.undoDepth();
    drag(canvas, [220, 150], [250, 180]);
    const warpOf = () => (scene.get(A)!.data.warp as { warp: { kind: string; mode: string } } | undefined)?.warp;
    expect(warpOf()).toMatchObject({ kind: 'plane', mode: 'free' });
    expect(screen.getByRole('region', { name: 'Plane Warp' })).toBeInTheDocument();
    act(() => { fireEvent.click(screen.getByRole('radio', { name: 'Perspective' })); });
    expect(warpOf()).toMatchObject({ kind: 'plane', mode: 'perspective' });
    expect(scene.history.undoDepth()).toBe(depth + 1);
    expect([...scene.getSelection()]).toEqual([A]);
  });

  it('closes a Cloth Warp drag\'s panel when another tool is picked, and leaves the warp', () => {
    const { scene, canvas, use } = setup();
    use('cloth');
    drag(canvas, [220, 150], [250, 180]);
    expect(screen.getByRole('region', { name: 'Cloth Warp' })).toBeInTheDocument();
    const warped = pathOf(scene);
    use('knead');
    expect(screen.queryByRole('region', { name: 'Cloth Warp' })).not.toBeInTheDocument();
    expect(pathOf(scene)).toBe(warped);
  });
});
