/** What a palette drag publishes while it hovers: the pointer and the verdict on the spot under it, once per frame. */

import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CanvasStack } from '../canvas/CanvasStack';
import type { DragDropCapability, PaletteItem, ViewTransform2D } from '../instrument/types';
import { type DragState, useDragDrop } from './DragDropRuntime';

const ITEM: PaletteItem = { id: 'a', label: 'Item A' };
const WALL = 200;

/** Everything at or past the wall is refused. */
const onDragOver = vi.fn((at: { x: number }) => ({ ok: at.x < WALL }));
const capability: DragDropCapability<null, null> = {
  palette: [ITEM],
  onDragOver,
  onDrop: (_at, _item, state) => state,
};

const originalRect = HTMLElement.prototype.getBoundingClientRect;

beforeEach(() => {
  onDragOver.mockClear();
  // The canvas spans (100, 100) to (500, 500).
  HTMLElement.prototype.getBoundingClientRect = function () {
    return this.classList.contains('lk-canvas-stack')
      ? new DOMRect(100, 100, 400, 400)
      : originalRect.call(this);
  };
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
});

afterEach(() => {
  vi.useRealTimers();
  HTMLElement.prototype.getBoundingClientRect = originalRect;
});

const frame = () => act(() => void vi.advanceTimersToNextFrame());

function move(x: number, y = 300): void {
  act(() => {
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        pointerId: 1,
        bubbles: true,
        buttons: 1,
        clientX: x,
        clientY: y,
      }),
    );
  });
}

/** A palette beside a canvas at zoom 1, with a drag of its item under way from (0, 0). */
function dragging() {
  const published: (DragState | null)[] = [];
  const out: { setView: (view: ViewTransform2D) => void } = { setView: () => {} };
  function Host() {
    const [view, setView] = useState<ViewTransform2D>({ zoom: 1, pan: { x: 0, y: 0 } });
    out.setView = setView;
    const { drag, startDrag, target } = useDragDrop({
      capability,
      state: null,
      getState: () => null,
      config: null,
      setState: () => {},
      emit: () => {},
    });
    published.push(drag);
    return (
      <>
        <button type="button" onPointerDown={(e) => startDrag(ITEM, e)}>
          Item A
        </button>
        <CanvasStack layers={[]} view={view} onViewChange={setView}>
          {target}
        </CanvasStack>
      </>
    );
  }
  render(<Host />);
  fireEvent.pointerDown(screen.getByRole('button'), {
    pointerId: 1,
    buttons: 1,
    clientX: 0,
    clientY: 0,
  });
  return {
    published,
    last: () => published.at(-1),
    setView: (view: ViewTransform2D) => act(() => out.setView(view)),
  };
}

describe('a palette drag hovering', () => {
  it.each([
    ['a pan', { zoom: 1, pan: { x: -100, y: 0 } }, 250],
    ['a zoom out', { zoom: 0.5, pan: { x: 0, y: 0 } }, 300],
  ])('asks again for the point %s puts under a pointer held still', (_, view, x) => {
    const { last, setView } = dragging();
    move(250);
    frame();
    expect(last()).toMatchObject({ screenPos: { x: 250, y: 300 }, feedback: { ok: true } });
    setView(view);
    frame();
    expect(last()).toMatchObject({ screenPos: { x: 250, y: 300 }, feedback: { ok: false } });
    expect(onDragOver.mock.lastCall?.[0]).toMatchObject({ x });
  });

  it('never publishes a position with the verdict on another', () => {
    const { published } = dragging();
    for (const x of [250, 350, 250, 450]) {
      move(x);
      frame();
    }
    const judged = published.filter((d) => d?.feedback);
    expect(new Set(judged.map((d) => d?.screenPos.x))).toEqual(new Set([250, 350, 450]));
    for (const d of judged) expect(d?.feedback?.ok).toBe((d?.screenPos.x ?? 0) - 100 < WALL);
  });

  it('follows the pointer off the canvas on the next frame, with no verdict there', () => {
    const { last } = dragging();
    move(250);
    frame();
    move(20, 30);
    expect(last()).toMatchObject({ screenPos: { x: 250, y: 300 }, feedback: { ok: true } });
    frame();
    expect(last()).toMatchObject({ screenPos: { x: 20, y: 30 }, feedback: null });
  });

  it('asks once per frame, for where the pointer and the view end up in it', () => {
    const { setView } = dragging();
    move(250);
    move(270);
    setView({ zoom: 1, pan: { x: 5, y: 0 } });
    frame();
    expect(onDragOver).toHaveBeenCalledTimes(1);
    expect(onDragOver.mock.lastCall?.[0]).toMatchObject({ x: 165 });
  });
});
