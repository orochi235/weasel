import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import type { Dispatcher } from '@weasel-js/routing';
import { PointerContextProvider, createPointerStore } from '@weasel-js/routing/react';
import type { View } from 'core/viewport/view';
import { usePublishPointer } from '../../input/usePublishPointer';
import { GestureReason } from './GestureReason';
import { useHostAnchor } from './useHostAnchor';
import { useHudPointer, type HudPointer } from './useHudPointer';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** A container in a same-origin popout. */
function popout(): { container: HTMLElement; doc: Document; view: Window } {
  const win = document.body.appendChild(document.createElement('iframe')).contentWindow!;
  const doc = win.document;
  return { container: doc.body.appendChild(doc.createElement('div')), doc, view: win };
}

const at = (doc: Document, type: string, clientX: number, clientY: number, init: PointerEventInit = {}) => {
  act(() => { doc.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, buttons: 1, ...init })); });
};

const VIEW: { current: View } = { current: { x: 0, y: 0, scale: { x: 1, y: 1 } } };

it('a held pointer is published as it crosses the popout its surface is in', () => {
  const { container, doc } = popout();
  const store = createPointerStore();
  const el = doc.createElement('div');
  container.append(el);
  function Surface() {
    usePublishPointer({ current: el }, (_id, x, y) => ({ world: { x, y }, viewId: null }));
    return null;
  }
  render(<PointerContextProvider store={store}><Surface /></PointerContextProvider>, { container: container.appendChild(doc.createElement('div')) });
  fireEvent.pointerDown(el, { pointerId: 1, buttons: 1 });
  at(doc, 'pointermove', 30, 40);
  expect(store.get()?.world).toEqual({ x: 30, y: 40 });
});

it('a HUD follows the pointer of the popout its canvas is in, and not the opener', () => {
  const { container, doc } = popout();
  const seen: HudPointer['client'][] = [];
  const canvasRef = createRef<HTMLCanvasElement>();
  function Hud() {
    useHudPointer(canvasRef, VIEW, undefined, (p) => { seen.push(p.client); });
    return <canvas ref={canvasRef} />;
  }
  render(<Hud />, { container });
  at(document, 'pointermove', 1, 2);
  at(doc, 'pointermove', 10, 20);
  expect(seen).toEqual([{ x: 10, y: 20 }]);
});

it('a reason uses the popout canvas in the inverse coordinate map', () => {
  const { container, doc } = popout();
  const subs = new Set<() => void>();
  const dispatcher = {
    inFlight: () => new Map([['g', { overlay: () => [{ kind: 'reason', at: { x: 0, y: 0 }, text: 'No' }] }]]),
    subscribe: (fn: () => void) => { subs.add(fn); return () => subs.delete(fn); },
  } as unknown as Dispatcher;
  const { queryByRole } = render(
    <GestureReason dispatcher={dispatcher} canvasRef={{ current: doc.createElement('canvas') }} viewRef={VIEW}
      worldToClient={(el) => el.ownerDocument === doc ? [100, 50] : null} />,
    { container },
  );
  act(() => { for (const fn of subs) fn(); });
  expect(queryByRole('status')?.style.left).toBe('114px');
});

it('an anchored panel follows a scroll of the popout it is in', async () => {
  const { container, doc, view } = popout();
  let top = 10;
  const host = doc.body.appendChild(doc.createElement('div'));
  host.getBoundingClientRect = () => ({ x: 0, y: top, left: 0, top, width: 100, height: 40, right: 100, bottom: top + 40 }) as DOMRect;
  let style: { top?: number } | null = null;
  function Panel() {
    const anchor = useHostAnchor(() => host, { align: { x: 'start', y: 'start' }, offset: { x: 0, y: 0 } });
    style = anchor.style;
    return <div ref={anchor.ref} />;
  }
  render(<Panel />, { container });
  await act(async () => { await frame(); });
  expect(style).toMatchObject({ top: 10 });
  top = 60;
  fireEvent.scroll(view);
  await act(async () => { await frame(); });
  expect(style).toMatchObject({ top: 60 });
});

it('flips the reason inside a narrow popout viewport', () => {
  const { container, doc, view } = popout();
  Object.defineProperty(view, 'innerWidth', { value: 180 });
  const rect = HTMLDivElement.prototype.getBoundingClientRect;
  const measure = vi.spyOn((view as Window & typeof globalThis).HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.getAttribute('role') !== 'status') return rect.call(this);
    const left = Number.parseFloat(this.style.left) || 0;
    const top = Number.parseFloat(this.style.top) || 0;
    return { left, top, width: 80, height: 20 } as DOMRect;
  });
  const dispatcher = {
    inFlight: () => new Map([['g', { overlay: () => [{ kind: 'reason', at: { x: 0, y: 0 }, text: 'No' }] }]]),
    subscribe: () => () => {},
  } as unknown as Dispatcher;
  try {
    const { queryByRole } = render(
      <GestureReason dispatcher={dispatcher} canvasRef={{ current: doc.createElement('canvas') }} viewRef={VIEW}
        worldToClient={() => [160, 45]} />,
      { container },
    );
    expect(queryByRole('status')?.style.left).toBe('66px');
  } finally {
    measure.mockRestore();
  }
});
