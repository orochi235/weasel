import { useSyncExternalStore } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { asNodeId, createScene, type RectPose, type Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Paint } from '@weasel-js/paint';
import { describe, expect, it } from 'vitest';
import * as large from './BoxColorSlider';
import * as chart from '../46-chart/BoxColorSlider';
import * as diagram from '../47-diagram/BoxColorSlider';

type AnyScene = Scene<unknown, string>;
type Slider = (props: { scene: AnyScene; id: NodeId }) => React.ReactNode;

const BOX_COLORS = ['#9ecae1', '#bcbddc', '#fcbba1', '#fdd0a2', '#ffeda0', '#c7e9c0'];
const START = asNodeId('start');

/** A scene holding Start, filled with `paint`. */
function sceneWith(paint: Paint): AnyScene {
  const scene = createScene<unknown, string, RectPose>({ systemLayers: [{ id: 'backdrop' }, { id: 'boxes' }] });
  scene.add({
    id: START, kind: 'mark', layer: 'boxes', pose: { x: 0, y: 0, width: 120, height: 80 },
    data: { role: 'box', fill: { paint }, stroke: { paint: { color: '#000' }, width: 1 } },
  });
  return scene as AnyScene;
}
const fillOf = (scene: AnyScene) => (scene.get(START)!.data as { fill: { paint: Paint } }).fill.paint;

describe.each<[string, Slider]>([
  ['36-large', large.BoxColorSlider as unknown as Slider],
  ['46-chart', chart.BoxColorSlider as unknown as Slider],
  ['47-diagram', diagram.BoxColorSlider as unknown as Slider],
])('%s', (_step, BoxColorSlider) => {
  function Live({ scene }: { scene: AnyScene }) {
    useSyncExternalStore(scene.subscribe, scene.getVersion);
    return <BoxColorSlider scene={scene} id={START} />;
  }
  /** The slider, its track 200px wide, so each of the six swatches sits 40px past the one before. */
  function mount(scene: AnyScene) {
    const r = render(<Live scene={scene} />);
    const thumb = () => r.container.querySelector<HTMLElement>('[role="slider"]')!;
    const rect = { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24, toJSON: () => ({}) };
    // Set again on each drag: a box replaced under its id remounts the slider, and the new track has no stub.
    const measure = () => { thumb().parentElement!.getBoundingClientRect = () => rect; };
    measure();
    return {
      thumb,
      drag: (from: number, to: number) => {
        measure();
        fireEvent.pointerDown(thumb(), { clientX: from, clientY: 12, pointerId: 1, button: 0 });
        fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 });
      },
      move: (to: number) => fireEvent.pointerMove(document, { clientX: to, clientY: 12, pointerId: 1 }),
      release: (x: number) => fireEvent.pointerUp(document, { clientX: x, clientY: 12, pointerId: 1 }),
      escape: () => fireEvent.keyDown(thumb(), { key: 'Escape' }),
    };
  }

  it('says the swatch a drag previews, and the stored one again once the drag is canceled', () => {
    const slider = mount(sceneWith({ color: BOX_COLORS[0]! }));
    slider.drag(0, 80);
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(BOX_COLORS[2]);
    slider.escape();
    expect(slider.thumb().getAttribute('aria-valuetext')).toBe(BOX_COLORS[0]);
  });

  it('writes nothing to a box an opened document put under the id mid-drag', () => {
    const scene = sceneWith({ color: BOX_COLORS[0]! });
    const replacement = sceneWith({ color: BOX_COLORS[5]! }).toJSON();
    const slider = mount(scene);
    slider.drag(0, 80);
    expect(scene.overrides.has(START)).toBe(true);
    act(() => scene.loadState(replacement as never));
    slider.move(120);
    slider.release(120);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[5] });
    expect(scene.history.entries().undo).toEqual([]);
    expect(scene.overrides.has(START)).toBe(false);
    // The next drag is on the new box, and records as usual.
    slider.drag(200, 80);
    slider.release(80);
    expect(fillOf(scene)).toEqual({ color: BOX_COLORS[2] });
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Color']);
  });
});
