import { act, renderHook } from '@testing-library/react';
import { asNodeId, effectivePose, type RectPose } from '@weasel-js/core';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { LabContextValue } from '../../lab/LabContext';
import { LabContextProvider } from '../../lab/LabContextProvider';
import { requireValue } from '../../testing/require';
import { NO_HOST_READOUT } from '../sources/lensSource';
import { MAX_LENSES } from './lensActionDefs';
import { createLensApi, lensClient, useLensFocus } from './lensApi';
import {
  createLensScene,
  keepHeldOps,
  lensesOf,
  reticleAt,
  setAimOps,
  setLensOps,
  settingsOf,
} from './lensScene';
import { BODY_SIZE } from './lensTypes';
import { reticleFollower } from './reticleFollower';
import { type Remeasurable, useLensRemeasure } from './useLensRemeasure';
import { createZoomWrites } from './zoomWrites';

function setup() {
  const scene = createLensScene<null>();
  const { result } = renderHook(() => useLensFocus());
  const body = document.createElement('div');
  const api = createLensApi(scene, {
    body: { current: body },
    pointer: { current: null },
    focus: result.current.focus,
    sources: { current: {} },
  });
  return { scene, api, body, onFocusLens: result.current.onFocusLens };
}

describe('a host’s lens API', () => {
  it('offers a compare menu only when the host gives one', () => {
    expect(setup().api.openCompareMenu).toBeUndefined();
    const menu = vi.fn();
    const scene = createLensScene<null>();
    const api = createLensApi(scene, {
      body: { current: document.createElement('div') },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
      compare: { current: menu },
    });
    api.openCompareMenu?.('l0');
    expect(menu).toHaveBeenCalledWith('l0');
  });

  it('offers no compare menu while the host’s menu ref is empty', () => {
    const compare = { current: null as ((lensId: string) => void) | null };
    const api = createLensApi(createLensScene<null>(), {
      body: { current: document.createElement('div') },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
      compare,
    });
    expect(api.openCompareMenu).toBeUndefined();
    compare.current = vi.fn();
    api.openCompareMenu?.('l0');
    expect(compare.current).toHaveBeenCalledWith('l0');
  });

  it('offers Token and Contrast only to a host that draws them, and the grid only with a Pixels source', () => {
    const { api } = setup();
    expect(api.readoutAvailable?.('token')).toBe(NO_HOST_READOUT);
    expect(api.readoutAvailable?.('contrast')).toBe(NO_HOST_READOUT);
    expect(api.readoutAvailable?.('grid')).toBe('Pixels unavailable: not provided');
    const drawing = createLensApi(createLensScene<null>(), {
      body: { current: document.createElement('div') },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
      readouts: true,
    });
    expect(drawing.readoutAvailable?.('token')).toBe(true);
  });

  it('latches one Glass lens on, as one undo step, and closes it again', () => {
    const { scene, api } = setup();
    const steps = scene.history.undoDepth();
    api.latchGlass(true);
    api.latchGlass(true);
    const lensId = api.latched();
    expect(lensesOf(scene).map((l) => l.lensId)).toEqual([lensId]);
    expect(settingsOf(scene, lensId ?? '')?.aim).toBe('glass');
    expect(scene.history.undoDepth()).toBe(steps + 1);
    api.latchGlass(false);
    expect(lensesOf(scene)).toHaveLength(0);
    expect(api.latched()).toBeNull();
  });

  it('forgets a latched lens closed some other way, even once a redo brings it back', () => {
    const { scene, api } = setup();
    api.latchGlass(true);
    const lensId = api.latched();
    scene.history.undo();
    expect(api.latched()).toBeNull();
    scene.history.redo();
    expect(lensesOf(scene).map((l) => l.lensId)).toEqual([lensId]);
    expect(api.latched()).toBeNull();
    api.latchGlass(true);
    expect(lensesOf(scene)).toHaveLength(2);
  });

  it('acts on the lens last reported focused, straight away', () => {
    const { api, onFocusLens } = setup();
    const [a, b] = [api.add(), api.add()];
    expect(api.current()).toBe(b);
    // The chrome reports its lens before it triggers, and the action reads it straight away.
    onFocusLens(a);
    expect(api.current()).toBe(a);
    // The overlay reports a selection of nothing, after which the latest lens is acted on.
    onFocusLens(null);
    expect(api.current()).toBe(b);
  });

  it('falls back to the latest lens once the focused one has closed', () => {
    const { scene, api, onFocusLens } = setup();
    const [a, b] = [api.add(), api.add()];
    onFocusLens(b);
    act(() => scene.history.undo());
    expect(lensesOf(scene).map((l) => l.lensId)).toEqual([a]);
    expect(api.current()).toBe(a);
  });

  it('adds no lens past the cap', () => {
    const { scene, api } = setup();
    for (let i = 0; i < MAX_LENSES; i++) api.add();
    expect(api.add()).toBeNull();
    expect(lensesOf(scene)).toHaveLength(MAX_LENSES);
  });
});

