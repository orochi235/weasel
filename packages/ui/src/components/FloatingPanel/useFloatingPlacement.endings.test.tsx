/** Every way a drag of a floating box ends, wherever its handler sits, and what each tells the box's owner. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useControlDrags } from '@weasel-js/routing/react';
import type { FloatingPlacement } from 'windease';
import { useFloatingPlacement } from './useFloatingPlacement';

const realRO = globalThis.ResizeObserver;

beforeEach(() => {
  globalThis.ResizeObserver = class {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) { this.#cb = cb; }
    observe(target: Element) {
      const [width, height] = target.hasAttribute('data-panel') ? [100, 40] : [400, 300];
      this.#cb([{ target, contentRect: { width, height, x: 0, y: 0, top: 0, left: 0 } } as ResizeObserverEntry], this);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = realRO;
});

/** A control with a drag of its own. */
function Knob() {
  const ref = useRef<HTMLDivElement>(null);
  useControlDrags(ref, [{ id: 'knob', label: 'Knob', opens: 'press', begin: () => ({ move: () => {}, end: () => {} }) }]);
  return <div ref={ref} data-testid="knob" />;
}

function setup() {
  const onChange = vi.fn<(next: FloatingPlacement) => void>();
  const clicked = vi.fn();
  function Page() {
    const ref = useRef<HTMLDivElement>(null);
    const [placement, setPlacement] = useState<FloatingPlacement>({ x: 0, y: 0, anchor: 'top-left' });
    const { style, startDrag, dragging } = useFloatingPlacement({
      panelRef: ref, placement, onPlacementChange: (next) => { onChange(next); setPlacement(next); },
    });
    const bar = <div data-testid={dragging ? 'dragging' : 'bar'} onPointerDown={startDrag} onClick={clicked} key={String(dragging)}>bar</div>;
    return <div><div data-panel="" data-testid="panel" ref={ref} style={style}>{bar}<div onPointerDown={startDrag}><Knob /></div></div></div>;
  }
  const { unmount } = render(<Page />);
  const left = () => screen.getByTestId('panel').style.left;
  return { onChange, clicked, left, unmount };
}

const at = (x: number, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientX: x, clientY: 100 });
const bar = () => screen.getByText('bar');
const move = (x: number) => fireEvent.pointerMove(document, at(x));
const release = (x: number) => fireEvent.pointerUp(document, at(x, 0));

describe('a drag of a floating box by a bar inside it', () => {
  it('is reported once at its release, though the bar pressed is drawn again', () => {
    const { onChange, left } = setup();
    const began = bar();
    fireEvent.pointerDown(began, at(100));
    move(150);
    expect(began.isConnected).toBe(false);
    expect(screen.queryByTestId('dragging')).not.toBeNull();
    move(200);
    expect(left()).toBe('112px');
    release(200);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(left()).toBe('112px');
    expect(screen.queryByTestId('dragging')).toBeNull();
  });

  it('does not start from a control inside it that drags', () => {
    const { onChange, left } = setup();
    fireEvent.pointerDown(screen.getByTestId('knob'), at(100));
    move(200);
    expect(left()).toBe('12px');
    release(200);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('let go in place moves nothing and leaves the click', () => {
    const { onChange, clicked, left } = setup();
    fireEvent.pointerDown(bar(), at(100));
    release(102);
    fireEvent.click(bar());
    expect([onChange.mock.calls.length, clicked.mock.calls.length, left()]).toEqual([0, 1, '12px']);
  });

  it.each<[string, () => void]>([
    ['Escape', () => { fireEvent.keyDown(document.body, { key: 'Escape' }); }],
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
    ['a new press of the same pointer', () => { fireEvent.pointerDown(document.body, at(0)); }],
  ])('interrupted by %s puts the box back, and the rest of the gesture moves nothing', (_, interrupt) => {
    const { onChange, left } = setup();
    fireEvent.pointerDown(bar(), at(100));
    move(200);
    interrupt();
    expect(left()).toBe('12px');
    expect(screen.queryByTestId('dragging')).toBeNull();
    move(250);
    release(250);
    expect(left()).toBe('12px');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('never starts from a release the page did not see, wherever the pointer comes back', () => {
    const { onChange, left } = setup();
    fireEvent.pointerDown(bar(), at(100));
    fireEvent.pointerMove(document, at(200, 0));
    expect([onChange.mock.calls.length, left()]).toEqual([0, '12px']);
  });

  it('leaves the box where it was last moved for a release the page did not see', () => {
    const { onChange, left } = setup();
    fireEvent.pointerDown(bar(), at(100));
    move(200);
    fireEvent.pointerMove(document, at(290, 0));
    expect([onChange.mock.calls.length, left()]).toEqual([1, '112px']);
  });

  it('ends with the box, reporting nothing', () => {
    const { onChange, unmount } = setup();
    fireEvent.pointerDown(bar(), at(100));
    move(200);
    unmount();
    release(200);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([['dragged', 150], ['only pressed', 101]])('gives way to a second finger, the first having %s', (_, first) => {
    const { onChange, left } = setup();
    const finger = (pointerId: number, x: number, buttons = 1) => ({ ...at(x, buttons), pointerId, pointerType: 'touch' });
    fireEvent.pointerDown(bar(), finger(1, 100));
    fireEvent.pointerMove(document, finger(1, first));
    fireEvent.pointerDown(bar(), finger(2, 100));
    expect(left()).toBe('12px');
    fireEvent.pointerMove(document, finger(1, 300));
    expect(left()).toBe('12px');
    fireEvent.pointerMove(document, finger(2, 220));
    fireEvent.pointerUp(document, finger(1, 300, 0));
    expect([onChange.mock.calls.length, left()]).toEqual([0, '132px']);
    fireEvent.pointerUp(document, finger(2, 220, 0));
    expect([onChange.mock.calls.length, left()]).toEqual([1, '132px']);
  });
});
