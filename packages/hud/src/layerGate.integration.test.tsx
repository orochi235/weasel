// A HUD whose layer the canvas does not paint takes no press focus, no Tab, and no keys, and gives up what it holds.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import React from 'react';
import { SceneCanvas, useScene, type SceneCanvasApi } from '@weasel-js/core';
import { ActionsProvider } from '@weasel-js/routing/react';
import { useSelection } from '@weasel-js/editing';
import type { Hud } from './hud';
import { pointer, send, stubHudFonts } from './hudCanvas.fixture';
import { useHud, useHudContribution } from './react';
import type { Widget } from './widget';

type Gate = Pick<React.ComponentProps<typeof SceneCanvas>, 'layerVisibility' | 'layerOrder'>;

let hud: Hud;
function Harness({ gate }: { gate: Gate }) {
  const ref = React.useRef<SceneCanvasApi>(null);
  hud = useHud(ref, { font: 'sans-serif' });
  const entry = useHudContribution();
  const scene = useScene<{ id: string }>({ items: [] });
  const selection = useSelection();
  return (
    <ActionsProvider>
      <SceneCanvas ref={ref} width={200} height={200} scene={scene} selection={selection} layers={{}} ambient={[entry]} {...gate} />
    </ActionsProvider>
  );
}

const GATES: [string, Gate][] = [['layerVisibility hides it', { layerVisibility: { 'weasel-hud': false } }], ['layerOrder omits it', { layerOrder: [] }]];

const onKey = vi.fn(() => true);
const field: Widget = {
  id: 'field', bounds: { x: 10, y: 10, width: 60, height: 24 }, hidden: false, focusable: true,
  draw: () => [], hitTest: (x, y) => x >= 10 && x < 70 && y >= 10 && y < 34, onPointer: () => {}, onKey, dispose: () => {},
};

async function mount(gate: Gate) {
  const { container, rerender } = render(<Harness gate={gate} />);
  await act(async () => {});
  act(() => { hud.add(field); });
  return { canvas: container.querySelector('canvas')!, regate: (next: Gate) => { rerender(<Harness gate={next} />); } };
}

function key(el: Element, k: string): KeyboardEvent {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  send(el, ev);
  return ev;
}

beforeEach(() => { stubHudFonts(); onKey.mockClear(); });

describe.each(GATES)('a HUD on a canvas where %s', (_how, gate) => {
  it('takes no focus from a press or Tab until it shows', async () => {
    const { canvas, regate } = await mount(gate);
    send(canvas, pointer('pointerdown', 'mouse', 30, 20));
    send(canvas, pointer('pointerup', 'mouse', 30, 20));
    expect(hud.focused).toBeNull();
    expect(key(canvas, 'Tab').defaultPrevented).toBe(false);
    expect(hud.focused).toBeNull();

    regate({});
    send(canvas, pointer('pointerdown', 'mouse', 30, 20));
    expect(hud.focused).toBe(field);
  });

  it('gives up focus it held, and hands on the key', async () => {
    const { canvas, regate } = await mount({});
    act(() => { hud.focus(field); });
    key(canvas, 'a');
    expect(onKey).toHaveBeenCalledTimes(1);
    regate(gate);
    expect(key(canvas, 'a').defaultPrevented).toBe(false);
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(hud.focused).toBeNull();
  });
});
