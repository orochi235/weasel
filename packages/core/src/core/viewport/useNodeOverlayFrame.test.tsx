import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { useRef } from 'react';
import { act, renderHook } from '@testing-library/react';
import { createScene } from '../scene';
import { asNodeId, type RectPose } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';
import { unionOfChildren } from '../scene/nodeFields/kitRegistry';
import type { View } from '@weasel-js/geom';
import { useNodeOverlayFrame, type NodeOverlayFrame } from './useNodeOverlayFrame';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';

beforeAll(() => {
  if (typeof (globalThis as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
    class StubRO {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    (globalThis as unknown as { ResizeObserver: typeof StubRO }).ResizeObserver = StubRO;
  }
});

interface Data { label: string }
type Layer = 'main';

const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function container(width = 800, height = 600): HTMLDivElement {
  const el = document.createElement('div');
  Object.defineProperty(el, 'getBoundingClientRect', {
    value: () => ({
      width, height, x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, toJSON() {},
    }),
  });
  return el;
}

function sceneWith(
  nodes: readonly { id: string; pose: RectPose; parent?: string; kind?: 'mark' | 'group' }[],
): ReturnType<typeof createScene<Data, Layer>> {
  const scene = createScene<Data, Layer>({ systemLayers: [{ id: 'main' }] });
  for (const n of nodes) {
    scene.add({
      id: asNodeId(n.id),
      kind: n.kind ?? 'mark',
      layer: 'main',
      pose: n.pose,
      data: { label: n.id },
      parent: n.parent === undefined ? null : asNodeId(n.parent),
    });
  }
  return scene;
}

function frameFor(
  scene: ReturnType<typeof createScene<Data, Layer>>,
  id: string | null,
  view: View = IDENTITY,
  el: HTMLDivElement = container(),
): NodeOverlayFrame | null {
  const { result } = renderHook(() => {
    const ref = useRef<HTMLDivElement>(el);
    return useNodeOverlayFrame(scene, ref, id as NodeId | null, { view });
  });
  return result.current;
}

const near = (p: { x: number; y: number }, x: number, y: number): void => {
  expect(p.x).toBeCloseTo(x, 6);
  expect(p.y).toBeCloseTo(y, 6);
};

describe('useNodeOverlayFrame', () => {
  it('reports the container size and the node box it maps from', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    const frame = frameFor(scene, 'a', IDENTITY, container(640, 480));
    expect(frame).not.toBeNull();
    expect(frame!.width).toBe(640);
    expect(frame!.height).toBe(480);
    expect(frame!.box).toEqual({ x: 10, y: 20, width: 100, height: 50 });
  });

  it('projects the node frame through a panned, anisotropic view', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    const frame = frameFor(scene, 'a', { x: 5, y: 5, scale: { x: 2, y: 3 } });
    near(frame!.toScreen({ x: 10, y: 20 }), 10, 45);
    near(frame!.toLocal({ x: 10, y: 45 }), 10, 20);
  });

  // The regression: `pose.rotation` is ignored end to end today, so handles on
  // a rotated node sit where the node would be if it had never been rotated.
  it('rotates about the pose center on the way to the screen', () => {
    const scene = sceneWith([
      { id: 'a', pose: { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2 } },
    ]);
    const frame = frameFor(scene, 'a');
    // The box's right-edge midpoint swings to the bottom-edge midpoint.
    near(frame!.toScreen({ x: 100, y: 50 }), 50, 100);
    near(frame!.toScreen({ x: 50, y: 50 }), 50, 50);
  });

  it('inverts rotation on the way back from the screen', () => {
    const scene = sceneWith([
      { id: 'a', pose: { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2 } },
    ]);
    const frame = frameFor(scene, 'a');
    near(frame!.toLocal({ x: 50, y: 100 }), 100, 50);
  });

  it("carries the pose's transform, about the pose center and under its rotation", () => {
    const stretched = sceneWith([
      { id: 'a', pose: { x: 0, y: 0, width: 100, height: 50, transform: [2, 0, 0, 1] } as RectPose },
    ]);
    const flat = frameFor(stretched, 'a')!;
    near(flat.toScreen({ x: 100, y: 25 }), 150, 25);
    near(flat.toScreen({ x: 0, y: 0 }), -50, 0);
    near(flat.toLocal({ x: 150, y: 25 }), 100, 25);

    const turned = sceneWith([{
      id: 'a',
      pose: { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2, transform: [1, 0, 0.5, 1] } as RectPose,
    }]);
    // Skewed first: the bottom-edge midpoint (50, 100) leans to (75, 100), then
    // the quarter turn about (50, 50) carries it to (0, 75).
    near(frameFor(turned, 'a')!.toScreen({ x: 50, y: 100 }), 0, 75);
  });

  it('has no frame for a pose whose transform is singular', () => {
    const scene = sceneWith([
      { id: 'a', pose: { x: 0, y: 0, width: 100, height: 50, transform: [1, 0, 0, 0] } as RectPose },
    ]);
    expect(frameFor(scene, 'a')).toBeNull();
  });

  it('round-trips a point through rotation, pan and anisotropic zoom', () => {
    const scene = sceneWith([
      { id: 'a', pose: { x: 40, y: 60, width: 120, height: 80, rotation: 0.7 } },
    ]);
    const frame = frameFor(scene, 'a', { x: -12, y: 30, scale: { x: 2.5, y: 1.25 } });
    const p = { x: 73, y: 91 };
    near(frame!.toLocal(frame!.toScreen(p)), p.x, p.y);
  });

  it('composes ancestor poses into the box', () => {
    const scene = sceneWith([
      { id: 'g', kind: 'group', pose: { x: 100, y: 200, width: 400, height: 400 } },
      { id: 'a', pose: { x: 10, y: 20, width: 30, height: 40 }, parent: 'g' },
    ]);
    const frame = frameFor(scene, 'a');
    expect(frame!.box).toEqual({ x: 110, y: 220, width: 30, height: 40 });
    near(frame!.toScreen({ x: 110, y: 220 }), 110, 220);
  });

  it('passes over a container that derives its pose from its children', () => {
    const scene = createScene<Data, Layer>({ systemLayers: [{ id: 'main' }] });
    const g = scene.add({
      kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { label: 'g' },
      dependsOn: 'children', derivePose: unionOfChildren,
    });
    const a = scene.add({ kind: 'mark', parent: g, layer: 'main', pose: { x: 50, y: 60, width: 10, height: 10 }, data: { label: 'a' } });
    expect(frameFor(scene, a)!.box).toEqual({ x: 50, y: 60, width: 10, height: 10 });
  });

  it('keeps the last invertible mapping when a live view collapses an axis', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    let view: View = { x: 5, y: 5, scale: { x: 2, y: 3 } };
    const el = container();
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useNodeOverlayFrame(scene, ref, 'a' as NodeId, { view: () => view });
    });
    view = { x: 5, y: 5, scale: { x: 0, y: 3 } };
    near(result.current!.toLocal({ x: 10, y: 45 }), 10, 20);
  });

  it('stays exact for a node far from the origin, subtracting the view before scaling', () => {
    const far = 1e15;
    const view: View = { x: far, y: far, scale: { x: 3, y: 3 } };
    const plain = frameFor(sceneWith([{ id: 'a', pose: { x: far, y: far, width: 100, height: 100 } }]), 'a', view)!;
    near(plain.toScreen({ x: far + 10.125, y: far + 10.125 }), 30.375, 30.375);
    near(plain.toLocal({ x: 30.375, y: 30.375 }), far + 10.125, far + 10.125);
    // Stretched 2x about the center (far + 50): far + 10.125 lands on far - 29.75.
    const pose = { x: far, y: far, width: 100, height: 100, transform: [2, 0, 0, 1] } as RectPose;
    const stretched = frameFor(sceneWith([{ id: 'a', pose }]), 'a', view)!;
    near(stretched.toScreen({ x: far + 10.125, y: far + 10.125 }), -89.25, 30.375);
  });

  it('keeps toScreen and toLocal inverses once the node is gone, both on the last mapping', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    const frame = frameFor(scene, 'a', { x: 5, y: 5, scale: { x: 2, y: 3 } })!;
    scene.remove(asNodeId('a'));
    near(frame.toScreen({ x: 10, y: 20 }), 10, 45);
    near(frame.toLocal({ x: 10, y: 45 }), 10, 20);
    near(frame.toScreen(frame.toLocal({ x: 70, y: 33 })), 70, 33);
  });

  it('maps a removed node through the live view, moved since anything was projected', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    let view = IDENTITY;
    const el = container();
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useNodeOverlayFrame(scene, ref, 'a' as NodeId, { view: () => view });
    });
    const frame = result.current!;
    view = { x: 100, y: 0, scale: { x: 2, y: 2 } };
    act(() => scene.remove(asNodeId('a')));
    near(frame.toScreen({ x: 110, y: 20 }), 20, 40);
    near(frame.toLocal({ x: 20, y: 40 }), 110, 20);
  });

  it('answers null in a server render, where no container is measured', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 0, y: 0, width: 10, height: 10 } }]);
    function Probe() {
      const ref = useRef<HTMLDivElement>(null);
      return <i>{String(useNodeOverlayFrame(scene, ref, 'a'))}</i>;
    }
    expect(renderToString(<Probe />)).toBe('<i>null</i>');
  });

  it('keeps toScreen on the last invertible mapping while a live view collapses an axis', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    let view: View = { x: 5, y: 5, scale: { x: 2, y: 3 } };
    const el = container();
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useNodeOverlayFrame(scene, ref, 'a' as NodeId, { view: () => view });
    });
    view = { x: 5, y: 5, scale: { x: 0, y: 3 } };
    near(result.current!.toScreen({ x: 10, y: 20 }), 10, 45);
  });

  it("keeps a removed node's toScreen on its own last mapping after the frame moves to another node", () => {
    const scene = sceneWith([
      { id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } },
      { id: 'b', pose: { x: 500, y: 400, width: 10, height: 10, rotation: Math.PI / 2 } },
    ]);
    const el = container();
    const { result, rerender } = renderHook(({ id }: { id: string }) => {
      const ref = useRef<HTMLDivElement>(el);
      return useNodeOverlayFrame(scene, ref, id as NodeId, { view: () => IDENTITY });
    }, { initialProps: { id: 'a' } });
    const frameA = result.current!;
    rerender({ id: 'b' });
    scene.remove(asNodeId('a'));
    near(frameA.toScreen({ x: 10, y: 20 }), 10, 20);
    near(frameA.toLocal({ x: 10, y: 20 }), 10, 20);
  });

  it('is null with no node id, an unknown id, or an unmeasured container', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 0, y: 0, width: 10, height: 10 } }]);
    expect(frameFor(scene, null)).toBeNull();
    expect(frameFor(scene, 'nope')).toBeNull();
    expect(frameFor(scene, 'a', IDENTITY, container(0, 0))).toBeNull();
  });

  it('follows a scene edit and a pose override without a render from its host', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 0, y: 0, width: 10, height: 10 } }]);
    const el = container();
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useNodeOverlayFrame(scene, ref, 'a' as NodeId, { view: IDENTITY });
    });
    act(() => scene.setPose(asNodeId('a'), { x: 5, y: 6, width: 20, height: 30 }));
    expect(result.current!.box).toEqual({ x: 5, y: 6, width: 20, height: 30 });
    act(() => scene.overrides.set(asNodeId('a'), { pose: { x: 1, y: 2, width: 3, height: 4 } }));
    expect(result.current!.box).toEqual({ x: 1, y: 2, width: 3, height: 4 });
    act(() => scene.remove(asNodeId('a')));
    expect(result.current).toBeNull();
  });
});

