import { useSyncExternalStore } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { asNodeId, createScene, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Paint } from '@weasel-js/paint';
import { describe, expect, it } from 'vitest';

/** A scene, whatever its nodes hold. */
type AnyScene = Scene<unknown, string>;

/** A step's color slider, and what it reads from a box. Each step's is typed to that step's own node data. */
interface StepSlider {
  BoxColorSlider(props: { scene: AnyScene; id: NodeId }): React.ReactNode;
  boxColorOf(scene: AnyScene, id: NodeId): { value: number; valueText: string; held?: string };
}
const SLIDERS = Object.entries(import.meta.glob<StepSlider>('./*/BoxColorSlider.tsx', { eager: true }))
  .map(([path, slider]): [string, StepSlider] => [path.split('/')[1]!, slider]);

/** The palette every step's slider steps through. */
const BOX_COLORS = ['#9ecae1', '#bcbddc', '#fcbba1', '#fdd0a2', '#ffeda0', '#c7e9c0'];
const START = asNodeId('start');
const GRADIENT: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [{ offset: 0, color: '#9ecae1' }, { offset: 1, color: '#fd8d3c' }] };

const emptyScene = (historyLimit?: number) => createScene<unknown, string, RectPose>({
  systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }], historyLimit,
});

function sceneWith(paint: Paint, historyLimit?: number): AnyScene {
  const scene = emptyScene(historyLimit);
  scene.add({
    id: START, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint }, stroke: { paint: { color: '#000' }, width: 1 } },
  });
  return scene;
}

const fillOf = (scene: AnyScene) => (scene.get(START)!.data as { fill: { paint: Paint } }).fill.paint;
const labels = (scene: AnyScene) => {
  const { undo, redo } = scene.history.entries();
  return { undo: undo.map((e) => e.id), redo: redo.map((e) => e.id) };
};

describe.each(SLIDERS)('%s', (_step, { BoxColorSlider, boxColorOf }) => {
  /** The slider, rendered again on each change to the scene, as Stoat renders it. */
  function Live({ scene }: { scene: AnyScene }) {
    useSyncExternalStore(scene.subscribe, scene.getVersion);
    return <BoxColorSlider scene={scene} id={START} />;
  }

  /** The slider, its track 200px wide, so each of the six swatches sits 40px past the one before. */
  function mount(scene: AnyScene) {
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
      cancel: () => fireEvent.pointerCancel(document, { clientX: 0, clientY: 12, pointerId: 1 }),
    };
  }

  it('names a fill outside the palette as such, below the first swatch', () => {
    expect(boxColorOf(sceneWith(GRADIENT), START)).toEqual({ value: -1, valueText: 'A fill outside the palette' });
  });

  it('holds the slider while the box or its layer is locked, and once it is gone', () => {
    const scene = sceneWith({ color: '#fcbba1' });
    expect(boxColorOf(scene, START)).toEqual({ value: 2, valueText: '#fcbba1' });
    scene.setLayerLocked('boxes', true);
    expect(boxColorOf(scene, START).held).toBe('The box is locked');
    scene.setLayerLocked('boxes', false);
    scene.remove(START);
    expect(boxColorOf(scene, START).held).toBe('The box is gone');
  });

  it('previews a drag without touching history, and a cancel keeps the redo branch', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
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

  it('announces the swatch a drag previews, and the stored one again once the drag is canceled', () => {
    const slider = mount(sceneWith({ color: BOX_COLORS[0]! }));
    slider.drag(0, 80);
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(BOX_COLORS[2]);
    slider.escape();
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(BOX_COLORS[0]);
  });

  it("keeps a faded fill's opacity through a color step, and says it beside the swatch", () => {
    const scene = sceneWith({ color: BOX_COLORS[0]!, opacity: 0.5 });
    const slider = mount(scene);
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(`${BOX_COLORS[0]} at 50% opacity`);
    fireEvent.keyDown(slider.thumb(), { key: 'ArrowRight' });
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[1], opacity: 0.5 });
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(`${BOX_COLORS[1]} at 50% opacity`);
  });

  it('leaves a full history whole through a canceled drag', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! }, 20);
    for (let i = 0; i < 20; i++) scene.batch(`Lock ${i}`, () => scene.setLayerLocked('backdrop', i % 2 === 0));
    const before = labels(scene);
    const slider = mount(scene);
    slider.drag(0, 120);
    slider.escape();
    expect(labels(scene)).toEqual(before);
  });

  it('keeps an edit made mid-drag through a cancel, and records the drag beside it on release', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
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

  it('puts the first swatch on an off-palette fill directly, by key, as one entry', () => {
    const scene = sceneWith(GRADIENT);
    scene.history.clear();
    const slider = mount(scene);
    fireEvent.keyDown(slider.thumb(), { key: 'ArrowRight' });
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[0] });
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Color']);
  });

  it('gives up the drag when the box is locked under it, keeping the lock', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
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

  it('says the swatch a drag is on, not the stored one, through the drag and after it', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
    const slider = mount(scene);
    const spoken = () => slider.thumb().getAttribute('aria-valuetext');
    expect(spoken()).toBe(BOX_COLORS[0]);
    slider.drag(0, 80);
    expect(spoken()).toBe(BOX_COLORS[2]);
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
    expect(spoken()).toBe(BOX_COLORS[3]);
    slider.escape();
    expect(spoken()).toBe(BOX_COLORS[0]);
    slider.drag(0, 80);
    slider.release(80);
    expect(spoken()).toBe(BOX_COLORS[2]);
  });

  it('records one Color entry for a drag over several swatches', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
    scene.history.clear();
    const slider = mount(scene);
    slider.drag(0, 80);
    fireEvent.pointerMove(document, { clientX: 120, clientY: 12, pointerId: 1 });
    slider.release(120);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[3] });
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Color']);
  });

  it.each<[string, Paint]>([['a gradient', GRADIENT], ['another color', { color: '#123456' }]])('keeps %s through a canceled drag, and undoes to it', (_, paint) => {
    const scene = sceneWith(paint);
    const slider = mount(scene);
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe('A fill outside the palette');
    for (const giveUp of [slider.escape, slider.cancel]) {
      slider.drag(0, 200);
      expect(scene.overrides.has(START)).toBe(true);
      giveUp();
      expect(scene.overrides.has(START)).toBe(false);
      expect(fillOf(scene)).toEqual(paint);
    }
    slider.drag(0, 200);
    slider.release(200);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS.at(-1) });
    act(() => { scene.undo(); });
    expect(fillOf(scene)).toEqual(paint);
  });

  it('is disabled while the box is locked, deleted, or in a document without it', () => {
    const scene = sceneWith({ color: BOX_COLORS[2]! });
    const { thumb } = mount(scene);
    const held = () => thumb().getAttribute('aria-disabled') === 'true' || thumb().hasAttribute('data-disabled');
    expect(held()).toBe(false);
    act(() => scene.setLocked(START, true));
    expect(held()).toBe(true);
    act(() => scene.setLocked(START, false));
    expect(held()).toBe(false);
    act(() => { scene.remove(START); });
    expect(held()).toBe(true);
    act(() => { scene.undo(); });
    expect(held()).toBe(false);
    act(() => scene.loadState(emptyScene().toJSON()));
    expect(held()).toBe(true);
  });
});

