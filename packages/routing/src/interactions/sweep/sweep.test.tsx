import { afterEach, describe, it, expect, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { useGestureDispatcher } from '../dispatcher/useGestureDispatcher';
import { openPointerSession } from '../pointerSession';
import { createSweepAction, type SweepOptions } from './sweep';

const KEYS = ['a', 'b', 'c', 'd', 'e', 'f'];

// jsdom lays nothing out: each item is a 10px column, item `i` spanning x = 10i to 10i + 9.
function layOut(host: HTMLElement): void {
  document.elementFromPoint = (x: number) => host.querySelectorAll('[data-key]')[Math.floor(x / 10)] ?? host;
}

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

function Row({ sweep, actions = [], ownDrag }: {
  sweep: Omit<SweepOptions<string>, 'surface' | 'keyOf'> & Partial<Pick<SweepOptions<string>, 'keyOf'>>;
  actions?: Action[];
  ownDrag?: string;
}) {
  const registry = useActionsRegistry();
  const hostRef = useRef<HTMLDivElement | null>(null);
  registry?.register(createSweepAction({
    surface: () => hostRef.current,
    keyOf: (el) => (el as HTMLElement).dataset.key,
    ...sweep,
  }));
  for (const a of actions) registry?.register(a);
  useGestureDispatcher({ canvasRef: hostRef, actions: registry!, entriesById: new Map(), controls: 'take' });
  return (
    <div ref={hostRef} data-testid="row">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          data-key={k}
          onPointerDown={k === ownDrag ? (e) => { openPointerSession(e.currentTarget, e, {}); } : undefined}
        >{k}</button>
      ))}
    </div>
  );
}

function Harness({ children }: { children: React.ReactNode }) {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>{children}</ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}

function pointer(el: Element, type: string, x: number, init: PointerEventInit = {}): void {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, ...init }));
}

function setup(props: Parameters<typeof Row>[0]) {
  const utils = render(<Harness><Row {...props} /></Harness>);
  const row = utils.getByTestId('row');
  layOut(row);
  const at = (x: number) => document.elementFromPoint(x, 5)!;
  return { row, at };
}

