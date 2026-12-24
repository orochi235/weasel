import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { StrictMode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { RepeatAlongLabDemo } from '../RepeatAlongLabDemo';
import type { PathEffectProbe } from '../pathEffectLab';
import { click, press } from './pathEditLabHarness';
import { withIcons } from '../../testIcons';

// windease lays a lab's tiles out only once something measures them, and
// jsdom ships no ResizeObserver.
beforeAll(() => {
  window.history.replaceState(null, '', '/?test=1');
  if (typeof globalThis.ResizeObserver !== 'undefined') return;
  globalThis.ResizeObserver = class {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
      this.#cb = cb;
    }
    observe(target: Element) {
      this.#cb([{ target, contentRect: { width: 800, height: 600, x: 0, y: 0, top: 0, left: 0 } } as ResizeObserverEntry], this);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
  delete window.__weaselTest;
});

/** Where each copy sits, as the live scene has it. */
const copyCenters = () =>
  window.__weaselTest!.probe<PathEffectProbe>('pathEffects')!.copies!.map((b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 }));

// jsdom's canvas rect is all zeros and the view is identity, so client
// coords are world coords.
function drag(canvas: Element, [x0, y0]: number[], [x1, y1]: number[]) {
  const at = (type: string, x: number, y: number) =>
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1 }));
  act(() => {
    at('pointerdown', x0, y0);
    at('pointermove', (x0 + x1) / 2, (y0 + y1) / 2);
    at('pointermove', x1, y1);
    at('pointerup', x1, y1);
  });
}

describe('RepeatAlongLabDemo', () => {
  it('opens with copies spread along the track, which follow its end anchor when dragged', async () => {
    const { container } = await renderSettled(<StrictMode><RepeatAlongLabDemo /></StrictMode>, { wrapper: withIcons });
    const canvas = container.querySelector('.lk-trial-scene canvas');
    if (!canvas) throw new Error('no scene canvas in the trial');
    const before = copyCenters();
    expect(before).toHaveLength(9);
    // The last copy ends at the track's end, so its box's middle sits within a copy's width (36) of it.
    const fromEnd = (p: { x: number; y: number }, x: number, y: number) => Math.hypot(p.x - x, p.y - y);
    expect(fromEnd(before[8]!, 660, 320)).toBeLessThan(36);

    // The track's last anchor, at (660, 320), dragged down and left.
    drag(canvas, [660, 320], [600, 420]);

    const after = copyCenters();
    expect(after).toHaveLength(9);
    expect(after[0]).toEqual(before[0]);
    expect(fromEnd(after[8]!, 600, 420)).toBeLessThan(36);
    expect(fromEnd(after[8]!, 660, 320)).toBeGreaterThan(60);
  });

  it('takes back a slider drag, and the copies it made, in one Undo', async () => {
    await renderSettled(<StrictMode><RepeatAlongLabDemo /></StrictMode>, { wrapper: withIcons });
    const slider = () => screen.getByRole('slider', { name: /Copies/ });
    // Pauses longer than any coalescing window: the drag is one step because it is one drag.
    vi.useFakeTimers({ toFake: ['Date'] });
    for (const n of [10, 11, 12]) {
      fireEvent.input(slider(), { target: { value: String(n) } });
      vi.advanceTimersByTime(800);
    }
    fireEvent.change(slider(), { target: { value: '12' } });
    expect(copyCenters()).toHaveLength(12);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(slider()).toHaveValue('9');
    expect(copyCenters()).toHaveLength(9);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('selects the track and reopens it in path edit on a Reset after the tile was selected', async () => {
    const { container } = await renderSettled(<StrictMode><RepeatAlongLabDemo /></StrictMode>, { wrapper: withIcons });
    const canvas = container.querySelector('.lk-trial-scene canvas');
    if (!canvas) throw new Error('no scene canvas in the trial');
    giveKeys(canvas);
    press('Escape', 'Escape');
    click(canvas, 60, 56);
    expect(window.__weaselTest!.getSelection()).toEqual(['tile']);

    await userEvent.click(screen.getByRole('button', { name: 'Reset trial' }));
    expect(window.__weaselTest!.getSelection()).toEqual(['track']);
    // The track's end anchor drags only while the track is in path edit.
    drag(canvas, [660, 320], [600, 420]);
    expect(Math.hypot(copyCenters()[8]!.x - 600, copyCenters()[8]!.y - 420)).toBeLessThan(36);
  });
});
