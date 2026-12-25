import { act, fireEvent, render } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { expect, it } from 'vitest';
import { createScene, type Paint } from '@weasel-js/core';
import { BoxColorSlider } from './BoxColorSlider';
import { ID, STOAT_SCENE } from './document';
import type { StoatData } from './drawBox';
import { BOX_COLORS, addBox } from './edits';
import type { StoatLayer } from './Stoat';

/** Stoat's first document, as the app's `useScene` opens it. */
const createFirstScene = () => createScene<StoatData, StoatLayer>(STOAT_SCENE);
type StoatScene = ReturnType<typeof createFirstScene>;

const GRADIENT: Paint = {
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
  stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }],
};

const fillOf = (scene: StoatScene) => {
  const data = scene.get(ID.start)?.data;
  return data?.role === 'box' ? data.fill.paint : undefined;
};
const entries = (scene: StoatScene) => scene.history.entries().undo.map((entry) => entry.label);

/** Stoat's first document with Start filled with `paint`, and one entry undone. */
function sceneWith(paint: Paint) {
  const scene = createFirstScene();
  const data = scene.get(ID.start)!.data;
  if (data?.role !== 'box') throw new Error('Start is a box');
  scene.untracked(() => scene.update(ID.start, { data: { ...data, fill: { paint } } }));
  addBox(scene);
  scene.undo();
  return scene;
}

/** The slider for Start, redrawn as the scene changes. */
function Host({ scene }: { scene: StoatScene }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion);
  return <BoxColorSlider scene={scene} id={ID.start} />;
}

/** That slider, its track 200px wide. */
function mount(scene: StoatScene) {
  const view = render(<Host scene={scene} />);
  const thumb = () => view.container.querySelector<HTMLElement>('[role="slider"]')!;
  thumb().parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 200, 24);
  const at = (clientX: number) => ({ clientX, clientY: 12, pointerId: 1 });
  return {
    thumb,
    drag: (from: number, to: number) => {
      fireEvent.pointerDown(thumb(), { ...at(from), button: 0 });
      fireEvent.pointerMove(document, at(to));
    },
    release: (x: number) => fireEvent.pointerUp(document, at(x)),
    cancel: () => fireEvent.pointerCancel(document, at(0)),
  };
}

it.each([['a gradient', GRADIENT], ['a color outside the palette', { color: '#123456' }]] as [string, Paint][])(
  'names %s as outside the palette, and a canceled drag keeps it and the redo branch', (_, paint) => {
    const scene = sceneWith(paint);
    const slider = mount(scene);
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe('A fill outside the palette');
    const before = entries(scene);
    slider.drag(0, 200);
    expect(scene.overrides.has(ID.start)).toBe(true);
    slider.cancel();
    expect(scene.overrides.has(ID.start)).toBe(false);
    expect(fillOf(scene)).toEqual(paint);
    expect(entries(scene)).toEqual(before);
    expect(scene.canRedo()).toBe(true);

    slider.drag(0, 200);
    slider.release(200);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS.at(-1) });
    expect(entries(scene)).toEqual([...before, 'Color']);
    act(() => scene.undo());
    expect(fillOf(scene)).toEqual(paint);
  },
);

it('is disabled, and says why, while Start is locked or in a document without it', () => {
  const scene = sceneWith({ color: BOX_COLORS[2] });
  const { thumb } = mount(scene);
  const held = () => thumb().getAttribute('aria-disabled') === 'true' || thumb().hasAttribute('data-disabled');
  expect(held()).toBe(false);
  act(() => scene.setLocked(ID.start, true));
  expect(held()).toBe(true);
  act(() => scene.setLocked(ID.start, false));
  expect(held()).toBe(false);
  act(() => { scene.remove(ID.start); });
  expect(held()).toBe(true);
  act(() => scene.undo());
  expect(held()).toBe(false);
  const without = createFirstScene();
  without.remove(ID.start);
  act(() => scene.loadState(without.toJSON()));
  expect(held()).toBe(true);
});

it('records nothing from a drag Start is locked under', () => {
  const scene = sceneWith({ color: BOX_COLORS[0] });
  const slider = mount(scene);
  slider.drag(0, 80);
  act(() => scene.setLocked(ID.start, true));
  const before = entries(scene);
  slider.release(80);
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
  expect(entries(scene)).toEqual(before);
  expect(scene.overrides.has(ID.start)).toBe(false);
});

it('puts the first swatch on an off-palette fill directly, by key, as one entry', () => {
  const scene = sceneWith({ color: '#123456' });
  const slider = mount(scene);
  const before = entries(scene);
  fireEvent.keyDown(slider.thumb(), { key: 'ArrowRight' });
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
  expect(entries(scene)).toEqual([...before, 'Color']);
});