describe('a host’s lens API under a scaled lab body', () => {
  /** A 400×300 lab body shown at twice its size, as a zoomed stage or a `scale(2)` ancestor shows it. */
  function scaledBody() {
    const body = document.createElement('div');
    Object.defineProperty(body, 'offsetWidth', { value: 400 });
    Object.defineProperty(body, 'offsetHeight', { value: 300 });
    body.getBoundingClientRect = () => new DOMRect(100, 50, 800, 600);
    return body;
  }

  it('puts a lens where the client point lands on the body, and reads it back there', () => {
    const scene = createLensScene<null>();
    const { result } = renderHook(() => useLensFocus());
    const body = scaledBody();
    const api = createLensApi(scene, {
      body: { current: body },
      pointer: { current: null },
      focus: result.current.focus,
      sources: { current: {} },
    });
    // 20 CSS px in from the body's right edge.
    const lensId = api.add({ x: 860, y: 250 });
    const at = lensId === null ? null : lensClient(scene, lensId, body);
    expect(at?.reticle).toEqual({ x: 860, y: 250 });
    // In the body's own CSS px, which the lens canvas draws in: the reticle 20 in from the right,
    // and the body kept inside the 400.
    const center = (id: string) => {
      const pose = scene.get(asNodeId(id))?.pose;
      return pose && { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 };
    };
    expect(center(`${lensId}:reticle`)).toEqual({ x: 380, y: 100 });
    expect(center(`${lensId}:body`)?.x).toBeLessThanOrEqual(400 - BODY_SIZE / 2);
  });

  it('aims a Follow reticle at the client point', () => {
    const scene = createLensScene<null>();
    const { result } = renderHook(() => useLensFocus());
    const body = scaledBody();
    const api = createLensApi(scene, {
      body: { current: body },
      pointer: { current: null },
      focus: result.current.focus,
      sources: { current: {} },
    });
    const lensId = api.add({ x: 300, y: 250 });
    if (lensId === null) throw new Error('no lens added');
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 500, y: 450 }));
    expect(lensClient(scene, lensId, body)?.reticle).toEqual({ x: 500, y: 450 });
    const reticle = scene.get(asNodeId(`${lensId}:reticle`));
    const pose = reticle && effectivePose(scene, reticle);
    expect(pose && { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 }).toEqual({
      x: 200,
      y: 200,
    });
  });
});

describe('a host’s Follow reticles', () => {
  function twoFollowing() {
    const { scene, api, onFocusLens } = setup();
    const [a, b] = [requireValue(api.add()), requireValue(api.add())];
    act(() => api.apply([...setAimOps(scene, a, 'follow'), ...setAimOps(scene, b, 'follow')]));
    onFocusLens(a);
    act(() => api.follow({ x: 40, y: 40 }));
    onFocusLens(b);
    act(() => api.follow({ x: 90, y: 90 }));
    const held = (lensId: string) => scene.overrides.has(`${lensId}:reticle` as never);
    return { scene, api, a, b, held };
  }

  it('keeps each lens’s held pose when the focus moves to another', () => {
    const { a, b, held } = twoFollowing();
    expect(held(a)).toBe(true);
    expect(held(b)).toBe(true);
  });

  it('lets go of one lens’s hold and leaves the other’s', () => {
    const { api, a, b, held } = twoFollowing();
    act(() => api.unfollow(a));
    expect(held(a)).toBe(false);
    expect(held(b)).toBe(true);
  });

  it('lets go of a lens’s hold when another aim takes it out of Follow', () => {
    const { scene, api, a, b, held } = twoFollowing();
    act(() => api.apply(setAimOps(scene, b, 'glass')));
    expect(held(a)).toBe(true);
    expect(held(b)).toBe(false);
  });

  it('lets go of the holds when an undo takes their lenses out of Follow', () => {
    const { scene, a, b, held } = twoFollowing();
    act(() => scene.history.undo());
    expect(held(a)).toBe(false);
    expect(held(b)).toBe(false);
  });
});

