/**
 * Views outlined in a minimap beside the main one: a drag on an outline moves its own view and leaves the main
 * camera alone, in the contribution and in the detached canvas alike.
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { act, render } from '@testing-library/react';
import {
  AUTO_POSE_DESCRIPTOR, SceneCanvas, createScene, isRectAim, rectAim, type AimRect, type AimSource,
} from '@weasel-js/core';
import { viewWorldToScreen, type View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { createMinimapContribution } from './createMinimapContribution';
import { MinimapCanvas } from './MinimapCanvas';
import { computeFitView } from './minimapMath';
import { detachedMarkerCommands } from './markers';

type P = { x: number; y: number; width: number; height: number };

const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const RECT = { x: 0, y: 0, width: 100, height: 80 };
const HOST = { clientWidth: 400, clientHeight: 300 } as const;
const held = Object.keys(HOST).map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)] as const);

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  for (const [k, v] of Object.entries(HOST)) Object.defineProperty(HTMLElement.prototype, k, { configurable: true, get: () => v });
});
afterAll(() => {
  for (const [k, d] of held) {
    if (d) Object.defineProperty(HTMLElement.prototype, k, d);
    else Reflect.deleteProperty(HTMLElement.prototype, k);
  }
});

function makeScene() {
  const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
  scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
  scene.add({ kind: 'mark', layer: 'main', pose: { x: 990, y: 790, width: 10, height: 10 }, data: {} });
  return scene;
}

/** Another canvas's view, showing `start` until a marker moves it. */
function otherView(start: AimRect) {
  let rect = start;
  const heard = new Set<() => void>();
  const source: AimSource = {
    aim: () => rectAim(null, rect),
    setAim: (aim) => { if (isRectAim(aim)) rect = aim.extent; for (const l of heard) l(); },
    subscribe: (l) => { heard.add(l); return () => { heard.delete(l); }; },
  };
  return { source, rect: () => rect, heard };
}

function drag(el: Element, from: { x: number; y: number }, to: { x: number; y: number }) {
  const send = (type: string, p: { x: number; y: number }) => act(() => {
    el.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, clientX: p.x, clientY: p.y, button: 0, buttons: type === 'pointerup' ? 0 : 1,
    }));
  });
  send('pointerdown', from);
  send('pointermove', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
  send('pointermove', to);
  send('pointerup', to);
}

const FORMS = {
  contribution(source: AimSource, onViewChange: (v: View) => void) {
    const scene = makeScene();
    const minimap = createMinimapContribution({ rect: RECT, markers: [{ id: 'other', source }] });
    const r = render(<SceneCanvas scene={scene} layers={{}} width={400} height={300} view={ROOT} onViewChange={onViewChange} ambient={[minimap]} />);
    return { scene, ...r };
  },
  canvas(source: AimSource, onViewChange: (v: View) => void) {
    const scene = makeScene();
    const r = render(
      <MinimapCanvas scene={scene} width={RECT.width} height={RECT.height} mainView={ROOT} mainViewDims={{ width: 400, height: 300 }}
        onMainViewChange={onViewChange} markers={[{ id: 'other', source }]} />,
    );
    return { scene, ...r };
  },
};

describe.each(Object.entries(FORMS))('a marker in the minimap %s', (_name, mount) => {
  const START = { x: 600, y: 400, width: 200, height: 200 };
  const onScreen = (scene: ReturnType<typeof makeScene>, at: { x: number; y: number }) =>
    viewWorldToScreen(computeFitView(scene, RECT, 'scene', AUTO_POSE_DESCRIPTOR as never), at);

  it('moves its own view with the pointer, and leaves the main camera where it was', () => {
    const other = otherView(START);
    const onViewChange = vi.fn();
    const { scene, container } = mount(other.source, onViewChange);
    drag(container.querySelector('canvas')!, onScreen(scene, { x: 700, y: 500 }), onScreen(scene, { x: 500, y: 300 }));
    expect(other.rect().x).toBeCloseTo(400);
    expect(other.rect().y).toBeCloseTo(200);
    expect([other.rect().width, other.rect().height]).toEqual([200, 200]);
    expect(onViewChange).not.toHaveBeenCalled();
  });

  it('leaves a press off every marker to the main camera', () => {
    const other = otherView(START);
    const onViewChange = vi.fn();
    const { scene, container } = mount(other.source, onViewChange);
    const at = onScreen(scene, { x: 200, y: 200 });
    drag(container.querySelector('canvas')!, at, at);
    expect(other.rect()).toEqual(START);
    expect(onViewChange).toHaveBeenCalled();
  });

  it('gives a marker that cannot be moved no hold on the press', () => {
    const other = otherView(START);
    const onViewChange = vi.fn();
    const { scene, container } = mount({ aim: other.source.aim }, onViewChange);
    const at = onScreen(scene, { x: 700, y: 500 });
    drag(container.querySelector('canvas')!, at, at);
    expect(onViewChange).toHaveBeenCalled();
  });

  it('lets its source go on unmount', () => {
    const other = otherView(START);
    const { unmount } = mount(other.source, vi.fn());
    expect(other.heard.size).toBeGreaterThan(0);
    unmount();
    expect(other.heard.size).toBe(0);
  });
});

