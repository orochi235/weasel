/** A move of a node whose container folds away mid-drag, as a zoom during the drag does: the gesture goes on, and lands. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { asNodeId, createScene, SceneCanvas, WeaselProvider, type RectPose } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { drawPreset } from '../../presets/composites';

const last = vi.hoisted(() => ({ commands: [] as unknown[] }));
vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
  WeaselRenderer: class {
    get dpr(): number { return globalThis.devicePixelRatio || 1; }
    render(commands: unknown[]): void { last.commands = commands; }
    withImageReads<T>(paint: () => T): T { return paint(); }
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

const RED = '#ff0000';
const fill = (color: string) => ({ fill: { paint: { kind: 'solid' as const, color } } });
const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

/** A 100-unit group collapsed below 60 px, with a red mark in it and a blue one, both movable inside it. */
function makeScene() {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const g = scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
  scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'main', parent: g, pose: { x: 10, y: 10, width: 20, height: 20 }, data: { shape: 'rect', ...fill(RED) } });
  scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'main', parent: g, pose: { x: 60, y: 60, width: 20, height: 20 }, data: { shape: 'rect', ...fill('#0000ff') } });
  return scene;
}

function Canvas({ scene, view }: { scene: ReturnType<typeof makeScene>; view: View }) {
  return (
    <SceneCanvas scene={scene} width={200} height={200} dpr={1} view={view} features={[drawPreset]} defaultTools={['select']} defaultActiveTool="select"
      enteredGroup={{ get: () => asNodeId('g'), set: () => {}, subscribe: () => () => {} } as never} layers={{ scene: { lod: { collapseBelowPx: 60 } } } as never} />
  );
}

describe('a drag while the container folds', () => {
  it('keeps moving the node, drawn as it goes, and commits where it was let go', async () => {
    const scene = makeScene();
    const at = (scale: number) => <WeaselProvider><Canvas scene={scene} view={{ x: 0, y: 0, scale: { x: scale, y: scale } }} /></WeaselProvider>;
    const shown = render(at(1));
    await frame();
    const canvas = shown.container.querySelector('canvas')!;
    const fire = (type: string, x: number, y: number) => act(() => {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1,
      }));
    });
    const drawn = () => JSON.stringify(last.commands);

    fire('pointerdown', 20, 20);
    fire('pointermove', 30, 20);
    await frame();
    expect(drawn()).toContain(RED);
    // The group is 30 px across from here: its children are drawn no more, but the one in hand is.
    shown.rerender(at(0.3));
    await frame();
    expect(drawn()).not.toContain('#0000ff');
    fire('pointermove', 15, 6);
    await frame();
    expect(drawn()).toContain(RED);
    fire('pointerup', 15, 6);
    await frame();
    const pose = scene.get(asNodeId('a'))!.pose;
    expect(pose.x).toBeCloseTo(10 + 15 / 0.3 - 20, 5);
    expect(drawn()).not.toContain(RED);
  });
});