describe('a host’s re-measuring', () => {
  it('looks again when a pane’s camera moves, which writes the trial’s view', () => {
    // A proxy: jsdom lays nothing out, so this asserts the re-measure a zoom or pan triggers, not what the lens then
    // shows. Panning or zooming a pane writes the trial's `view` into its record (labkit's `updateTrialView`).
    const live = { remeasure: vi.fn() } as unknown as Remeasurable;
    const remeasure = live.remeasure as ReturnType<typeof vi.fn>;
    let trials = [{ id: 't1', view: { zoom: 1, pan: { x: 0, y: 0 } } }];
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LabContextProvider value={{ trials, mode: 'light' } as unknown as LabContextValue}>
        {children}
      </LabContextProvider>
    );
    const sources = [live];
    const { rerender } = renderHook(() => useLensRemeasure(sources, null, () => {}), { wrapper });
    const before = remeasure.mock.calls.length;
    trials = [{ id: 't1', view: { zoom: 2, pan: { x: 40, y: 0 } } }];
    rerender();
    expect(remeasure.mock.calls.length).toBe(before + 1);
  });

  it('looks again when a new story’s host stops being pending, which a hit test skips until then', async () => {
    const live = { remeasure: vi.fn() } as unknown as Remeasurable;
    const remeasure = live.remeasure as ReturnType<typeof vi.fn>;
    const body = document.body.appendChild(document.createElement('div'));
    const host = body.appendChild(document.createElement('div'));
    host.setAttribute('data-pending', '');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <LabContextProvider value={{ trials: [], mode: 'light' } as unknown as LabContextValue}>
        {children}
      </LabContextProvider>
    );
    const sources = [live];
    renderHook(() => useLensRemeasure(sources, body, () => {}), { wrapper });
    const before = remeasure.mock.calls.length;
    host.removeAttribute('data-pending');
    await act(async () => {});
    expect(remeasure.mock.calls.length).toBe(before + 1);
    body.remove();
  });
});

describe('a lens API built over a scene that already holds lenses', () => {
  it('mints ids past the lenses already there', () => {
    const { scene, api } = setup();
    const first = api.add();
    const again = createLensApi(scene, {
      body: { current: document.createElement('div') },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    const second = again.add();
    expect(second).not.toBe(first);
    expect(lensesOf(scene).map((l) => l.lensId)).toEqual([first, second]);
  });
});

describe('a Follow hold beside another writer', () => {
  it('publishes its pose even where another writer already holds the reticle there', () => {
    const { scene, api } = setup();
    const lensId = requireValue(api.add());
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    const reticleId = asNodeId(`${lensId}:reticle`);
    const other = scene.overrides.hold();
    act(() => other.set([[reticleId, requireValue(reticleAt(scene, lensId, { x: 40, y: 40 }))]]));
    act(() => api.follow({ x: 40, y: 40 }));
    act(() => other.drop());
    const p = effectivePose(scene, requireValue(scene.get(reticleId)));
    expect({ x: p.x + p.width / 2, y: p.y + p.height / 2 }).toEqual({ x: 40, y: 40 });
  });
});

describe('a Follow reticle while its body is resized', () => {
  it('shows the patch the resized body would show, about the pointer', () => {
    const { scene, api } = setup();
    const lensId = requireValue(api.add());
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 40, y: 40 }));
    const bodyId = asNodeId(`${lensId}:body`);
    const reticleId = asNodeId(`${lensId}:reticle`);
    const body = requireValue(scene.get(bodyId)).pose;
    const wider = { ...body, width: body.width * 1.5 };
    // As a transform drag publishes its frame: the body and whatever its followers preview, in one hold.
    const follower = reticleFollower(scene);
    follower.begin?.();
    const frame = new Map([[bodyId as string, wider]]);
    const drag = scene.overrides.hold();
    act(() =>
      drag.set([
        [bodyId, wider],
        ...follower
          .preview(frame, new Map())
          .map((n) => [asNodeId(n.id), n.pose as RectPose] as const),
      ]),
    );
    const factor = requireValue(settingsOf(scene, lensId)).factor;
    const p = effectivePose(scene, requireValue(scene.get(reticleId)));
    expect(p).toEqual({
      x: 40 - wider.width / factor / 2,
      y: 40 - wider.height / factor / 2,
      width: wider.width / factor,
      height: wider.height / factor,
    });
  });
});

