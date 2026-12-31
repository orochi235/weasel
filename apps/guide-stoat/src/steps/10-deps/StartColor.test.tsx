import { useSyncExternalStore } from 'react';
import { expect, it } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import type { Paint } from '@weasel-js/paint';
import type { StoatData, StoatLayer } from '../09-actions/model';
import { BOX_COLORS } from './edits';
import { StartColor } from './StartColor';

const START = asNodeId('start');
const GRADIENT: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }] };

function sceneWith(fill: Extract<StoatData, { role: 'box' }>['fill']) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({
    id: START, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill, stroke: { paint: { color: '#000' }, width: 1 } },
  });
  scene.history.clear();
  return scene;
}

type StoatScene = ReturnType<typeof sceneWith>;
const fillOf = (scene: StoatScene) => {
  const data = scene.get(START)!.data;
  return data.role === 'box' ? data.fill.paint : undefined;
};
const history = (scene: StoatScene) => {
  const { undo, redo } = scene.history.entries();
  return { undo: undo.map((e) => e.label), redo: redo.map((e) => e.label) };
};

/** The slider, rendered again on each change to the scene, as Stoat renders it. */
function Live({ scene }: { scene: StoatScene }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion);
  return <StartColor scene={scene} id={START} />;
}

/** The slider, its track 200px wide, so each of the six swatches sits 40px past the one before. */
function mount(scene: StoatScene) {
  const r = render(<Live scene={scene} />);
  const thumb = () => r.container.querySelector<HTMLElement>('[role="slider"]')!;
  const rect = { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24, toJSON: () => ({}) };
  thumb().parentElement!.getBoundingClientRect = () => rect;
  return {
    thumb,
    drag: (from: number, to: number) => {
      fireEvent.pointerDown(thumb(), { clientX: from, clientY: 12, pointerId: 1, button: 0 });
      fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
    },
    release: (x: number) => fireEvent.pointerUp(document, { clientX: x, clientY: 12, pointerId: 1 }),
    escape: () => fireEvent.keyDown(thumb(), { key: 'Escape' }),
  };
}

it('keeps the redo branch through a canceled drag', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  scene.batch('Lock backdrop', () => scene.setLayerLocked('backdrop', true));
  scene.undo();
  const slider = mount(scene);
  slider.drag(0, 80);
  slider.escape();
  expect(history(scene)).toEqual({ undo: [], redo: ['Lock backdrop'] });
  scene.redo();
  expect(scene.layers.find((l) => l.id === 'backdrop')?.locked).toBe(true);
});

it('puts back the stored fill when a drag is canceled after another command, and keeps that command', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  const slider = mount(scene);
  slider.drag(0, 40);
  act(() => scene.batch('Lock backdrop', () => scene.setLayerLocked('backdrop', true)));
  slider.drag(0, 40);
  slider.escape();
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
  expect(scene.overrides.has(START)).toBe(false);
  expect(history(scene).undo).toEqual(['Lock backdrop']);
});

it('records one Color entry for a committed drag', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  const slider = mount(scene);
  slider.drag(0, 40);
  fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
  slider.release(120);
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[3] });
  expect(history(scene).undo).toEqual(['Color']);
});

it('puts the first swatch on an off-palette fill directly, by key', () => {
  const scene = sceneWith({ paint: GRADIENT });
  fireEvent.keyDown(mount(scene).thumb(), { key: 'ArrowRight' });
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
});

it('puts the first swatch on an off-palette fill directly, by pointer', () => {
  const scene = sceneWith({ paint: GRADIENT });
  const slider = mount(scene);
  // Stops -1 to 5 over 200px: the first swatch is a sixth of the way along.
  slider.drag(0, 200 / 6);
  slider.release(200 / 6);
  expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
});

it('keeps its scale while a drag previews a palette color over an off-palette fill, and a cancel restores the fill', () => {
  const scene = sceneWith({ paint: GRADIENT });
  scene.batch('Lock backdrop', () => scene.setLayerLocked('backdrop', true));
  scene.undo();
  const slider = mount(scene);
  expect(slider.thumb().getAttribute('aria-valuemin')).toBe('-1');
  slider.drag(0, 100);
  expect(scene.overrides.has(START)).toBe(true);
  expect(slider.thumb().getAttribute('aria-valuemin')).toBe('-1');
  slider.escape();
  expect(fillOf(scene)).toEqual(GRADIENT);
  expect(history(scene)).toEqual({ undo: [], redo: ['Lock backdrop'] });
});

it('shows the stored fill again when a drag comes back onto the stop below the palette', () => {
  const scene = sceneWith({ paint: GRADIENT });
  const slider = mount(scene);
  // Stops -1 to 5 over 200px: the fourth color is two thirds of the way along, the stop below the palette at 0.
  slider.drag(0, 400 / 3);
  expect(scene.overrides.has(START)).toBe(true);
  fireEvent.pointerMove(document, { clientX: 0, clientY: 12, pointerId: 1 });
  expect(scene.overrides.has(START)).toBe(false);
  slider.release(0);
  expect(fillOf(scene)).toEqual(GRADIENT);
  expect(history(scene).undo).toEqual([]);
});

it('says the swatch a drag shows, and the stored one again after a cancel', () => {
  const scene = sceneWith({ paint: { color: BOX_COLORS[0] } });
  const slider = mount(scene);
  slider.drag(0, 80);
  expect(slider.thumb()).toHaveAttribute('aria-valuenow', '2');
  expect(slider.thumb()).toHaveAttribute('aria-valuetext', BOX_COLORS[2]);
  slider.escape();
  expect(slider.thumb()).toHaveAttribute('aria-valuetext', BOX_COLORS[0]);
});
