import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GesturesDemo } from '../GesturesDemo';

beforeAll(() => {
  HTMLElement.prototype.setPointerCapture ??= () => {};
  HTMLElement.prototype.releasePointerCapture ??= () => {};
});
afterEach(cleanup);

describe('GesturesDemo', () => {
  it('starts no gesture on a press of any button but the primary one', async () => {
    const { container, getByRole } = render(<GesturesDemo />);
    await act(async () => { fireEvent.click(getByRole('radio', { name: 'click vs drag' })); });
    const canvas = container.querySelector('canvas')!;
    const readout = container.querySelector('.ckd-gestures-readout')!;
    const hint = readout.textContent;
    await act(async () => {
      fireEvent.pointerDown(canvas, { button: 2, buttons: 2, pointerId: 1, clientX: 50, clientY: 50 });
      fireEvent.pointerUp(canvas, { button: 2, buttons: 0, pointerId: 1, clientX: 120, clientY: 50 });
    });
    expect(readout.textContent).toBe(hint);
  });

  const mount = async (mode: string) => {
    const view = render(<GesturesDemo />);
    const pick = (name: string) => act(async () => { fireEvent.click(view.getByRole('radio', { name })); });
    await pick(mode);
    const canvas = view.container.querySelector('canvas')!;
    const readout = () => view.container.querySelector('.ckd-gestures-readout')!.textContent;
    const at = (pointerId: number, x: number, y: number, buttons = 1) =>
      ({ pointerId, button: 0, buttons, clientX: x, clientY: y, isPrimary: pointerId === 1 });
    const fire = (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', init: object) =>
      act(async () => { fireEvent[type](canvas, init); });
    return { canvas, readout, at, fire, pick };
  };

  it('rounds the client coordinates it reads out, as it does the rest', async () => {
    const { readout, at, fire } = await mount('drag');
    await fire('pointerDown', at(1, 50.25, 50));
    await fire('pointerMove', at(1, 90.3333435, 60.6666717));
    expect(readout()).toContain('client (90, 61)');
  });

  it('says a canceled marquee was canceled rather than reading out its last bounds', async () => {
    const { readout, at, fire } = await mount('drag-rect');
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerMove', at(1, 120, 110));
    expect(readout()).toMatch(/^bounds/);
    await fire('pointerCancel', at(1, 120, 110, 0));
    expect(readout()).toMatch(/canceled/);
  });

  it.each(['drag', 'drag-rect', 'radial', 'click vs drag'])('cancels a %s gesture on Escape and on a window blur', async (mode) => {
    const { readout, at, fire } = await mount(mode);
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerMove', at(1, 120, 110));
    await act(async () => { fireEvent.keyDown(window, { key: 'Escape' }); });
    expect(readout()).toMatch(/canceled/);
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerMove', at(1, 120, 110));
    await act(async () => { fireEvent.blur(window); });
    expect(readout()).toMatch(/canceled/);
  });

  it('starts a new drag on a press of the pointer whose release it never saw', async () => {
    const { readout, at, fire } = await mount('drag');
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerMove', at(1, 60, 50));
    await fire('pointerDown', at(1, 200, 200));
    await fire('pointerMove', at(1, 230, 200));
    expect(readout()).toContain('Δ (30, 0)');
  });

  it('says a threshold drag ended by Escape was canceled', async () => {
    const { readout, at, fire } = await mount('threshold');
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerMove', at(1, 120, 50));
    expect(readout()).toMatch(/engaged ✓/);
    await act(async () => { fireEvent.keyDown(window, { key: 'Escape' }); });
    expect(readout()).toMatch(/canceled/);
  });

  it('ends the gesture in flight when the mode changes, so it writes nothing over the new hint', async () => {
    const { readout, at, fire, pick } = await mount('threshold');
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerMove', at(1, 120, 50));
    await pick('drag');
    const hint = readout();
    await fire('pointerMove', at(1, 160, 50));
    expect(readout()).toBe(hint);
  });

  it('follows its first pointer only, so a second touch neither restarts the drag nor feeds it', async () => {
    const { readout, at, fire } = await mount('drag');
    await fire('pointerDown', at(1, 50, 50));
    await fire('pointerDown', at(2, 200, 200));
    await fire('pointerMove', at(2, 210, 210));
    await fire('pointerMove', at(1, 60, 50));
    expect(readout()).toContain('Δ (10, 0)');
    await fire('pointerUp', at(2, 210, 210, 1));
    await fire('pointerMove', at(1, 70, 50));
    expect(readout()).toContain('Δ (20, 0)');
  });
});