describe('a lens API’s scene subscription', () => {
  it('listens only while a lens is held', () => {
    const scene = createLensScene<null>();
    const unsubscribed = vi.fn();
    const subscribe = scene.subscribe.bind(scene);
    const spy = vi.spyOn(scene, 'subscribe').mockImplementation((fn) => {
      const off = subscribe(fn);
      return () => {
        unsubscribed();
        off();
      };
    });
    const api = createLensApi(scene, {
      body: { current: document.createElement('div') },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    expect(spy).not.toHaveBeenCalled();
    const lensId = requireValue(api.add());
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 40, y: 40 }));
    expect(spy).toHaveBeenCalledTimes(1);
    act(() => api.unfollow(lensId));
    expect(unsubscribed).toHaveBeenCalledTimes(1);
  });
});

describe('a Follow reticle zoomed while its pointer rests', () => {
  it('is held at the new patch, and pins there', () => {
    const { scene, api } = setup();
    const lensId = requireValue(api.add());
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 40, y: 40 }));
    const factor = 8;
    act(() => api.apply(setLensOps(scene, lensId, { factor })));
    const reticle = () =>
      effectivePose(scene, requireValue(scene.get(asNodeId(`${lensId}:reticle`))));
    const want = {
      x: 40 - BODY_SIZE / factor / 2,
      y: 40 - BODY_SIZE / factor / 2,
      width: BODY_SIZE / factor,
      height: BODY_SIZE / factor,
    };
    expect(reticle()).toEqual(want);
    act(() =>
      api.apply([
        ...setAimOps(scene, lensId, 'pinned'),
        ...keepHeldOps(scene, api.heldPose(lensId), 'pin'),
      ]),
    );
    expect(scene.get(asNodeId(`${lensId}:reticle`))?.pose).toEqual(want);
  });
});

describe('a lens API whose scene is in a host container’s px', () => {
  /** A 400×300 lab body sitting 200, 100 into a 1000×800 host container, both unscaled. */
  function boxed(left: number, top: number, width: number, height: number) {
    const el = document.createElement('div');
    Object.defineProperty(el, 'offsetWidth', { value: width });
    Object.defineProperty(el, 'offsetHeight', { value: height });
    el.getBoundingClientRect = () => new DOMRect(left, top, width, height);
    return el;
  }

  it('places and follows lenses in the container’s px, and keeps a new body inside the lab body', () => {
    const scene = createLensScene<null>();
    const body = boxed(210, 110, 400, 300);
    const frame = boxed(10, 10, 1000, 800);
    const api = createLensApi(scene, {
      body: { current: body },
      frame: { current: frame },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    const lensId = requireValue(api.add({ x: 300, y: 250 }));
    const center = (id: string) => {
      const n = requireValue(scene.get(asNodeId(id)));
      const p = effectivePose(scene, n);
      return { x: p.x + p.width / 2, y: p.y + p.height / 2 };
    };
    expect(center(`${lensId}:reticle`)).toEqual({ x: 290, y: 240 });
    expect(lensClient(scene, lensId, frame)?.reticle).toEqual({ x: 300, y: 250 });
    const b = center(`${lensId}:body`);
    expect(b.x).toBeGreaterThanOrEqual(200 + BODY_SIZE / 2);
    expect(b.x).toBeLessThanOrEqual(600 - BODY_SIZE / 2);
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 400, y: 300 }));
    expect(center(`${lensId}:reticle`)).toEqual({ x: 390, y: 290 });
  });

  it('centers a new body on a lab body smaller than the lens body', () => {
    const scene = createLensScene<null>();
    const body = boxed(210, 110, 100, 60);
    const frame = boxed(10, 10, 1000, 800);
    const api = createLensApi(scene, {
      body: { current: body },
      frame: { current: frame },
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    const lensId = requireValue(api.add({ x: 230, y: 130 }));
    const p = effectivePose(scene, requireValue(scene.get(asNodeId(`${lensId}:body`))));
    expect({ x: p.x + p.width / 2, y: p.y + p.height / 2 }).toEqual({ x: 250, y: 130 });
  });

  it('places, follows and reports lenses through the camera they are drawn by', () => {
    const scene = createLensScene<null>();
    const body = boxed(210, 110, 400, 300);
    const frame = boxed(10, 10, 1000, 800);
    const view = { x: 50, y: 50, scale: { x: 2, y: 2 } };
    const attachment = { view: () => view, subscribe: () => () => {} };
    const api = createLensApi(scene, {
      body: { current: body },
      frame: { current: frame },
      attachment,
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    const lensId = requireValue(api.add({ x: 300, y: 250 }));
    const center = (id: string) => {
      const n = requireValue(scene.get(asNodeId(id)));
      const p = effectivePose(scene, n);
      return { x: p.x + p.width / 2, y: p.y + p.height / 2 };
    };
    expect(center(`${lensId}:reticle`)).toEqual({ x: 195, y: 170 });
    expect(lensClient(scene, lensId, frame, attachment)?.reticle).toEqual({ x: 300, y: 250 });
    const b = center(`${lensId}:body`);
    expect(b.x).toBeGreaterThanOrEqual(150 + BODY_SIZE / 2);
    expect(b.x).toBeLessThanOrEqual(350 - BODY_SIZE / 2);
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 400, y: 300 }));
    expect(center(`${lensId}:reticle`)).toEqual({ x: 245, y: 195 });
  });

  it('keeps a Follow reticle under a still pointer when the camera moves', () => {
    const scene = createLensScene<null>();
    const frame = boxed(10, 10, 1000, 800);
    let view = { x: 50, y: 50, scale: { x: 2, y: 2 } };
    const listeners = new Set<() => void>();
    const attachment = {
      view: () => view,
      subscribe: (fn: () => void) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    };
    const api = createLensApi(scene, {
      body: { current: frame },
      attachment,
      pointer: { current: null },
      focus: { current: null },
      sources: { current: {} },
    });
    const lensId = requireValue(api.add({ x: 300, y: 250 }));
    act(() => api.apply(setAimOps(scene, lensId, 'follow')));
    act(() => api.follow({ x: 400, y: 300 }));
    view = { x: 0, y: 0, scale: { x: 4, y: 4 } };
    act(() => {
      for (const fn of listeners) fn();
    });
    expect(lensClient(scene, lensId, frame, attachment)?.reticle).toEqual({ x: 400, y: 300 });
    act(() => api.unfollow(lensId));
    expect(listeners.size).toBe(0);
  });
});

