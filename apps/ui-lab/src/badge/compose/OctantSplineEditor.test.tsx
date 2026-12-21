import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { OctantSplineEditor } from './OctantSplineEditor';
import type { SplineAnchor } from './splineAnchors';
import { dragInterior, polarPoint } from './splineGeometry';

// jsdom lays nothing out, so the editor's view box is the client space: an identity screen matrix.
const realCTM = SVGSVGElement.prototype.getScreenCTM;
beforeAll(() => {
  SVGSVGElement.prototype.getScreenCTM = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) as DOMMatrix;
});
afterAll(() => {
  SVGSVGElement.prototype.getScreenCTM = realCTM;
});
afterEach(cleanup);

const ANCHORS: SplineAnchor[] = [{ s: 0, r: 48, w: 1 }, { s: 0.5, r: 30, w: 1 }, { s: 1, r: 40, w: 1 }];

function mount(anchors = ANCHORS, disabled = false) {
  const handlers = { onAnchorDraft: vi.fn(), onAnchorChange: vi.fn(), onAnchorDelete: vi.fn(), onAnchorAdd: vi.fn() };
  const { container } = render(
    <OctantSplineEditor anchors={anchors} mode="octant" evalAtS={() => 30} disabled={disabled} {...handlers} />,
  );
  return { host: container.querySelector('svg')!.parentElement!, ...handlers };
}

const fire = (el: Element, type: string, init: PointerEventInit) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons: 1, pointerId: 1, button: 0, ...init }));

