import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useMemo } from 'react';
import { SceneCanvas, createScene, type RectPose } from '@weasel-js/core';
import { useLastOperationStore } from '@weasel-js/routing/react';
import type { LastOperationStore } from '@weasel-js/routing';
import * as presets from '@weasel-js/editing/presets';
import type { BoxData, StoatData, StoatLayer } from '../18-picking/model';
import { useStoatPrefs as usePrefs21, type StoatPrefs as Prefs21 } from '../21-surfaces/prefs';
import { stoatPresetFor as presetFor21 } from '../21-surfaces/preset';
import { useStoatPrefs as usePrefs22, type StoatPrefs as Prefs22 } from './prefs';
import { stoatPresetFor as presetFor22 } from './preset';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** The "New boxes" leaves both steps' preference stores share. */
interface NewBoxPrefs {
  set(path: 'newBox.fill' | 'newBox.stroke', value: string): void;
}

describe.each([
  ['21', () => usePrefs21() as unknown as NewBoxPrefs, (p: NewBoxPrefs) => presetFor21(p as unknown as Prefs21)],
  ['22', () => usePrefs22() as unknown as NewBoxPrefs, (p: NewBoxPrefs) => presetFor22(p as unknown as Prefs22)],
])("step %s's box tool", (_step, usePrefs, presetFor) => {
  function setup() {
    const scene = createScene<StoatData, StoatLayer, RectPose>({ systemLayers: [{ id: 'backdrop', locked: true }, { id: 'boxes' }] });
    const held: { prefs: NewBoxPrefs | null; last: LastOperationStore | null } = { prefs: null, last: null };
    function Grab() {
      held.last = useLastOperationStore();
      return null;
    }
    function Canvas() {
      const prefs = usePrefs();
      held.prefs = prefs;
      const features = useMemo(() => [presets.draw, presetFor(prefs)], [prefs]);
      return (
        <SceneCanvas scene={scene} features={features} width={300} height={200} defaultActiveTool="box">
          <Grab />
        </SceneCanvas>
      );
    }
    const { container } = render(<Canvas />);
    const canvas = container.querySelector('canvas')!;
    const fire = (type: string, x: number, y: number) => act(() => {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: type === 'pointerup' ? 0 : 1,
      }));
    });
    const draw = (from: { x: number; y: number }) => {
      fire('pointerdown', from.x, from.y);
      fire('pointermove', from.x + 30, from.y + 20);
      fire('pointermove', from.x + 60, from.y + 50);
      fire('pointerup', from.x + 60, from.y + 50);
    };
    const boxes = () => scene.renderOrderNodes().filter((n) => n.data.role === 'box');
    const colorsOf = (data: StoatData) => {
      const box = data as BoxData;
      return { fill: box.fill.paint, stroke: box.stroke.paint };
    };
    const labelOf = (id: string) => scene.renderOrderNodes().find((n) => n.parent === id && n.data.role === 'label')?.data;
    return { scene, held, draw, boxes, colorsOf, labelOf };
  }

  it('keeps the colors a box was drawn in when its draw is rerun after the preferences change', () => {
    const { scene, held, draw, boxes, colorsOf, labelOf } = setup();
    act(() => {
      held.prefs!.set('newBox.fill', '#112233');
      held.prefs!.set('newBox.stroke', '#445566');
    });
    draw({ x: 20, y: 20 });
    expect(boxes().map((n) => colorsOf(n.data))).toEqual([{ fill: { color: '#112233' }, stroke: { color: '#445566' } }]);

    act(() => {
      held.prefs!.set('newBox.fill', '#aabbcc');
      held.prefs!.set('newBox.stroke', '#ddeeff');
    });
    let adjusted = false;
    act(() => { adjusted = held.last!.adjust({ label: 'Ship' }); });
    expect(adjusted).toBe(true);
    const [box] = boxes();
    expect(labelOf(box.id)).toMatchObject({ text: 'Ship' });
    expect(colorsOf(box.data)).toEqual({ fill: { color: '#112233' }, stroke: { color: '#445566' } });
    expect(scene.historyEntries().filter((entry) => entry.label === 'Draw box')).toHaveLength(1);

    // The next box takes the colors set since.
    draw({ x: 200, y: 100 });
    expect(colorsOf(boxes()[1].data)).toEqual({ fill: { color: '#aabbcc' }, stroke: { color: '#ddeeff' } });
  });
});