describe('createSweepAction', () => {
  it('finds an item in a surface inside a shadow root, which the document hit-tests as the host', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const surface = document.createElement('div');
    const item = document.createElement('button');
    item.dataset.key = 'a';
    surface.append(item);
    shadow.append(surface);
    document.elementFromPoint = () => host;
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = () => item;
    const sweep = createSweepAction({ surface: () => surface, keyOf: (el) => (el as HTMLElement).dataset.key, begin: () => ({ enter: () => {} }) });
    expect(sweep.enabled?.({} as never, { x: 5, y: 5 })).toBe(true);
    host.remove();
  });

  it('finds an item forwarded through a closed outer shadow root', () => {
    const host = document.createElement('div');
    document.body.append(host);
    try {
      const closed = host.attachShadow({ mode: 'closed' });
      const innerHost = document.createElement('div');
      closed.append(innerHost);
      const forwarding = document.createElement('slot');
      forwarding.dataset.key = 'forwarded';
      innerHost.append(forwarding);
      const open = innerHost.attachShadow({ mode: 'open' });
      const surface = document.createElement('div');
      surface.append(document.createElement('slot'));
      open.append(surface);
      const item = document.createElement('button');
      host.append(item);
      (open as { elementFromPoint?: unknown }).elementFromPoint = () => item;
      const sweep = createSweepAction({
        surface: () => surface,
        keyOf: (el) => (el as HTMLElement).dataset.key,
        begin: () => ({ enter: () => {} }),
      });
      expect(sweep.enabled?.({} as never, { x: 5, y: 5 })).toBe(true);
    } finally {
      host.remove();
    }
  });

  it('reaches the items between the last move and the release point', () => {
    const entered: string[] = [];
    const { at } = setup({ sweep: { begin: () => ({ enter: (i) => entered.push(i.key) }) } });
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 12);
      pointer(at(5), 'pointerup', 47);
    });
    expect(entered).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('cancels when entering an item during release fails', () => {
    const failure = new Error('entry failed');
    const end = vi.fn();
    const { at } = setup({ sweep: {
      begin: () => ({ enter: ({ key }) => { if (key === 'c') throw failure; }, end }),
    } });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      act(() => {
        pointer(at(5), 'pointerdown', 5);
        pointer(at(5), 'pointermove', 13);
        pointer(at(5), 'pointerup', 25);
      });
      expect(end).toHaveBeenCalledExactlyOnceWith('cancel');
    } finally {
      logged.mockRestore();
    }
  });

  it('commits a release the page never saw at its last held point, entering nothing on the way back', () => {
    const entered: string[] = [];
    const end = vi.fn();
    const { at } = setup({ sweep: { begin: () => ({ enter: (i) => entered.push(i.key), end }) } });
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 15);
      // Released off the window: the next the page hears is a move with no button, far along the row.
      pointer(at(55), 'pointermove', 55, { buttons: 0 });
    });
    expect(entered).toEqual(['a', 'b']);
    expect(end.mock.calls).toEqual([['commit']]);
  });

  it('enters an item again after the drag leaves it for a gap and comes back', () => {
    const entered: string[] = [];
    const { row, at } = setup({ sweep: { begin: () => ({ enter: (i) => entered.push(i.key) }) } });
    const items = row.querySelectorAll('[data-key]');
    // x = 10 to 19 is a gap.
    document.elementFromPoint = (x: number) => (x >= 10 && x < 20 ? row : items[Math.floor(x / 10)] ?? row);
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 15);
      pointer(at(5), 'pointermove', 5);
      pointer(at(5), 'pointerup', 5);
    });
    expect(entered).toEqual(['a', 'a']);
  });

  it('enters the item an element under the pointer is re-keyed to', () => {
    const entered: string[] = [];
    const { at } = setup({ sweep: { begin: () => ({ enter: (i) => {
      entered.push(i.key);
      if (i.key === 'a') (i.element as HTMLElement).dataset.key = 'z';
    } }) } });
    act(() => {
      pointer(at(1), 'pointerdown', 1);
      pointer(at(1), 'pointermove', 9);
      pointer(at(1), 'pointerup', 9);
    });
    expect(entered).toEqual(['a', 'z']);
  });

  it('finds an item in the surface\'s own shadow root, and in a shadow root nested in an item', () => {
    const surface = document.body.appendChild(document.createElement('div'));
    const shadow = surface.attachShadow({ mode: 'open' });
    const a = shadow.appendChild(document.createElement('button'));
    a.dataset.key = 'a';
    const b = shadow.appendChild(document.createElement('div'));
    b.dataset.key = 'b';
    const inner = b.attachShadow({ mode: 'open' }).appendChild(document.createElement('span'));
    document.elementFromPoint = () => surface;
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = (x: number) => (x < 10 ? a : b);
    (b.shadowRoot as { elementFromPoint?: unknown }).elementFromPoint = () => inner;
    const keyOf = vi.fn((el: Element) => (el as HTMLElement).dataset.key);
    const sweep = createSweepAction({ surface: () => surface, keyOf, begin: () => ({ enter: () => {} }) });
    expect(sweep.enabled?.({} as never, { x: 5, y: 5 })).toBe(true);
    expect(sweep.enabled?.({} as never, { x: 15, y: 5 })).toBe(true);
    expect(keyOf).toHaveBeenCalledWith(inner);
    surface.remove();
  });

  it('finds light content slotted into a surface\'s shadow root', () => {
    const surface = document.body.appendChild(document.createElement('div'));
    const shadow = surface.attachShadow({ mode: 'open' });
    shadow.appendChild(document.createElement('div')).appendChild(document.createElement('slot'));
    const item = surface.appendChild(document.createElement('button'));
    item.dataset.key = 'a';
    const label = item.appendChild(document.createElement('span'));
    document.elementFromPoint = () => surface;
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = () => label;
    const sweep = createSweepAction({ surface: () => surface, keyOf: (el) => (el as HTMLElement).dataset.key, begin: () => ({ enter: () => {} }) });
    expect(sweep.enabled?.({} as never, { x: 5, y: 5 })).toBe(true);
    surface.remove();
  });

  it('finds an item slotted into a surface inside a shadow root', () => {
    const host = document.createElement('div');
    const item = document.createElement('button');
    item.dataset.key = 'a';
    host.append(item);
    document.body.append(host);
    const shadow = host.attachShadow({ mode: 'open' });
    const surface = document.createElement('div');
    surface.append(document.createElement('slot'));
    shadow.append(surface);
    document.elementFromPoint = () => host;
    (shadow as { elementFromPoint?: unknown }).elementFromPoint = () => item;
    const sweep = createSweepAction({ surface: () => surface, keyOf: (el) => (el as HTMLElement).dataset.key, begin: () => ({ enter: () => {} }) });
    expect(sweep.enabled?.({} as never, { x: 5, y: 5 })).toBe(true);
    host.remove();
  });

  it('enters the pressed item, then every item the drag crosses, in order', () => {
    const entered: string[] = [];
    const end = vi.fn();
    const { at } = setup({ sweep: { begin: () => ({ enter: (i) => entered.push(i.key), end }) } });
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 12);
      // One move jumping three items: the ones between are still reached.
      pointer(at(5), 'pointermove', 47);
      pointer(at(5), 'pointerup', 47);
    });
    expect(entered).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(end).toHaveBeenCalledWith('commit');
  });

  it('enters an item again when the drag comes back over it', () => {
    const entered: string[] = [];
    const { at } = setup({ sweep: { begin: () => ({ enter: (i) => entered.push(i.key) }) } });
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 15);
      pointer(at(5), 'pointermove', 5);
      pointer(at(5), 'pointerup', 5);
    });
    expect(entered).toEqual(['a', 'b', 'a']);
  });

  it('enters an item once however keyOf builds its key', () => {
    const entered: string[] = [];
    const { at } = setup({ sweep: {
      // A fresh object per call, as a grid's `{ row, col }` would be.
      keyOf: (el) => ({ k: (el as HTMLElement).dataset.key }) as unknown as string,
      begin: () => ({ enter: (i) => entered.push((i.key as unknown as { k: string }).k) }),
    } });
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 8);
      pointer(at(5), 'pointermove', 18);
      pointer(at(5), 'pointerup', 18);
    });
    expect(entered).toEqual(['a', 'b']);
  });

  it('hands begin the press: the item and the modifiers held', () => {
    const begin = vi.fn(() => ({ enter: () => {} }));
    const { at } = setup({ sweep: { begin } });
    act(() => {
      pointer(at(25), 'pointerdown', 25, { altKey: true });
      pointer(at(25), 'pointermove', 40, { altKey: true });
      pointer(at(25), 'pointerup', 40);
    });
    expect(begin).toHaveBeenCalledTimes(1);
    const [press] = begin.mock.calls[0] as unknown as [{ key: string; ctx: { modifiers: { alt: boolean } } }];
    expect(press.key).toBe('c');
    expect(press.ctx.modifiers.alt).toBe(true);
  });

  it('ends with cancel when the pointer is canceled', () => {
    const end = vi.fn();
    const { at } = setup({ sweep: { begin: () => ({ enter: () => {}, end }) } });
    act(() => {
      pointer(at(5), 'pointerdown', 5);
      pointer(at(5), 'pointermove', 25);
      pointer(at(5), 'pointercancel', 25);
    });
    expect(end).toHaveBeenCalledWith('cancel');
  });

  it('declines a press accepts refuses, and the next drag binding takes it', () => {
    const begin = vi.fn(() => ({ enter: () => {} }));
    const other = vi.fn(() => ({ onMove: () => {} }));
    const fallback: Action = {
      id: 'demo.drag', label: 'drag', defaultBinding: { kind: 'drag' }, invoker: { timing: 'ongoing', start: other },
    };
    const { at } = setup({ sweep: { begin, accepts: (i) => i.key !== 'b' }, actions: [fallback] });
    act(() => { pointer(at(15), 'pointerdown', 15); pointer(at(15), 'pointermove', 40); pointer(at(15), 'pointerup', 40); });
    expect(begin).not.toHaveBeenCalled();
    expect(other).toHaveBeenCalledTimes(1);
  });

  it('hands the drag to the next binding when begin declines it', () => {
    let other = 0;
    const fallback: Action = {
      id: 'demo.drag', label: 'drag', defaultBinding: { kind: 'drag' },
      invoker: { timing: 'ongoing', start: () => { other++; return { onMove: () => {} }; } },
    };
    const { at } = setup({ sweep: { begin: () => null }, actions: [fallback] });
    act(() => { pointer(at(5), 'pointerdown', 5); pointer(at(5), 'pointermove', 30); pointer(at(5), 'pointerup', 30); });
    expect(other).toBe(1);
  });

  it('runs either the sweep or a drag that outranks it, never both', () => {
    const ran = { sweep: 0, shifted: 0 };
    const shiftDrag: Action = {
      id: 'demo.shiftDrag', label: 'shift drag',
      defaultBinding: { kind: 'drag', mods: { shift: true } },
      invoker: { timing: 'ongoing', start: () => { ran.shifted++; return { onMove: () => {} }; } },
    };
    const { at } = setup({ sweep: { begin: () => { ran.sweep++; return { enter: () => {} }; } }, actions: [shiftDrag] });
    act(() => {
      pointer(at(5), 'pointerdown', 5, { shiftKey: true });
      pointer(at(5), 'pointermove', 30, { shiftKey: true });
      pointer(at(5), 'pointerup', 30, { shiftKey: true });
    });
    expect(ran).toEqual({ sweep: 0, shifted: 1 });
    act(() => { pointer(at(5), 'pointerdown', 5); pointer(at(5), 'pointermove', 30); pointer(at(5), 'pointerup', 30); });
    expect(ran).toEqual({ sweep: 1, shifted: 1 });
  });

  it("does not start from an item that runs a drag of its own", () => {
    const begin = vi.fn(() => ({ enter: () => {} }));
    const { at } = setup({ sweep: { begin }, ownDrag: 'a' });
    act(() => { pointer(at(5), 'pointerdown', 5); pointer(at(5), 'pointermove', 30); pointer(at(5), 'pointerup', 30); });
    expect(begin).not.toHaveBeenCalled();
  });
});
