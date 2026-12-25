/** A control a Suspense boundary hides and shows again: its layout effects are torn down and run again, its passive ones are not. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { memo, StrictMode, useRef, type ReactNode, type RefObject } from 'react';
import { Hideable } from '@weasel-js/react/testing/hideable';
import type { ControlDrag } from './controlDrag';
import { useControlDrags } from './useControlDrags';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const press = (on: Element): void => {
  act(() => {
    on.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: 0, clientY: 0 }));
  });
  act(() => {
    on.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, button: 0, buttons: 0, clientX: 0, clientY: 0 }));
  });
};

function begins(log: string[]): readonly ControlDrag[] {
  return [{ id: 'a', label: 'a', opens: 'press', begin: () => { log.push('begin'); return { move: () => {}, end: () => {} }; } }];
}

/** Net `pointerdown` listeners on each element. */
function countListeners(): Map<EventTarget, number> {
  const net = new Map<EventTarget, number>();
  const add = EventTarget.prototype.addEventListener;
  const remove = EventTarget.prototype.removeEventListener;
  vi.spyOn(EventTarget.prototype, 'addEventListener').mockImplementation(function (this: EventTarget, type, ...rest) {
    if (type === 'pointerdown') net.set(this, (net.get(this) ?? 0) + 1);
    return add.call(this, type, ...rest);
  });
  vi.spyOn(EventTarget.prototype, 'removeEventListener').mockImplementation(function (this: EventTarget, type, ...rest) {
    if (type === 'pointerdown') net.set(this, (net.get(this) ?? 0) - 1);
    return remove.call(this, type, ...rest);
  });
  return net;
}

let renders = 0;

/** A control on its own element, whose props never change. */
const Own = memo(function Own({ drags }: { drags: readonly ControlDrag[] }) {
  renders++;
  const ref = useRef<HTMLDivElement | null>(null);
  useControlDrags(ref, drags);
  return <div ref={ref} data-testid="root" />;
});

/** A control listening on an element its parent owns, above it inside the boundary. */
const Inner = memo(function Inner({ root, drags }: { root: RefObject<HTMLDivElement | null>; drags: readonly ControlDrag[] }) {
  useControlDrags(root, drags);
  return null;
});
const Parent = memo(function Parent({ drags }: { drags: readonly ControlDrag[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  return <div ref={ref} data-testid="root"><Inner root={ref} drags={drags} /></div>;
});

function mount(control: (drags: readonly ControlDrag[]) => ReactNode, strict = false) {
  const log: string[] = [];
  const drags = begins(log);
  const tree = (hidden: boolean) => {
    const t = <Hideable hidden={hidden}>{control(drags)}</Hideable>;
    return strict ? <StrictMode>{t}</StrictMode> : t;
  };
  const view = render(tree(false));
  return {
    log,
    root: () => view.getByTestId('root'),
    hide: () => view.rerender(tree(true)),
    show: () => view.rerender(tree(false)),
    unmount: () => view.unmount(),
  };
}

describe('useControlDrags behind a Suspense boundary', () => {
  it.each([
    ['its own element', (drags: readonly ControlDrag[]) => <Own drags={drags} />],
    ["a parent's element", (drags: readonly ControlDrag[]) => <Parent drags={drags} />],
  ])('takes a drag on %s after it is hidden and shown again, with no render of its own', (_, control) => {
    const h = mount(control);
    h.hide();
    h.show();
    press(h.root());
    expect(h.log).toEqual(['begin']);
  });

  it('does the same in StrictMode, and renders no extra time on the first mount', () => {
    renders = 0;
    const h = mount((drags) => <Own drags={drags} />, true);
    // StrictMode calls the component twice for its one render.
    expect(renders).toBe(2);
    press(h.root());
    h.hide();
    h.show();
    press(h.root());
    expect(h.log).toEqual(['begin', 'begin']);
  });

  it('hears nothing while hidden, and leaves no listener when removed while hidden', () => {
    const net = countListeners();
    const h = mount((drags) => <Own drags={drags} />);
    const root = h.root();
    expect(net.get(root)).toBe(1);
    h.hide();
    expect(net.get(root)).toBe(0);
    h.unmount();
    expect(net.get(root)).toBe(0);
    press(root);
    expect(h.log).toEqual([]);
  });
});
