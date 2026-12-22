import { describe, expect, it } from 'vitest';
import { type ReactNode, useRef } from 'react';
import { createEvent, fireEvent, render } from '@testing-library/react';
import { PointerContextProvider, createPointerStore } from '@weasel-js/routing/react';
import { usePublishPointer } from './usePublishPointer';

function Surface({ viewId, testId = viewId ?? 'none', children }: {
  viewId: string | null; testId?: string; children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  usePublishPointer(ref, (_id, x, y) => ({ world: { x: x / 2, y: y / 2 }, viewId }));
  return <div ref={ref} data-testid={testId}>{children}</div>;
}

function mount() {
  const store = createPointerStore();
  const r = render(
    <PointerContextProvider store={store}>
      <Surface viewId="a" />
      <Surface viewId="b" />
    </PointerContextProvider>,
  );
  return { store, a: r.getByTestId('a'), b: r.getByTestId('b') };
}

function moveAt(el: Element | Document, clientX: number, clientY: number, buttons = 0, pointerId = 1) {
  const ev = createEvent.pointerMove(el, { pointerId, buttons });
  Object.defineProperty(ev, 'clientX', { value: clientX });
  Object.defineProperty(ev, 'clientY', { value: clientY });
  fireEvent(el, ev);
}

describe('usePublishPointer', () => {
  it('publishes the innermost view when nested surfaces share a pointer store', () => {
    const store = createPointerStore();
    const r = render(
      <PointerContextProvider store={store}>
        <Surface viewId="outer"><Surface viewId="inner" /></Surface>
      </PointerContextProvider>,
    );
    moveAt(r.getByTestId('inner'), 20, 40);
    expect(store.get()?.viewId).toBe('inner');
    moveAt(r.getByTestId('outer'), 20, 40);
    expect(store.get()?.viewId).toBe('outer');
  });

  it('clears its pointer when its surface unmounts under it', () => {
    const store = createPointerStore();
    const r = render(<PointerContextProvider store={store}><Surface viewId="a" /></PointerContextProvider>);
    moveAt(r.getByTestId('a'), 20, 40);
    r.rerender(<PointerContextProvider store={store}>{null}</PointerContextProvider>);
    expect(store.get()).toBeNull();
  });

  it("leaves another view's pointer when its surface unmounts", () => {
    const { store, b } = mount();
    moveAt(b, 20, 40);
    const r2 = render(<PointerContextProvider store={store}><Surface viewId="c" /></PointerContextProvider>);
    r2.unmount();
    expect(store.get()?.viewId).toBe('b');
  });

  it("leaves another surface's pointer when its surface unmounts, with no view ids to tell them apart", () => {
    const store = createPointerStore();
    const both = (second: boolean) => (
      <PointerContextProvider store={store}>
        <Surface viewId={null} testId="first" />
        {second && <Surface viewId={null} testId="second" />}
      </PointerContextProvider>
    );
    const r = render(both(true));
    moveAt(r.getByTestId('second'), 4, 4);
    moveAt(r.getByTestId('first'), 20, 40);
    r.rerender(both(false));
    expect(store.get()).toEqual({ world: { x: 10, y: 20 }, viewId: null });
  });

  it("publishes only the held pointer's moves outside the element, not another pointer hovering elsewhere", () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    moveAt(a, 20, 40, 1);
    moveAt(document.body, 300, 8, 0, 2);
    expect(store.get()).toEqual({ world: { x: 10, y: 20 }, viewId: 'a' });
  });

  it('publishes the located point and clears on a free leave', () => {
    const { store, a } = mount();
    moveAt(a, 20, 40);
    expect(store.get()).toEqual({ world: { x: 10, y: 20 }, viewId: 'a' });
    fireEvent.pointerLeave(a, { pointerId: 1 });
    expect(store.get()).toBeNull();
  });

  it('keeps reporting a press that began on the element once it leaves', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    fireEvent.pointerLeave(a, { pointerId: 1, buttons: 1 });
    expect(store.get()).not.toBeNull();
    moveAt(document.body, 300, 8, 1);
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: 'a' });
  });

  it('clears once a press that left the element is released outside it', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    fireEvent.pointerLeave(a, { pointerId: 1, buttons: 1 });
    moveAt(document.body, 300, 8, 1);
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    expect(store.get()).toBeNull();
  });

  it('clears a released outside pointer while another pointer remains held', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    fireEvent.pointerDown(a, { pointerId: 2, buttons: 1 });
    fireEvent.pointerLeave(a, { pointerId: 1, buttons: 1 });
    moveAt(a, 20, 40, 1, 2);
    moveAt(document.body, 300, 8, 1, 1);
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: 'a' });
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    expect(store.get()).toBeNull();
  });

  it('clears once a press that left the element is canceled outside it', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    fireEvent.pointerLeave(a, { pointerId: 1, buttons: 1 });
    moveAt(document.body, 300, 8, 1);
    fireEvent.pointerCancel(document.body, { pointerId: 1 });
    expect(store.get()).toBeNull();
  });

  it('clears once a press that left the element ends in a release the document never saw', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    fireEvent.pointerLeave(a, { pointerId: 1, buttons: 1 });
    moveAt(document.body, 300, 8, 1);
    // Released off the window; the next move over the page has no button down.
    moveAt(document.body, 280, 8, 0);
    expect(store.get()).toBeNull();
  });

  it('keeps the pointer of a press released over the element', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    moveAt(a, 20, 40, 1);
    fireEvent.pointerUp(a, { pointerId: 1 });
    expect(store.get()).toEqual({ world: { x: 10, y: 20 }, viewId: 'a' });
  });

  it("does not clear another view's pointer when it leaves", () => {
    const { store, a, b } = mount();
    moveAt(a, 2, 2);
    moveAt(b, 6, 6);
    fireEvent.pointerLeave(a, { pointerId: 1 });
    expect(store.get()).toEqual({ world: { x: 3, y: 3 }, viewId: 'b' });
  });

  it('publishes from an element that mounts after the hook first ran', () => {
    const store = createPointerStore();
    function Late({ show }: { show: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      usePublishPointer(ref, (_id, x, y) => ({ world: { x, y }, viewId: 'late' }));
      return show ? <div ref={ref} data-testid="late" /> : null;
    }
    const r = render(<PointerContextProvider store={store}><Late show={false} /></PointerContextProvider>);
    r.rerender(<PointerContextProvider store={store}><Late show /></PointerContextProvider>);
    moveAt(r.getByTestId('late'), 4, 6);
    expect(store.get()).toEqual({ world: { x: 4, y: 6 }, viewId: 'late' });
  });
});