describe('useNodeOverlayFrame — abandoned renders', () => {
  it('shares the latest committed inverse with a retained projection after a view thunk changes', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    const el = container();
    let live = IDENTITY;
    const { result, rerender } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useNodeOverlayFrame(scene, ref, 'a', { view: () => live });
    });
    const original = result.current!;
    live = { ...IDENTITY, scale: { x: 2, y: 2 } };
    rerender();
    live = { ...IDENTITY, scale: { x: 0, y: 0 } };
    near(original.toLocal({ x: 10, y: 20 }), 5, 10);
  });

  it('ignores a projection made during an abandoned render with the same view thunk', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    const el = container();
    let live = IDENTITY;
    const view = () => live;
    let committed: NodeOverlayFrame | null = null;
    function Probe({ abandoned }: { abandoned: boolean }) {
      const ref = useRef<HTMLDivElement>(el);
      if (abandoned) live = { ...IDENTITY, scale: { x: 2, y: 2 } };
      const frame = useNodeOverlayFrame(scene, ref, 'a', { view });
      if (abandoned && frame) {
        near(frame.toScreen({ x: 10, y: 20 }), 20, 40);
      } else {
        committed = frame;
      }
      return null;
    }
    renderThenAbandon(false, true, (abandoned) => <Probe abandoned={abandoned} />);
    live = { ...IDENTITY, scale: { x: 0, y: 0 } };
    near(committed!.toLocal({ x: 10, y: 20 }), 10, 20);
  });

  it('falls back to the committed inverse, not one an abandoned render computed', () => {
    const scene = sceneWith([{ id: 'a', pose: { x: 10, y: 20, width: 100, height: 50 } }]);
    const el = container();
    let live: View = IDENTITY;
    const views = {
      a: (): View => live,
      b: (): View => ({ x: 0, y: 0, scale: { x: 2, y: 2 } }),
    };
    let committed: NodeOverlayFrame | null = null;
    function Probe({ which }: { which: 'a' | 'b' }) {
      const ref = useRef<HTMLDivElement>(el);
      const frame = useNodeOverlayFrame(scene, ref, 'a' as NodeId, { view: views[which] });
      if (which === 'a') committed = frame;
      return null;
    }
    renderThenAbandon<'a' | 'b'>('a', 'b', (which) => <Probe which={which} />);
    // The live view collapses an axis, so toLocal has no inverse of its own.
    live = { x: 0, y: 0, scale: { x: 0, y: 0 } };
    near(committed!.toLocal({ x: 10, y: 20 }), 10, 20);
  });
});
