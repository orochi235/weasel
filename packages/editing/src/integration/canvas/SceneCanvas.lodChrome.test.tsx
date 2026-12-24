/** The selection's handles while the container around the selected node is drawn as one item: neither painted nor pressed. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { asNodeId, createScene, SceneCanvas, WeaselProvider, type RectPose } from '@weasel-js/core';
import { drawPreset } from '../../presets/composites';

vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
  WeaselRenderer: class {
    render(): void {}
    lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
    resize(): void {}
    dispose(): void {}
  },
}));

beforeEach(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = (kind: string) => (kind === 'webgl2' ? { enable: () => {} } : null);
  proto.setPointerCapture = () => {};
  proto.releasePointerCapture = () => {};
});

const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

/** A 100-unit group collapsed below `collapseBelowPx`, holding `a` at (30, 30), 40 across and selected. */
async function mounted(collapseBelowPx: number) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const g = scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
  scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'main', parent: g, pose: { x: 30, y: 30, width: 40, height: 40 }, data: { shape: 'rect' } });
  const shown = render(
    <WeaselProvider>
      <SceneCanvas scene={scene} width={200} height={200} dpr={1} features={[drawPreset]} defaultTools={['select']} defaultActiveTool="select"
        selection={{ initial: [asNodeId('a')] }} enteredGroup={{ get: () => asNodeId('g'), set: () => {}, subscribe: () => () => {} } as never}
        layers={{ scene: { lod: { collapseBelowPx } } } as never} />
    </WeaselProvider>,
  );
  await frame();
  const canvas = shown.container.querySelector('canvas')!;
  const drag = (from: [number, number], to: [number, number]) => act(() => {
    for (const [type, [x, y]] of [['pointerdown', from], ['pointermove', to], ['pointerup', to]] as const) {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1,
      }));
    }
  });
  return { drag, pose: () => scene.get(asNodeId('a'))!.pose as RectPose & { rotation?: number } };
}

describe('the handles of a node inside a group', () => {
  it('resize and rotate it while the group is drawn in full', async () => {
    const resized = await mounted(60);
    resized.drag([70, 70], [90, 90]);
    expect(resized.pose()).toMatchObject({ width: 60, height: 60 });
    const turned = await mounted(60);
    turned.drag([50, 6], [94, 50]);
    expect(turned.pose().rotation ?? 0).not.toBe(0);
  });

  it('take no press while the group is drawn as one box', async () => {
    const { drag, pose } = await mounted(150);
    drag([70, 70], [90, 90]);
    drag([50, 6], [94, 50]);
    expect(pose()).toEqual({ x: 30, y: 30, width: 40, height: 40 });
  });
});
