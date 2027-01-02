import { act } from '@testing-library/react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { viewToTransform, type RectPose } from '@weasel-js/core';
import { pointAlongPath } from '@weasel-js/geom';
import { registerCanvasFont } from '@weasel-js/font';
import { fitDiagram } from '@weasel-js/diagram';
import { diagramScene } from '@weasel-js/diagram';
import { portsOf } from '@weasel-js/diagram/layout';
import { EFFECT_MIN_SCALE, EffectEditor, editorScene } from '@weasel-js/diagram/effect';
import { specPath } from './specPath';
import type { EffectDoc } from './types';

registerCanvasFont('sans-serif');

const DOC: EffectDoc = {
  pipeline: {
    stages: [
      { id: 'blur', title: 'Blur', inputs: [{ id: 'image', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] },
      { id: 'mix', title: 'Mix', inputs: [{ id: 'base', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] },
    ],
    wires: [],
  },
  places: { blur: { x: 0, y: 0 }, mix: { x: 300, y: 0 } },
};
const SIZE = { width: 600, height: 300 };

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const fire = (el: Element, type: string, x: number, y: number) =>
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
    button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y,
  }));

/** A port's point in CSS pixels on the canvas, fitted the way the editor fits. */
function portOnScreen(stage: string, port: string) {
  const { data, scene } = editorScene(DOC);
  const specs = diagramScene(data, scene);
  const t = viewToTransform(fitDiagram(specs, SIZE, { anchor: 'start', minScale: EFFECT_MIN_SCALE })!);
  const s = specs.find((x) => x.id === stage)!;
  const p = portsOf({ id: stage, kind: s.kind, data: s.data }, s.pose as RectPose).find((x) => x.id === port)!;
  return { x: t.panX + p.point.x * t.zoom.x, y: t.panY + p.point.y * t.zoom.y };
}

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
});

describe('<EffectEditor>', () => {
  it('turns a drag from an output onto a compatible input into one Connect', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const onChange = vi.fn();
    await act(async () => {
      root = createRoot(host);
      root.render(<EffectEditor doc={DOC} onChange={onChange} {...SIZE} />);
    });
    await frame();
    await frame();
    const canvas = host.querySelector('canvas')!;
    const { left, top } = canvas.getBoundingClientRect();
    const from = portOnScreen('blur', 'out');
    const to = portOnScreen('mix', 'base');
    await act(async () => {
      fire(canvas, 'pointerdown', left + from.x, top + from.y);
      for (let i = 1; i <= 10; i++) {
        fire(canvas, 'pointermove', left + from.x + (to.x - from.x) * i / 10, top + from.y + (to.y - from.y) * i / 10);
      }
      fire(canvas, 'pointerup', left + to.x, top + to.y);
    });
    await expect.poll(() => onChange.mock.calls.length).toBe(1);
    const [next, label] = onChange.mock.calls[0]!;
    expect(label).toBe('Connect');
    expect(next.pipeline.wires).toEqual([{ id: 'w1', from: { stage: 'blur', port: 'out' }, to: { stage: 'mix', port: 'base' } }]);
  });
});

it.each(['yes', 'no'])('connects and reconnects to the %s exit of an editor fork', async (exit) => {
  const stage = {
    id: 'q', title: 'Choose', kind: 'decision' as const,
    outputs: [{ id: 'yes', type: 'image' }, { id: 'no', type: 'image' }],
  };
  const sink = DOC.pipeline.stages[1]!;
  const other = exit === 'yes' ? 'no' : 'yes';
  const empty: EffectDoc = {
    pipeline: { stages: [stage, sink], wires: [] },
    places: { q: { x: 0, y: 0 }, mix: { x: 300, y: 0 } },
  };
  const wire = { id: 'branch', from: { stage: 'q', port: other }, to: { stage: 'mix', port: 'base' } };
  const alreadyWired = { ...empty, pipeline: { ...empty.pipeline, wires: [wire] } };
  const options = { branch: 'fork' } as const;
  const onChange = vi.fn();
  const mount = async (doc: EffectDoc) => {
    const host = document.createElement('div');
    document.body.append(host);
    await act(async () => {
      root = createRoot(host);
      root.render(<EffectEditor doc={doc} onChange={onChange} options={options} {...SIZE} />);
    });
    await frame();
    await frame();
    const canvas = host.querySelector('canvas')!;
    const { left, top } = canvas.getBoundingClientRect();
    const { data, scene } = editorScene(doc, 'nodeGraph', options);
    const specs = diagramScene(data, scene);
    const byId = new Map(specs.map((spec) => [spec.id as string, spec]));
    const view = viewToTransform(fitDiagram(specs, SIZE, { anchor: 'start', minScale: EFFECT_MIN_SCALE })!);
    const screen = (p: { x: number; y: number }) =>
      ({ x: left + view.panX + p.x * view.zoom.x, y: top + view.panY + p.y * view.zoom.y });
    const port = (id: string, portId: string) => {
      const spec = byId.get(id)!;
      return screen(portsOf({ id, kind: spec.kind, data: spec.data }, spec.pose as RectPose).find((p) => p.id === portId)!.point);
    };
    const drag = async (a: { x: number; y: number }, b: { x: number; y: number }) => {
      await act(async () => { fire(canvas, 'pointermove', a.x, a.y); });
      await act(async () => {
        fire(canvas, 'pointerdown', a.x, a.y);
        for (let i = 1; i <= 10; i++) fire(canvas, 'pointermove', a.x + (b.x - a.x) * i / 10, a.y + (b.y - a.y) * i / 10);
        fire(canvas, 'pointerup', b.x, b.y);
      });
    };
    return { byId, screen, port, drag, canvas };
  };

  const connect = await mount(empty);
  await connect.drag(connect.port('mix', 'base'), connect.port('q', exit));
  await expect.poll(() => onChange.mock.calls.length).toBe(1);
  expect(onChange.mock.calls[0]![1]).toBe('Connect');
  expect((onChange.mock.calls[0]![0] as EffectDoc).pipeline.wires[0]?.from.port).toBe(exit);
  act(() => root?.unmount());

  const reconnect = await mount(alreadyWired);
  const path = specPath(reconnect.byId, reconnect.byId.get(wire.id)!, (id) => reconnect.byId.get(id)?.pose as RectPose | undefined)!;
  const middle = reconnect.screen(pointAlongPath(path, 0.5)!.point);
  await act(async () => {
    fire(reconnect.canvas, 'pointerdown', middle.x, middle.y);
    fire(reconnect.canvas, 'pointerup', middle.x, middle.y);
  });
  await frame();
  await reconnect.drag(reconnect.port('q', other), reconnect.port('q', exit));
  await expect.poll(() => onChange.mock.calls.length).toBe(2);
  expect(onChange.mock.calls[1]![1]).toBe('Reconnect');
  expect((onChange.mock.calls[1]![0] as EffectDoc).pipeline.wires).toEqual([{ ...wire, from: { stage: 'q', port: exit } }]);
});