describe('the spline curve editor', () => {
  it('drafts an anchor through a drag and commits it once, at the release', () => {
    const { host, onAnchorDraft, onAnchorChange } = mount();
    const at = polarPoint('octant', 0.5, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 5, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 10, clientY: at.y });
      fire(host, 'pointerup', { clientX: at.x + 10, clientY: at.y, buttons: 0 });
    });
    expect(onAnchorDraft.mock.calls.length).toBeGreaterThan(0);
    expect(onAnchorDraft.mock.calls.every(([idx]) => idx === 1)).toBe(true);
    expect(onAnchorChange).toHaveBeenCalledTimes(1);
    const [idx, settled] = onAnchorChange.mock.calls[0]!;
    expect(idx).toBe(1);
    expect(settled).toEqual(onAnchorDraft.mock.calls.at(-1)![1]);
    expect(settled.r).toBeGreaterThan(30);
  });

  it('settles the anchor where the pointer is released, past its last move', () => {
    const { host, onAnchorDraft, onAnchorChange } = mount();
    const at = polarPoint('octant', 0.5, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 10, clientY: at.y });
      fire(host, 'pointerup', { clientX: at.x + 20, clientY: at.y, buttons: 0 });
    });
    const [, settled] = onAnchorChange.mock.calls[0]!;
    expect(settled.r).toBeGreaterThan(onAnchorDraft.mock.calls.at(-1)![1].r);
  });

  it('moves a dot grabbed off its center by the drag, not to the pointer', () => {
    const { host, onAnchorChange } = mount();
    const at = polarPoint('octant', 0.5, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y + 2 });
      fire(host, 'pointermove', { clientX: at.x + 6, clientY: at.y + 2 });
      fire(host, 'pointerup', { clientX: at.x + 6, clientY: at.y + 2, buttons: 0 });
    });
    expect(onAnchorChange.mock.calls[0]![1]).toEqual(dragInterior('octant', ANCHORS, 1, { x: at.x + 6, y: at.y }));
  });

  it('ends a drag whose anchor the count replaced mid-drag, writing nothing more', () => {
    const handlers = { onAnchorDraft: vi.fn(), onAnchorChange: vi.fn(), onAnchorDelete: vi.fn(), onAnchorAdd: vi.fn() };
    const five: SplineAnchor[] = [0, 0.25, 0.5, 0.75, 1].map((s) => ({ s, r: 30, w: 1 }));
    const view = (anchors: SplineAnchor[]) => <OctantSplineEditor anchors={anchors} mode="octant" evalAtS={() => 30} {...handlers} />;
    const { container, rerender } = render(view(five));
    const host = container.querySelector('svg')!.parentElement!;
    const at = polarPoint('octant', 0.75, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 5, clientY: at.y });
    });
    expect(handlers.onAnchorDraft).toHaveBeenCalled();
    handlers.onAnchorDraft.mockClear();
    rerender(view([five[0]!, five[2]!, five[4]!]));
    act(() => {
      fire(host, 'pointermove', { clientX: at.x + 8, clientY: at.y });
      fire(host, 'pointerup', { clientX: at.x + 8, clientY: at.y, buttons: 0 });
    });
    expect(handlers.onAnchorDraft).not.toHaveBeenCalled();
    expect(handlers.onAnchorChange).not.toHaveBeenCalled();
  });

  it("takes a press anywhere on a heavy dot's drawn ring", () => {
    const { host, onAnchorChange } = mount([ANCHORS[0]!, { s: 0.5, r: 30, w: 3 }, ANCHORS[2]!]);
    const at = polarPoint('octant', 0.5, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: at.x + 3.7, clientY: at.y });
      fire(host, 'pointermove', { clientX: at.x + 8, clientY: at.y });
      fire(host, 'pointerup', { clientX: at.x + 8, clientY: at.y, buttons: 0 });
    });
    expect(onAnchorChange).toHaveBeenCalledTimes(1);
    expect(onAnchorChange.mock.calls[0]![0]).toBe(1);
  });

  it('takes no press away from the empty editor', () => {
    const { host, onAnchorDraft, onAnchorChange } = mount();
    act(() => {
      fire(host, 'pointerdown', { clientX: -6, clientY: 5 });
      fire(host, 'pointermove', { clientX: 20, clientY: 5 });
      fire(host, 'pointerup', { clientX: 20, clientY: 5, buttons: 0 });
    });
    expect(onAnchorDraft).not.toHaveBeenCalled();
    expect(onAnchorChange).not.toHaveBeenCalled();
  });

  it('removes an interior dot on a right-click, and leaves an end, or a curve at its fewest anchors, as it is', () => {
    const fewest = mount();
    const first = polarPoint('octant', 0.5, 30);
    act(() => {
      fewest.host.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: first.x, clientY: first.y, button: 2 }));
    });
    expect(fewest.onAnchorDelete).not.toHaveBeenCalled();
    cleanup();
    const { host, onAnchorDelete } = mount([...ANCHORS.slice(0, 2), { s: 0.75, r: 35, w: 1 }, ANCHORS[2]!]);
    const end = polarPoint('octant', 0, 48);
    const mid = polarPoint('octant', 0.5, 30);
    act(() => {
      host.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: end.x, clientY: end.y, button: 2 }));
      host.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, button: 2 }));
    });
    expect(onAnchorDelete.mock.calls).toEqual([[1]]);
  });

  it('weighs the dot under a scroll', () => {
    const { host, onAnchorChange } = mount();
    const mid = polarPoint('octant', 0.5, 30);
    act(() => {
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, deltaY: -100 }));
    });
    expect(onAnchorChange).toHaveBeenCalledWith(1, { s: 0.5, r: 30, w: 1.1 });
  });

  it("leaves an end's weight alone, unread and unedited, on a curve its end weights do not bend", () => {
    const handlers = { onAnchorDraft: vi.fn(), onAnchorChange: vi.fn(), onAnchorDelete: vi.fn(), onAnchorAdd: vi.fn() };
    const anchors: SplineAnchor[] = [{ s: 0, r: 48, w: 2 }, ANCHORS[1]!, ANCHORS[2]!];
    const { container } = render(
      <OctantSplineEditor anchors={anchors} mode="octant" evalAtS={() => 30} weighsEnds={false} {...handlers} />,
    );
    const host = container.querySelector('svg')!.parentElement!;
    const scroll = (s: number, r: number) => {
      const at = polarPoint('octant', s, r);
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, deltaY: -100 }));
    };
    act(() => scroll(0, 48));
    expect(handlers.onAnchorChange).not.toHaveBeenCalled();
    act(() => scroll(0.5, 30));
    expect(handlers.onAnchorChange).toHaveBeenCalledWith(1, { s: 0.5, r: 30, w: 1.1 });
    const readouts = [...container.querySelectorAll('text')].map((el) => el.textContent);
    expect(readouts).toContain('(0.00, 48.0)');
    expect(readouts).toContain('(0.50, 30.0) w1.0');
  });

  it('drops what a scroll fell short of a notch once the wheel pauses', () => {
    const { host, onAnchorChange } = mount();
    const mid = polarPoint('octant', 0.5, 30);
    const wheel = (deltaY: number) =>
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, deltaY }));
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      act(() => wheel(-40));
      act(() => wheel(-40));
      vi.setSystemTime(Date.now() + 5000);
      act(() => wheel(-30));
    } finally {
      vi.useRealTimers();
    }
    expect(onAnchorChange).not.toHaveBeenCalled();
  });

  it('starts a scroll over another dot with nothing carried from the last', () => {
    const anchors: SplineAnchor[] = [{ s: 0, r: 48, w: 1 }, { s: 0.25, r: 30, w: 1 }, { s: 0.5, r: 30, w: 1 }, { s: 1, r: 40, w: 1 }];
    const handlers = { onAnchorDraft: vi.fn(), onAnchorChange: vi.fn(), onAnchorDelete: vi.fn(), onAnchorAdd: vi.fn() };
    const { container, rerender } = render(<OctantSplineEditor anchors={anchors} mode="octant" evalAtS={() => 30} {...handlers} />);
    const host = container.querySelector('svg')!.parentElement!;
    const wheel = (s: number, deltaY: number) => {
      const at = polarPoint('octant', s, 30);
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, deltaY }));
    };
    act(() => wheel(0.25, -40));
    act(() => wheel(0.25, -40));
    // Anchor 1 removed: the anchor at s = 0.5 takes its index.
    rerender(<OctantSplineEditor anchors={[anchors[0]!, anchors[2]!, anchors[3]!]} mode="octant" evalAtS={() => 30} {...handlers} />);
    act(() => wheel(0.5, -30));
    expect(handlers.onAnchorChange).not.toHaveBeenCalled();
  });

  it('steps once for a Firefox mouse notch, three lines handed over as 48 px', () => {
    const { host, onAnchorChange } = mount();
    const mid = polarPoint('octant', 0.5, 30);
    act(() => {
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, deltaY: -3, deltaMode: 1 }));
    });
    expect(onAnchorChange.mock.calls).toEqual([[1, { s: 0.5, r: 30, w: 1.1 }]]);
  });

  it('steps twice for two Firefox notches the browser coalesced into one event', () => {
    const { host, onAnchorChange } = mount();
    const mid = polarPoint('octant', 0.5, 30);
    act(() => {
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, deltaY: 6, deltaMode: 1 }));
    });
    expect(onAnchorChange.mock.calls).toEqual([[1, { s: 0.5, r: 30, w: 0.8 }]]);
  });

  it('weighs a trackpad scroll by how far it turned, not by how many events it sent', () => {
    const { host, onAnchorChange } = mount();
    const mid = polarPoint('octant', 0.5, 30);
    act(() => {
      for (let k = 0; k < 25; k++) {
        host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, deltaY: -4 }));
      }
    });
    expect(onAnchorChange.mock.calls).toEqual([[1, { s: 0.5, r: 30, w: 1.1 }]]);
  });

  it('inserts an anchor where an Alt-click lands', () => {
    const { host, onAnchorAdd } = mount();
    act(() => {
      fire(host, 'pointerdown', { clientX: 30, clientY: -10, altKey: true });
      fire(host, 'pointerup', { clientX: 30, clientY: -10, altKey: true, buttons: 0 });
      host.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 30, clientY: -10, altKey: true }));
    });
    expect(onAnchorAdd).toHaveBeenCalledTimes(1);
  });

  it('takes no edit while disabled: no drag, scroll, removal or insertion', () => {
    const { host, ...handlers } = mount([...ANCHORS.slice(0, 2), { s: 0.75, r: 35, w: 1 }, ANCHORS[2]!], true);
    const mid = polarPoint('octant', 0.5, 30);
    act(() => {
      fire(host, 'pointerdown', { clientX: mid.x, clientY: mid.y });
      fire(host, 'pointermove', { clientX: mid.x + 8, clientY: mid.y });
      fire(host, 'pointerup', { clientX: mid.x + 8, clientY: mid.y, buttons: 0 });
      host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, deltaY: -1 }));
      host.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: mid.x, clientY: mid.y, button: 2 }));
      fire(host, 'pointerdown', { clientX: 30, clientY: -10, altKey: true });
      fire(host, 'pointerup', { clientX: 30, clientY: -10, altKey: true, buttons: 0 });
      host.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 30, clientY: -10, altKey: true }));
    });
    for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled();
  });

  it('keeps a touch on a dot from scrolling the page, and lets one anywhere else, or on a disabled editor, scroll', () => {
    const touch = (host: Element, at: { x: number; y: number }): boolean => {
      const e = new Event('touchstart', { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'touches', { value: { length: 1 } });
      Object.defineProperty(e, 'changedTouches', { value: [{ clientX: at.x, clientY: at.y }] });
      host.dispatchEvent(e);
      return e.defaultPrevented;
    };
    const dot = polarPoint('octant', 0.5, 30);
    const { host } = mount();
    expect(touch(host, dot)).toBe(true);
    expect(touch(host, { x: 10, y: -5 })).toBe(false);
    cleanup();
    expect(touch(mount(ANCHORS, true).host, dot)).toBe(false);
  });

  it('shapes the curve from the keyboard: a focused dot moves, weighs and goes on its keys', () => {
    const { host, onAnchorChange, onAnchorDelete } = mount([...ANCHORS.slice(0, 2), { s: 0.75, r: 35, w: 1 }, ANCHORS[2]!]);
    const dot = (n: number) => host.querySelector(`[aria-label^="Anchor ${n} of 4:"]`)!;
    expect(dot(2)).toHaveAttribute('tabindex', '0');
    expect(dot(2)).toHaveAttribute('role', 'group');
    const right = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    act(() => {
      dot(2).dispatchEvent(right);
    });
    expect(right.defaultPrevented).toBe(true);
    act(() => {
      fireEvent.keyDown(dot(2), { key: 'ArrowUp', shiftKey: true });
      fireEvent.keyDown(dot(3), { key: 'PageUp' });
      fireEvent.keyDown(dot(3), { key: 'Delete' });
    });
    expect(onAnchorChange.mock.calls).toEqual([
      [1, { s: 0.51, r: 30, w: 1 }],
      [1, { s: 0.5, r: 35, w: 1 }],
      [2, { s: 0.75, r: 35, w: 1.1 }],
    ]);
    expect(onAnchorDelete).toHaveBeenCalledWith(2);
  });

  it('inserts an anchor midway to the next from the keyboard, on the curve, and focuses it', () => {
    const handlers = { onAnchorDraft: vi.fn(), onAnchorChange: vi.fn(), onAnchorDelete: vi.fn(), onAnchorAdd: vi.fn() };
    const view = (anchors: SplineAnchor[]) => (
      <OctantSplineEditor anchors={anchors} mode="octant" evalAtS={() => 33.3} {...handlers} />
    );
    const { container, rerender } = render(view(ANCHORS));
    const dot = (n: number, of: number) => container.querySelector<SVGGElement>(`[aria-label^="Anchor ${n} of ${of}:"]`)!;
    act(() => {
      fireEvent.keyDown(dot(2, 3), { key: 'Insert' });
    });
    expect(handlers.onAnchorAdd).toHaveBeenCalledWith(0.75, 33.5);
    rerender(view([ANCHORS[0]!, ANCHORS[1]!, { s: 0.75, r: 33.5, w: 1 }, ANCHORS[2]!]));
    expect(document.activeElement).toBe(dot(3, 4));
  });

  it('takes no keys, and no focus, while disabled', () => {
    const { host, onAnchorChange } = mount(ANCHORS, true);
    const dot = host.querySelector('[aria-label^="Anchor 2 of 3:"]')!;
    expect(dot).not.toHaveAttribute('tabindex');
    act(() => {
      fireEvent.keyDown(dot, { key: 'ArrowUp' });
    });
    expect(onAnchorChange).not.toHaveBeenCalled();
  });

  it("sets a readout that would run past the view box's right edge to the left of its dot", () => {
    const { host } = mount([{ s: 0, r: 71, w: 1 }, ANCHORS[1]!, ANCHORS[2]!]);
    const readout = (text: string) => [...host.querySelectorAll('text')].find((el) => el.textContent === text)!;
    const far = readout('(0.00, 71.0) w1.0');
    expect(far.getAttribute('text-anchor')).toBe('end');
    expect(Number(far.getAttribute('x'))).toBeLessThan(71);
    const near = readout('(0.50, 30.0) w1.0');
    expect(near.getAttribute('text-anchor')).toBe('start');
    expect(Number(near.getAttribute('x'))).toBeGreaterThan(polarPoint('octant', 0.5, 30).x);
  });

  it.each(['octant', 'quadrant'] as const)("ends the cardinal ray's label inside the %s view box", (mode) => {
    const { container } = render(
      <OctantSplineEditor anchors={ANCHORS} mode={mode} evalAtS={() => 30} onAnchorDraft={vi.fn()} onAnchorChange={vi.fn()} onAnchorDelete={vi.fn()} onAnchorAdd={vi.fn()} />,
    );
    const [minX, , width] = container.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number);
    const label = [...container.querySelectorAll('text')].find((el) => el.textContent === 'cardinal (s = 0)')!;
    expect(label.getAttribute('text-anchor')).toBe('end');
    expect(Number(label.getAttribute('x'))).toBeLessThanOrEqual(minX! + width!);
  });
});