/** The steps whose slider shows the swatch a drag previews, keeps a fill's opacity, and belongs to one incarnation
 *  of its box. */
const CURRENT = new Set(['27-clipboard', '36-large', '40-export', '46-chart', '47-diagram']);

describe.each(SLIDERS.filter(([step]) => CURRENT.has(step)))('%s', (_step, { BoxColorSlider }) => {
  function Live({ scene }: { scene: AnyScene }) {
    useSyncExternalStore(scene.subscribe, scene.getVersion);
    return <BoxColorSlider scene={scene} id={START} />;
  }

  function mount(scene: AnyScene) {
    const r = render(<Live scene={scene} />);
    const thumb = () => r.container.querySelector<HTMLElement>('[role="slider"]')!;
    const rect = { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24, toJSON: () => ({}) };
    const track = () => { thumb().parentElement!.getBoundingClientRect = () => rect; };
    track();
    return {
      thumb,
      drag: (from: number, to: number) => {
        track();
        fireEvent.pointerDown(thumb(), { clientX: from, clientY: 12, pointerId: 1, button: 0 });
        fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
      },
      release: (x: number) => fireEvent.pointerUp(document, { clientX: x, clientY: 12, pointerId: 1 }),
      escape: () => fireEvent.keyDown(thumb(), { key: 'Escape' }),
    };
  }
  const entries = (scene: AnyScene) => scene.history.entries().undo.map((e) => e.label);

  it('shows and says the swatch a drag previews, and the stored one again after a cancel', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
    const slider = mount(scene);
    slider.drag(0, 80);
    expect(slider.thumb().getAttribute('aria-valuenow')).toBe('2');
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(BOX_COLORS[2]);
    slider.escape();
    expect(slider.thumb().getAttribute('aria-valuenow')).toBe('0');
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(BOX_COLORS[0]);
  });

  it("keeps a fill's opacity through a color change, and says it", () => {
    const scene = sceneWith({ color: BOX_COLORS[0]!, opacity: 0.5 });
    const slider = mount(scene);
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(`${BOX_COLORS[0]} at 50% opacity`);
    slider.drag(0, 80);
    slider.release(80);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[2], opacity: 0.5 });
  });

  it.each<[string, (scene: AnyScene) => void]>([
    ['loaded in place under the same id', (scene) => scene.loadState(sceneWith({ color: BOX_COLORS[4]! }).toJSON())],
    ['deleted and brought back by undo', (scene) => { scene.remove(START); scene.undo(); }],
  ])('writes nothing to a box %s mid-drag', (_how, replace) => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
    scene.history.clear();
    const slider = mount(scene);
    slider.drag(0, 80);
    expect(scene.overrides.has(START)).toBe(true);
    const fill = () => fillOf(scene);
    act(() => replace(scene));
    const kept = fill();
    slider.release(80);
    expect(fill()).toEqual(kept);
    expect(entries(scene)).not.toContain('Color');
    expect(scene.overrides.has(START)).toBe(false);
  });
});