it('releasing Glass exposes a resize updated beneath the hold', () => {
  const { scene, api } = setup();
  api.latchGlass(true);
  const lensId = requireValue(api.latched());
  const id = asNodeId(`${lensId}:body`);
  const body = requireValue(scene.get(id));
  const drag = scene.overrides.hold();
  drag.set([[id, { ...body.pose, width: 200 }]]);
  api.follow({ x: 40, y: 40 }, lensId);
  const wider = { ...body.pose, width: 300 };
  drag.set([[id, wider]]);
  api.unfollow(lensId);
  expect(effectivePose(scene, body)).toEqual(wider);
  drag.drop();
  expect(scene.overrides.has(id)).toBe(false);
});

it('keeps a latched Glass lens aligned with a still pointer as the frame scrolls', () => {
  const { api, scene, body } = setup();
  let top = 0;
  vi.spyOn(body, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, top, 600, 500));
  api.latchGlass(true);
  const lensId = requireValue(api.latched());
  try {
    api.follow({ x: 100, y: 150 }, lensId);
    top = -50;
    window.dispatchEvent(new Event('scroll'));
    expect(lensClient(scene, lensId, body)?.reticle).toEqual({ x: 100, y: 150 });
  } finally {
    api.dispose();
  }
});

it.each([false, true])(
  'keeps the Follow point live during zoom (hold starts after zoom: %s)',
  (late) => {
    const { api, scene } = setup();
    const lens = requireValue(api.add());
    api.apply(setAimOps(scene, lens, 'follow'));
    const zoom = createZoomWrites(scene, lens);
    if (!late) api.follow({ x: 100, y: 100 }, lens);
    zoom.write(8);
    if (late) api.follow({ x: 100, y: 100 }, lens);
    zoom.write(10);
    api.follow({ x: 130, y: 140 }, lens);
    const { x, y, width, height } = effectivePose(
      scene,
      requireValue(scene.get(asNodeId(`${lens}:reticle`))),
    );
    expect({ x: x + width / 2, y: y + height / 2 }).toEqual({ x: 130, y: 140 });
    zoom.cancel();
    api.dispose();
  },
);

it('restores the Glass body size after a canceled resize preview and commits only its center', () => {
  const { api, scene } = setup();
  const lens = requireValue(api.add());
  api.apply(setAimOps(scene, lens, 'glass'));
  const body = asNodeId(`${lens}:body`);
  const stored = requireValue(scene.get(body)).pose;
  api.follow({ x: 100, y: 100 }, lens);
  const resize = scene.overrides.hold();
  resize.set([[body, { ...stored, width: stored.width + 40 }]]);
  resize.drop();
  expect(effectivePose(scene, requireValue(scene.get(body))).width).toBe(stored.width);
  api.apply(keepHeldOps(scene, api.heldPose(lens), 'move lens'));
  expect(requireValue(scene.get(body)).pose.width).toBe(stored.width);
  api.dispose();
});
