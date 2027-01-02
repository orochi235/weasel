/**
 * The endings table of `docs/conventions.md` ("How each ending reports"), run against a drag of a HUD widget: ui's
 * `describeEditProtocol` for a control with no React props. The pointer events are the canvas's own, through its
 * dispatcher. A HUD drag reports each value as it goes and nothing of how it ended, so a commit is the last value heard
 * and a cancel is the start heard once more.
 */
import { expect, it, describe, beforeEach } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { SceneCanvas, useScene, type SceneCanvasApi } from '@weasel-js/core';
import { canvasToClient } from '@weasel-js/routing';
import { useHud, useHudContribution } from './react';
import { stubHudFonts } from './hudCanvas.fixture';
import type { Hud } from './hud';

interface Point { x: number; y: number }

/** A 400 × 400 canvas with a HUD on it. */
export interface HudCanvas {
  hud: Hud;
  canvas: HTMLCanvasElement;
  api: SceneCanvasApi;
  unmount(): void;
}

/** A widget under test, as {@link describeHudEdits} drives it. */
export interface HudEditControl<V> {
  value(): V;
  /** What its owner has been told, oldest first. */
  heard: unknown[];
  /** Where a drag is pressed. `to` and `past` each leave a value apart from the start's and from each other's. */
  from: Point;
  to: Point;
  past: Point;
  /** What the owner is told when `value` is put back over a drag that reached `to`. Nothing for an owner not told. */
  told(value: V): unknown[];
  hide(hidden: boolean): void;
  /** Takes the widget off its HUD, as its owner does. */
  remove(): void;
}

export async function mountHudCanvas(): Promise<HudCanvas> {
  let hud!: Hud;
  const ref = React.createRef<SceneCanvasApi>();
  function Harness() {
    hud = useHud(ref);
    const contribution = useHudContribution();
    const scene = useScene<{ id: string }>({ items: [] });
    return <SceneCanvas ref={ref} width={400} height={400} scene={scene} layers={{}} ambient={[contribution]} />;
  }
  const view = render(<Harness />);
  await act(async () => {});
  return { hud, canvas: view.container.querySelector('canvas')!, api: ref.current!, unmount: view.unmount };
}

/** Past the task a lost press is swept in. */
export const settled = () => act(() => new Promise<void>((r) => { setTimeout(r, 0); }));

/** A mouse over `canvas`, in its own pixels. */
export function mouseOn(canvas: HTMLCanvasElement, pointerId = 1) {
  const send = (type: string, at: Point, buttons: number, target: EventTarget = canvas) => {
    const ev = new Event(type, { bubbles: true, cancelable: true });
    const [clientX, clientY] = canvasToClient(canvas, at.x, at.y);
    Object.assign(ev, { pointerId, pointerType: 'mouse', button: 0, buttons, clientX, clientY });
    act(() => { target.dispatchEvent(ev); });
  };
  const on = (): EventTarget => (canvas.isConnected ? canvas : document.body);
  return {
    hover: (at: Point) => send('pointermove', at, 0),
    press: (at: Point) => send('pointerdown', at, 1),
    move: (at: Point, buttons = 1) => send('pointermove', at, buttons, on()),
    release: (at: Point) => send('pointerup', at, 0, on()),
    lose: (at: Point) => send('pointercancel', at, 0, on()),
  };
}