it('draws a detached marker at its aim, in screen pixels', () => {
  const view: View = { x: -125, y: -100, scale: { x: 0.08, y: 0.08 } };
  const dims = { width: 100, height: 80, dpr: 1 };
  const { source } = otherView({ x: 600, y: 400, width: 200, height: 200 });
  const [group] = detachedMarkerCommands([{ id: 'a', source, style: { stroke: '#123456', width: 2, dash: [] } }], view, dims, '#fff');
  const { transform, children } = group as Extract<DrawCommand, { kind: 'group' }>;
  expect(children).toMatchObject([{ kind: 'path', stroke: { width: 2, paint: { color: '#123456' } } }]);
  // The surface draws through `view`, and the group undoes it: a screen point comes back as the world point under it.
  const m = transform!;
  const px = viewWorldToScreen(view, { x: 600, y: 400 });
  expect(m[0]! * px.x + m[6]!).toBeCloseTo(600);
  expect(m[4]! * px.y + m[7]!).toBeCloseTo(400);
  const [plain] = detachedMarkerCommands([{ id: 'a', source }], view, dims, '#abcdef');
  expect((plain as typeof group as Extract<DrawCommand, { kind: 'group' }>).children).toMatchObject([{ stroke: { paint: { color: '#abcdef' } } }]);
  expect(detachedMarkerCommands([], view, dims, '#fff')).toEqual([]);
});

describe('a detached marker that changes mid-drag', () => {
  const START = { x: 600, y: 400, width: 200, height: 200 };

  /** A minimap with marker `other` pressed and moved once; `update` re-renders it with other markers. */
  function midDrag() {
    const scene = makeScene();
    const other = otherView(START);
    const setAim = vi.spyOn(other.source, 'setAim');
    const onViewChange = vi.fn();
    const ui = (markers: readonly { id: string; source: AimSource; interactive?: boolean }[]) => (
      <MinimapCanvas scene={scene} width={RECT.width} height={RECT.height} mainView={ROOT} mainViewDims={{ width: 400, height: 300 }}
        onMainViewChange={onViewChange} markers={markers} />
    );
    const r = render(ui([{ id: 'other', source: other.source }]));
    const el = r.container.querySelector('canvas')!;
    const at = (p: { x: number; y: number }) => viewWorldToScreen(computeFitView(scene, RECT, 'scene', AUTO_POSE_DESCRIPTOR as never), p);
    const send = (type: string, p: { x: number; y: number }) => act(() => {
      el.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, clientX: at(p).x, clientY: at(p).y, button: 0, buttons: type === 'pointerup' ? 0 : 1,
      }));
    });
    send('pointerdown', { x: 700, y: 500 });
    send('pointermove', { x: 650, y: 450 });
    send('pointermove', { x: 600, y: 400 });
    const writes = setAim.mock.calls.length;
    return {
      other, setAim, onViewChange, writes, send,
      update: (markers: readonly { id: string; source: AimSource; interactive?: boolean }[]) => r.rerender(ui(markers)),
    };
  }

  it('writes nothing more, and leaves the main camera alone, once its marker is removed', () => {
    const h = midDrag();
    expect(h.writes).toBeGreaterThan(0);
    h.update([]);
    h.send('pointermove', { x: 500, y: 300 });
    h.send('pointerup', { x: 500, y: 300 });
    expect(h.setAim).toHaveBeenCalledTimes(h.writes);
    expect(h.onViewChange).not.toHaveBeenCalled();
  });

  it('carries on through a new but equal marker object', () => {
    const h = midDrag();
    h.update([{ id: 'other', source: { ...h.other.source } }]);
    h.send('pointermove', { x: 500, y: 300 });
    expect(h.setAim.mock.calls.length).toBeGreaterThan(h.writes);
    expect(h.other.rect().x).toBeCloseTo(400);
  });

  it('writes nothing more once its marker stops being interactive', () => {
    const h = midDrag();
    h.update([{ id: 'other', source: h.other.source, interactive: false }]);
    h.send('pointermove', { x: 500, y: 300 });
    expect(h.setAim).toHaveBeenCalledTimes(h.writes);
    expect(h.onViewChange).not.toHaveBeenCalled();
  });
});
