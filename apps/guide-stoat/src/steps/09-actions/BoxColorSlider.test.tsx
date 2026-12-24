import { useSyncExternalStore } from 'react';
import { expect, it } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { asNodeId, createScene, type Paint, type RectPose } from '@weasel-js/core';
import { BoxColorSlider, boxColorOf } from './BoxColorSlider';
import type { StoatData } from './drawBox';
import { BOX_COLORS } from './edits';
import type { StoatLayer } from './Stoat';

const START = asNodeId('start');
const GRADIENT: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }] };

function sceneWith(fill: Extract<StoatData, { role: 'box' }>['fill'], historyLimit?: number) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }], historyLimit });
  scene.add({
    id: START, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill, stroke: { paint: { color: '#000' }, width: 1 } },
  });
  return scene;
}

const fillOf = (scene: ReturnType<typeof sceneWith>) => {
  const data = scene.get(START)!.data;
  return data.role === 'box' ? data.fill.paint : undefined;
};
const labels = (scene: ReturnType<typeof sceneWith>) => {
  const { undo, redo } = scene.history.entries();
  return { undo: undo.map((e) => e.id), redo: redo.map((e) => e.id) };
};

/** The slider, rendered again on each change to the scene, as Stoat renders it. */
function Live({ scene }: { scene: ReturnType<typeof sceneWith> }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion);
  return <BoxColorSlider scene={scene} id={START} />;
}

/** The slider, its track 200px wide, so each of the six swatches sits 40px past the one before. */
function mount(scene: ReturnType<typeof sceneWith>) {
  const r = render(<Live scene={scene} />);
  const thumb = () => r.container.querySelector<HTMLElement>('[role="slider"]')!;
  const rect = { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24, toJSON: () => ({}) };
  thumb().parentElement!.getBoundingClientRect = () => rect;
  const drag = (from: number, to: number) => {
    fireEvent.pointerDown(thumb(), { clientX: from, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
  };
  return {
    thumb, drag,
    release: (x: number) => fireEvent.pointerUp(document, { clientX: x, clientY: 12, pointerId: 1 }),
    escape: () => fireEvent.keyDown(thumb(), { key: 'Escape' }),
  };
}

it('names a fill outside the palette as such, below the first swatch', () => {
  expect(boxColorOf(sceneWith({ paint: GRADIENT }), START)).toEqual({ value: -1, valueText: 'A fill outside the palette' });
});

it('holds the slider while the box or its layer is locked, and once it is gone', () => {
  const scene = sceneWith({ paint: { color: '#fcbba1' } });
  expect(boxColorOf(scene, START)).toEqual({ value: 2, valueText: '#fcbba1' });
  scene.setLayerLocked('boxes', true);
  expect(boxColorOf(scene, START).held).toBe('The box is locked');
  scene.setLayerLocked('boxes', false);
  scene.remove(START);
  expect(boxColorOf(scene, START).held).toBe('The box is gone');
});

it('previews a drag without touching history, and a cancel keeps the redo branch', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  scene.batch('Lock', () => scene.setLayerLocked('backdrop', true));
  scene.undo();
  const before = labels(scene);
  const slider = mount(scene);
  slider.drag(0, 80);
  expect(scene.overrides.read(START)?.data?.(scene.get(START)!.data)).toMatchObject({ fill: { paint: { color: BOX_COLORS[2] } } });
  expect(labels(scene)).toEqual(before);
  slider.escape();
  expect(scene.overrides.has(START)).toBe(false);
  expect(labels(scene)).toEqual(before);
  expect(scene.canRedo()).toBe(true);
});

it('leaves a full history whole through a canceled drag', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } }, 20);
  for (let i = 0; i < 20; i++) scene.batch(`Lock ${i}`, () => scene.setLayerLocked('backdrop', i % 2 === 0));
  const before = labels(scene);
  const slider = mount(scene);
  slider.drag(0, 120);
  slider.escape();
  expect(labels(scene)).toEqual(before);
});

it('keeps an edit made mid-drag through a cancel, and records the drag beside it on release', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  const slider = mount(scene);
  slider.drag(0, 80);
  act(() => scene.batch('Lock backdrop', () => scene.setLayerLocked('backdrop', true)));
  slider.escape();
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
  expect(scene.layers.find((l) => l.id === 'backdrop')?.locked).toBe(true);

  slider.drag(0, 80);
  act(() => scene.batch('Unlock backdrop', () => scene.setLayerLocked('backdrop', false)));
  slider.release(80);
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[2] });
  expect(scene.history.entries().undo.map((e) => e.label).slice(-3)).toEqual(['Lock backdrop', 'Unlock backdrop', 'Color']);
  expect(scene.overrides.has(START)).toBe(false);
});

it('puts the first swatch on an off-palette fill directly, by key', () => {
  const scene = sceneWith({ paint: GRADIENT });
  const slider = mount(scene);
  fireEvent.keyDown(slider.thumb(), { key: 'ArrowRight' });
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
});

it('gives up the drag when the box is locked under it, keeping the lock', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  scene.history.clear();
  const slider = mount(scene);
  slider.drag(0, 80);
  expect(scene.overrides.has(START)).toBe(true);
  act(() => scene.batch('Lock', () => scene.setLocked(START, true)));
  expect(scene.overrides.has(START)).toBe(false);
  slider.release(80);
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
  expect(scene.isLocked(START)).toBe(true);
  expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Lock']);
});

it('records one Color entry for a drag over several swatches', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  scene.history.clear();
  const slider = mount(scene);
  slider.drag(0, 80);
  fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
  slider.release(120);
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[3] });
  expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Color']);
});
