import { afterEach, describe, expect, it } from 'vitest';
import { type ReactNode, useRef } from 'react';
import { act, cleanup, createEvent, fireEvent, render } from '@testing-library/react';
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

type PointerKind = 'pointerMove' | 'pointerDown' | 'pointerUp' | 'pointerCancel' | 'pointerLeave';

function pointerAt(
  kind: PointerKind, el: Element | Document, clientX: number, clientY: number, buttons = 0, pointerId = 1,
) {
  const ev = createEvent[kind](el, { pointerId, buttons });
  Object.defineProperty(ev, 'clientX', { value: clientX });
  Object.defineProperty(ev, 'clientY', { value: clientY });
  fireEvent(el, ev);
}

function moveAt(el: Element | Document, clientX: number, clientY: number, buttons = 0, pointerId = 1) {
  pointerAt('pointerMove', el, clientX, clientY, buttons, pointerId);
}

/** Hit-test client points as `at` says, as jsdom has no layout to do it. */
function hitTest(at: (x: number, y: number) => Element | null): () => void {
  Object.defineProperty(document, 'elementFromPoint', { value: at, configurable: true });
  return () => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; };
}

afterEach(() => {
  cleanup();
  delete (document as { elementFromPoint?: unknown }).elementFromPoint;
});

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

  it('lets the latest publisher own a point the store kept as unchanged (D15)', () => {
    const store = createPointerStore();
    const r = render(
      <PointerContextProvider store={store}>
        <Surface viewId={null} testId="first" />
        <Surface viewId={null} testId="second" />
      </PointerContextProvider>,
    );
    fireEvent.pointerDown(r.getByTestId('first'), { pointerId: 1, buttons: 1 });
    moveAt(document.body, 300, 8, 1, 1);
    moveAt(r.getByTestId('second'), 300, 8, 0, 2);
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: null });
  });

  it('leaves alone what a subscriber wrote while it published (D26)', () => {
    const { store, a } = mount();
    const host = { world: { x: 0, y: 0 }, viewId: 'host' };
    store.subscribe(() => { if (store.get()?.viewId === 'a') store.set(host); });
    moveAt(a, 20, 40);
    expect(store.get()).toEqual(host);
    fireEvent.pointerLeave(a, { pointerId: 1 });
    expect(store.get()).toEqual(host);
    cleanup();
    expect(store.get()).toEqual(host);
  });

  it('clears a captured drag released off the element, wherever its events were targeted (D13)', () => {
    const { store, a } = mount();
    hitTest((x) => (x >= 100 ? document.body : a));
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    // Captured: the moves and the release off the element still target it.
    moveAt(a, 300, 8, 1);
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: 'a' });
    pointerAt('pointerUp', a, 300, 8);
    expect(store.get()).toBeNull();
  });

  it('keeps a captured drag released over the element', () => {
    const { store, a } = mount();
    hitTest((x) => (x >= 100 ? document.body : a));
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    moveAt(a, 300, 8, 1);
    moveAt(a, 20, 40, 1);
    pointerAt('pointerUp', a, 20, 40);
    expect(store.get()).toEqual({ world: { x: 10, y: 20 }, viewId: 'a' });
  });

  it('clears a pointer canceled over the element (D16)', () => {
    const { store, a } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    moveAt(a, 20, 40, 1);
    fireEvent.pointerCancel(a, { pointerId: 1 });
    expect(store.get()).toBeNull();
  });

  it('keeps a drag with the inner surface holding it, whichever mounted first (D25)', () => {
    const store = createPointerStore();
    const tree = (inner: boolean) => (
      <PointerContextProvider store={store}>
        <Surface viewId="outer">{inner && <Surface viewId="inner" />}</Surface>
      </PointerContextProvider>
    );
    const r = render(tree(false));
    r.rerender(tree(true));
    fireEvent.pointerDown(r.getByTestId('inner'), { pointerId: 1, buttons: 1 });
    moveAt(document.body, 300, 8, 1);
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: 'inner' });
  });

  it('keeps a drag with the surface holding it as it crosses a sibling surface (D28)', () => {
    const { store, a, b } = mount();
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    moveAt(b, 20, 40, 1);
    expect(store.get()).toEqual({ world: { x: 10, y: 20 }, viewId: 'a' });
    moveAt(document.body, 300, 8, 1);
    expect(store.get()?.viewId).toBe('a');
  });

  it('hears a held drag over an element that stops its moves propagating (D32)', () => {
    const { store, a } = mount();
    const stopper = document.body.appendChild(document.createElement('div'));
    stopper.addEventListener('pointermove', (e) => { e.stopPropagation(); });
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    moveAt(stopper, 300, 8, 1);
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: 'a' });
    stopper.remove();
  });

  it('follows its element into the document it is adopted into (D20)', () => {
    const { store, a } = mount();
    const doc = document.body.appendChild(document.createElement('iframe')).contentWindow!.document;
    const home = a.parentNode!;
    const next = a.nextSibling;
    doc.body.append(a);
    fireEvent.pointerDown(a, { pointerId: 1, buttons: 1 });
    act(() => {
      doc.body.dispatchEvent(new PointerEvent('pointermove', {
        clientX: 300, clientY: 8, pointerId: 1, buttons: 1, bubbles: true,
      }));
    });
    expect(store.get()).toEqual({ world: { x: 150, y: 4 }, viewId: 'a' });
    home.insertBefore(a, next);
  });

  it('agrees with the publishing rules over random walks across nested and sibling surfaces', () => {
    type Spot = 'I' | 'O' | 'S' | 'out';
    /** The surfaces over each spot, innermost first. */
    const chain: Record<Spot, string[]> = { I: ['I', 'O'], O: ['O'], S: ['S'], out: [] };
    const base: Record<Spot, number> = { I: 10, O: 20, S: 30, out: 40 };
    const spots: Spot[] = ['I', 'O', 'S', 'out'];
    function Pub({ name, children }: { name: string; children?: ReactNode }) {
      const ref = useRef<HTMLDivElement>(null);
      usePublishPointer(ref, (_id, x) => ({ world: { x, y: 0 }, viewId: name }));
      return <div ref={ref} data-testid={name}>{children}</div>;
    }
    for (let seed = 1; seed <= 40; seed++) {
      let state = seed * 2654435761;
      const rand = (n: number): number => {
        state = (state ^ (state << 13)) >>> 0;
        state = (state ^ (state >>> 17)) >>> 0;
        state = (state ^ (state << 5)) >>> 0;
        return state % n;
      };
      const store = createPointerStore();
      const r = render(
        <PointerContextProvider store={store}>
          <Pub name="O"><Pub name="I" /></Pub>
          <Pub name="S" />
          <div data-testid="out" />
        </PointerContextProvider>,
      );
      const el = (spot: Spot) => r.getByTestId(spot);
      hitTest((x) => el(spots.find((s) => x >= base[s] && x < base[s] + 2) ?? 'out'));
      let loc: Spot = 'out';
      let x = base.out;
      let holders: string[] = [];
      /** What the store should hold: who published it, at what client x. */
      const model: { expected: { name: string; x: number } | null } = { expected: null };
      const pub = (name: string) => { model.expected = { name, x }; };
      const log: string[] = [];
      for (let step = 0; step < 30; step++) {
        const op = rand(4);
        if (op === 0 && holders.length === 0 && loc !== 'out') {
          log.push(`down ${loc}`);
          pointerAt('pointerDown', el(loc), x, 0, 1);
          holders = chain[loc];
        } else if (op === 1 && holders.length > 0) {
          log.push(`up ${loc}`);
          pointerAt('pointerUp', el(loc), x, 0);
          if (model.expected && !chain[loc].includes(model.expected.name)) model.expected = null;
          holders = [];
        } else if (op === 2 && holders.length > 0 && rand(3) === 0) {
          log.push(`cancel ${loc}`);
          pointerAt('pointerCancel', el(loc), x, 0);
          model.expected = null;
          holders = [];
        } else {
          const to = spots[rand(4)]!;
          x = base[to] + rand(2);
          log.push(`move ${to} ${x}`);
          const buttons = holders.length > 0 ? 1 : 0;
          for (const left of chain[loc].filter((s) => !chain[to].includes(s))) {
            pointerAt('pointerLeave', el(left as Spot), x, 0, buttons);
            if (holders.length > 0) pub(holders[0]!);
            else if (model.expected?.name === left) model.expected = null;
          }
          moveAt(el(to), x, 0, buttons);
          if (holders.length > 0) pub(holders[0]!);
          else if (chain[to][0]) pub(chain[to][0]);
          loc = to;
        }
        const want = model.expected;
        expect(store.get(), `seed ${seed}: ${log.join(', ')}`)
          .toEqual(want && { world: { x: want.x, y: 0 }, viewId: want.name });
      }
      cleanup();
    }
  });
});
