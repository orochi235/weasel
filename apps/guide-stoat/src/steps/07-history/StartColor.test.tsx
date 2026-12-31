import { useSyncExternalStore } from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import type { Paint } from '@weasel-js/paint';
import type { StoatData, StoatLayer } from '../05-tree/model';
import { BOX_COLORS } from './edits';
import { StartColor } from './StartColor';
import { Stoat } from './Stoat';

const START = asNodeId('start');
const WORK = asNodeId('work');
const GRADIENT: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }] };

function sceneWith(paint: Paint, historyLimit?: number) {
  const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }], historyLimit });
  for (const id of [START, WORK]) {
    scene.add({
      id, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
      data: { role: 'box', fill: { paint }, stroke: { paint: { color: '#000' }, width: 1 } },
    });
  }
  scene.history.clear();
  return scene;
}

type StoatScene = ReturnType<typeof sceneWith>;
const fillOf = (scene: StoatScene) => {
  const data = scene.get(START)!.data;
  return data.role === 'box' ? data.fill.paint : undefined;
};
const ids = (scene: StoatScene) => {
  const { undo, redo } = scene.history.entries();
  return { undo: undo.map((e) => e.id), redo: redo.map((e) => e.id) };
};
const previewed = (scene: StoatScene) => {
  const data = scene.overrides.read(START)?.data?.(scene.get(START)!.data);
  return data?.role === 'box' ? data.fill.paint : undefined;
};

/** The slider, rendered again on each change to the scene, as Stoat renders it. */
function Live({ scene }: { scene: StoatScene }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion);
  return <StartColor scene={scene} id={START} />;
}

/** The slider, its track 210px wide: a stop every 42px over a palette fill (0 to 5), every 35px over any other (-1 to 5). */
function mount(scene: StoatScene) {
  const r = render(<Live scene={scene} />);
  const thumb = () => r.container.querySelector<HTMLElement>('[role="slider"]')!;
  thumb().parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 210, 24);
  return {
    thumb,
    drag: (from: number, to: number) => {
      fireEvent.pointerDown(thumb(), { clientX: from, clientY: 12, pointerId: 1, button: 0 });
      fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
    },
    move: (to: number) => fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 }),
    release: (x: number) => fireEvent.pointerUp(document, { clientX: x, clientY: 12, pointerId: 1 }),
    escape: () => fireEvent.keyDown(thumb(), { key: 'Escape' }),
  };
}

describe('StartColor', () => {
  it('previews a drag without touching history, and a cancel keeps the redo branch', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] });
    scene.batch('Lock backdrop', () => scene.setLayerLocked('backdrop', true));
    scene.undo();
    const before = ids(scene);
    const slider = mount(scene);
    slider.drag(0, 84);
    expect(previewed(scene)).toEqual({ color: BOX_COLORS[2] });
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
    expect(ids(scene)).toEqual(before);
    slider.escape();
    expect(scene.overrides.has(START)).toBe(false);
    expect(ids(scene)).toEqual(before);
    expect(scene.canRedo()).toBe(true);
  });

  it('leaves a full history whole through a canceled drag', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] }, 20);
    for (let i = 0; i < 20; i++) scene.batch(`Lock ${i}`, () => scene.setLayerLocked('backdrop', i % 2 === 0));
    const before = ids(scene);
    expect(before.undo).toHaveLength(20);
    const slider = mount(scene);
    slider.drag(0, 160);
    slider.escape();
    expect(ids(scene)).toEqual(before);
  });

  it('records one Color entry for a drag over several colors', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] });
    const slider = mount(scene);
    slider.drag(0, 84);
    slider.move(126);
    slider.release(126);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[3] });
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Color']);
    expect(scene.overrides.has(START)).toBe(false);
  });

  it('drops the preview when Start is locked partway through, keeping the lock and the stored fill', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] });
    const slider = mount(scene);
    slider.drag(0, 84);
    act(() => scene.batch('Lock', () => scene.setLocked(START, true)));
    expect(scene.overrides.has(START)).toBe(false);
    slider.release(84);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
    expect(scene.isLocked(START)).toBe(true);
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Lock']);
  });

  it('keeps a selection made mid-drag through a cancel', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] });
    scene.setSelection([START]);
    const slider = mount(scene);
    slider.drag(0, 84);
    act(() => scene.setSelection([WORK]));
    slider.escape();
    expect(scene.getSelection()).toEqual([WORK]);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
  });

  it('shows the stored gradient again when a drag comes back onto the stop below the palette', () => {
    const scene = sceneWith(GRADIENT);
    const slider = mount(scene);
    slider.drag(0, 140);
    expect(previewed(scene)).toEqual({ color: BOX_COLORS[3] });
    slider.move(0);
    expect(scene.overrides.has(START)).toBe(false);
    expect(slider.thumb()).toHaveAttribute('aria-valuemin', '-1');
    slider.release(0);
    expect(fillOf(scene)).toEqual(GRADIENT);
    expect(scene.history.entries().undo).toEqual([]);
  });

  it('says the color a drag shows, and the stored one again after a cancel', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] });
    const slider = mount(scene);
    slider.drag(0, 84);
    expect(slider.thumb()).toHaveAttribute('aria-valuenow', '2');
    expect(slider.thumb()).toHaveAttribute('aria-valuetext', BOX_COLORS[2]);
    slider.move(0);
    expect(slider.thumb()).toHaveAttribute('aria-valuetext', BOX_COLORS[0]);
    slider.escape();
    expect(slider.thumb()).toHaveAttribute('aria-valuetext', BOX_COLORS[0]);
  });

  it('drops its preview when unmounted mid-drag', () => {
    const scene = sceneWith({ color: BOX_COLORS[0] });
    const r = render(<Live scene={scene} />);
    const thumb = r.container.querySelector<HTMLElement>('[role="slider"]')!;
    thumb.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 210, 24);
    fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 84, clientY: 12, pointerId: 1 });
    expect(scene.overrides.has(START)).toBe(true);
    r.unmount();
    expect(scene.overrides.has(START)).toBe(false);
  });
});

describe('StartColor in Stoat', () => {
  it('says a gradient is outside the palette, and steps from it to the first color', () => {
    render(<Stoat />);
    const thumb = screen.getByRole('slider', { name: /Start's color/ });
    fireEvent.click(screen.getByRole('button', { name: 'Recolor' }));
    expect(thumb).toHaveAttribute('aria-valuenow', '-1');
    expect(thumb).toHaveAttribute('aria-valuetext', 'Outside the palette');
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(thumb).toHaveAttribute('aria-valuetext', '#9ecae1');
    const history = within(screen.getByRole('listbox', { name: 'History' })).getAllByRole('option').map((row) => row.textContent);
    expect(history).toEqual(['Earliest retained state', 'Recolor', 'Color']);
  });
});