export function describeHudEdits<V>(
  name: string, open: (on: HudCanvas) => HudEditControl<V>,
  /** `click`: a press released where it landed means something of its own, so it is not an edit that changed nothing. */
  opts: { click?: true } = {},
): void {
  describe(`${name}, dragged on a HUD`, () => {
    beforeEach(stubHudFonts);

    async function setup() {
      const on = await mountHudCanvas();
      let control!: HudEditControl<V>;
      await act(async () => { control = open(on); });
      const mouse = mouseOn(on.canvas);
      mouse.hover(control.from);
      const start = control.value();
      const { heard } = control;
      heard.length = 0;
      const drag = () => {
        mouse.press(control.from);
        mouse.move(control.to);
        expect(control.value()).not.toEqual(start);
      };
      return { ...on, control, mouse, start, heard, drag };
    }
    type Setup = Awaited<ReturnType<typeof setup>>;

    it('draws the drag as it runs, and ends where it is released', async () => {
      const { control, mouse, drag, heard } = await setup();
      drag();
      const there = control.value();
      mouse.move(control.past);
      const past = control.value();
      expect(past).not.toEqual(there);
      const told = heard.length;
      mouse.release(control.past);
      await settled();
      expect(control.value()).toEqual(past);
      expect(heard).toHaveLength(told);
      mouse.move(control.to, 0);
      expect(control.value()).toEqual(past);
    });

    it('ends at the point it was released at, where no move reached it', async () => {
      const { control, mouse, drag } = await setup();
      drag();
      const there = control.value();
      mouse.release(control.past);
      await settled();
      const released = control.value();
      expect(released).not.toEqual(there);
      mouse.hover(control.from);
      expect(control.value()).toEqual(released);
    });

    it('puts the start back once where it is released there', async () => {
      const { control, mouse, start, heard, drag } = await setup();
      drag();
      const told = heard.length;
      mouse.release(control.from);
      await settled();
      expect(control.value()).toEqual(start);
      expect(heard.slice(told)).toEqual(control.told(start));
    });

    it('ends at the move that shows a release nothing saw', async () => {
      const { control, mouse, drag } = await setup();
      drag();
      const there = control.value();
      mouse.move(control.past, 0);
      await settled();
      const ended = control.value();
      expect(ended).not.toEqual(there);
      mouse.move(control.to, 0);
      expect(control.value()).toEqual(ended);
    });

    it('tells nothing of a press that ends before it moves, however it ends', async () => {
      const { control, mouse, start, heard } = await setup();
      const ends: (() => void)[] = [
        ...(opts.click ? [] : [() => mouse.release(control.from)]),
        () => fireEvent.keyDown(document.body, { key: 'Escape' }),
        () => mouse.lose(control.from),
        () => act(() => { fireEvent.blur(window); }),
        () => act(() => { control.hide(true); control.hide(false); }),
      ];
      for (const end of ends) {
        mouse.press(control.from);
        end();
        await settled();
      }
      expect(heard).toEqual([]);
      expect(control.value()).toEqual(start);
    });

    it.each<[string, (m: Setup) => void]>([
      ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
      ['a canceled pointer', ({ mouse, control }) => mouse.lose(control.to)],
      ['a window blur', () => { fireEvent.blur(window); }],
      ['a new press on the same pointer', ({ mouse, control }) => mouse.press(control.from)],
      ['being hidden', ({ control }) => control.hide(true)],
      ['being taken off the HUD', ({ control }) => control.remove()],
      ['the canvas unmounting', ({ unmount }) => unmount()],
    ])('puts the start back once on %s, and the rest of the gesture does nothing', async (how, end) => {
      const m = await setup();
      m.drag();
      const told = m.heard.length;
      act(() => end(m));
      await settled();
      expect(m.control.value()).toEqual(m.start);
      expect(m.heard.slice(told)).toEqual(m.control.told(m.start));
      // A new press is a gesture of its own, which its own end is checked by: what is left is to let go of it.
      if (how === 'a new press on the same pointer') m.mouse.lose(m.control.from);
      else {
        m.mouse.move(m.control.past);
        m.mouse.release(m.control.past);
      }
      await settled();
      expect(m.control.value()).toEqual(m.start);
      expect(m.heard.slice(told)).toEqual(m.control.told(m.start));
    });

    it('puts the start back as it is hidden, before its pointer does anything more', async () => {
      const { control, start, drag } = await setup();
      drag();
      act(() => control.hide(true));
      expect(control.value()).toEqual(start);
    });

    it('ignores a second pointer', async () => {
      const { canvas, control, mouse, heard, drag } = await setup();
      drag();
      const there = control.value();
      const told = heard.length;
      const finger = mouseOn(canvas, 2);
      finger.press(control.from);
      finger.move(control.past);
      finger.release(control.past);
      await settled();
      expect(control.value()).toEqual(there);
      expect(heard).toHaveLength(told);
      mouse.move(control.past);
      expect(control.value()).not.toEqual(there);
      mouse.release(control.past);
    });
  });
}
