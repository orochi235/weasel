import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { memo, StrictMode, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { KitSettingsProvider } from '@weasel-js/react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { useGestureDispatcher } from '../dispatcher/useGestureDispatcher';
import { openPointerSession } from '../pointerSession';
import { createSweepDrag } from '../sweep';
import type { ControlDrag, ControlDragRun } from './controlDrag';
import { useControlDrags } from './useControlDrags';

afterEach(cleanup);

function Root({ id = 'root', drags, children }: { id?: string; drags: readonly ControlDrag[]; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useControlDrags(ref, drags);
  return <div ref={ref} data-testid={id}>{children}</div>;
}

const fire = (on: Element, type: string, x: number, init: PointerEventInit = {}): void => {
  act(() => {
    on.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 0, ...init }));
  });
};

/** A drag logging all it hears. */
function logged(log: string[], id: string, opens: ControlDrag['opens'], over: Partial<ControlDrag & ControlDragRun> = {}): ControlDrag {
  return {
    id, label: id, opens,
    begin: (press) => {
      log.push(`${id} begin ${(press.element as HTMLElement).tagName} ${press.at.x}`);
      return {
        move: (at, ctx) => { log.push(`${id} move ${at.x}${ctx.modifiers.shift ? ' shift' : ''}`); },
        end: (how, release) => { log.push(`${id} ${how}${release ? ` ${release.at.x} ${release.moved}` : ''}`); },
        ...(over.live ? { live: over.live } : {}),
      };
    },
    ...(over.begin ? { begin: over.begin } : {}),
  };
}

describe('useControlDrags', () => {
  it("a 'press' drag follows the pointer from its first move, and is told where it was released", () => {
    const log: string[] = [];
    const { getByRole } = render(<Root drags={[logged(log, 'a', 'press')]}><button type="button" /></Root>);
    const b = getByRole('button');
    fire(b, 'pointerdown', 10);
    fire(b, 'pointermove', 10);
    fire(b, 'pointermove', 11);
    fire(b, 'pointerup', 14);
    fire(b, 'pointerdown', 10);
    fire(b, 'pointerup', 10);
    expect(log).toEqual(['a begin BUTTON 10', 'a move 11', 'a commit 14 true', 'a begin BUTTON 10', 'a commit 10 false']);
  });

  it("a 'travel' drag begins at the press, hears no move short of the threshold, and is canceled by a click", () => {
    const log: string[] = [];
    const { getByTestId } = render(<Root drags={[logged(log, 'a', 'travel')]} />);
    const root = getByTestId('root');
    fire(root, 'pointerdown', 10);
    fire(root, 'pointermove', 12);
    fire(root, 'pointerup', 12);
    expect(log).toEqual(['a begin DIV 10', 'a cancel']);
    log.length = 0;
    fire(root, 'pointerdown', 10);
    fire(root, 'pointermove', 12);
    fire(root, 'pointermove', 15);
    fire(root, 'pointermove', 11);
    fire(root, 'pointerup', 11);
    expect(log).toEqual(['a begin DIV 10', 'a move 15', 'a move 11', 'a commit 11 false']);
  });

  it("a 'travel' drag released past the threshold with no move between commits there", () => {
    const log: string[] = [];
    const { getByTestId } = render(<Root drags={[logged(log, 'a', 'travel')]} />);
    fire(getByTestId('root'), 'pointerdown', 10);
    fire(getByTestId('root'), 'pointerup', 60);
    expect(log).toEqual(['a begin DIV 10', 'a commit 60 true']);
  });

  // The pointer came up over another window, so where it comes back says nothing of where it was let go.
  it("cancels a 'travel' drag short of the threshold whose release was missed, wherever the pointer comes back", () => {
    const log: string[] = [];
    const { getByTestId } = render(<Root drags={[logged(log, 'a', 'travel')]} />);
    fire(getByTestId('root'), 'pointerdown', 10);
    fire(getByTestId('root'), 'pointermove', 60, { buttons: 0 });
    expect(log).toEqual(['a begin DIV 10', 'a cancel']);
    log.length = 0;
    fire(getByTestId('root'), 'pointerdown', 10);
    fire(getByTestId('root'), 'pointermove', 20);
    fire(getByTestId('root'), 'pointermove', 60, { buttons: 0 });
    expect(log).toEqual(['a begin DIV 10', 'a move 20', 'a commit 60 true']);
  });

  it.each<[string, ControlDrag['opens'], number[], () => void, string]>([
    ['a release', 'press', [], () => { fire(document.body, 'pointerup', 10); }, 'commit release'],
    ['a release after a drag', 'travel', [60], () => { fire(document.body, 'pointerup', 60); }, 'commit release'],
    ['a release short of the threshold', 'travel', [12], () => { fire(document.body, 'pointerup', 12); }, 'cancel click'],
    ['a release the page never saw', 'press', [], () => { fire(document.body, 'pointermove', 90, { buttons: 0 }); }, 'commit missed'],
    ['one short of the threshold', 'travel', [], () => { fire(document.body, 'pointermove', 90, { buttons: 0 }); }, 'cancel missed'],
    ['Escape', 'travel', [60], () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }, 'cancel escape'],
    ['Escape before it moved', 'travel', [], () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }, 'cancel escape'],
    ['a window blur', 'travel', [60], () => { window.dispatchEvent(new Event('blur')); }, 'cancel lost'],
    ['a lost pointer', 'press', [60], () => { fire(document.body, 'pointercancel', 60); }, 'cancel lost'],
    ['a new press of the same pointer', 'press', [60], () => { fire(document.body, 'pointerdown', 60); }, 'cancel lost'],
    ['an unmount', 'press', [60], cleanup, 'cancel lost'],
  ])('says why it ended: %s', (_, opens, moves, finish, heard) => {
    const log: string[] = [];
    const drags: ControlDrag[] = [{ id: 'a', label: 'a', opens, begin: () => ({ move: () => {}, end: (how, _release, why) => { log.push(`${how} ${why}`); } }) }];
    const { getByTestId } = render(<Root drags={drags} />);
    const root = getByTestId('root');
    // Twice, so one drag's reason is not read as the next's.
    for (const _round of finish === cleanup ? [1] : [1, 2]) {
      fire(root, 'pointerdown', 10);
      for (const x of moves) fire(root, 'pointermove', x);
      act(finish);
    }
    expect(log).toEqual(finish === cleanup ? [heard] : [heard, heard]);
  });

  it('says a drag no longer live was lost, and a release after an Escape of another was released', () => {
    const log: string[] = [];
    let live = true;
    const drags: ControlDrag[] = [{
      id: 'a', label: 'a', opens: 'press', begin: () => ({ move: () => {}, live: () => live, end: (how, _release, why) => { log.push(`${how} ${why}`); } }),
    }];
    const { getByTestId, rerender } = render(<Root drags={drags} />);
    fire(getByTestId('root'), 'pointerdown', 0);
    act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    fire(getByTestId('root'), 'pointerdown', 0);
    fire(getByTestId('root'), 'pointerup', 0);
    fire(getByTestId('root'), 'pointerdown', 0);
    live = false;
    rerender(<Root drags={drags} />);
    expect(log).toEqual(['cancel escape', 'commit release', 'cancel lost']);
  });

  it('reads the drag threshold from the kit settings', () => {
    const log: string[] = [];
    const { getByTestId } = render(
      <KitSettingsProvider value={{ gestures: { dragPx: 20 } }}><Root drags={[logged(log, 'a', 'travel')]} /></KitSettingsProvider>,
    );
    fire(getByTestId('root'), 'pointerdown', 0);
    fire(getByTestId('root'), 'pointermove', 15);
    fire(getByTestId('root'), 'pointermove', 21);
    expect(log).toEqual(['a begin DIV 0', 'a move 21']);
  });

  it('offers a press to each drag in order until one begins, whichever way each opens', () => {
    const log: string[] = [];
    const none = { begin: () => { log.push('none asked'); return null; } };
    const { getByTestId } = render(<Root drags={[logged(log, 'no', 'travel', none), logged(log, 'a', 'travel'), logged(log, 'b', 'press')]} />);
    const root = getByTestId('root');
    fire(root, 'pointerdown', 0);
    fire(root, 'pointerup', 0);
    expect(log).toEqual(['none asked', 'a begin DIV 0', 'a cancel']);
  });

  it('captures a press drag at once and a travel one past the threshold, and leaves an untaken press its click', () => {
    const { getByTestId, rerender } = render(<Root drags={[logged([], 'a', 'press')]} />);
    const root = getByTestId('root');
    const capture = root.setPointerCapture = vi.fn();
    fire(root, 'pointerdown', 0);
    expect(capture).toHaveBeenCalledTimes(1);
    fire(root, 'pointerup', 0);
    rerender(<Root drags={[logged([], 'a', 'travel')]} />);
    fire(root, 'pointerdown', 0);
    fire(root, 'pointermove', 2);
    expect(capture).toHaveBeenCalledTimes(1);
    fire(root, 'pointermove', 9);
    expect(capture).toHaveBeenCalledTimes(2);
    fire(root, 'pointerup', 9);
    rerender(<Root drags={[logged([], 'a', 'press', { begin: () => null })]} />);
    fire(root, 'pointerdown', 0);
    fire(root, 'pointermove', 50);
    expect(capture).toHaveBeenCalledTimes(2);
  });

  // PROXY: jsdom's capture has no consequence. In a browser it would take the click, and the cursor, of what is inside.
  it('never captures a press drag begun on something inside the root', () => {
    const { getByRole, getByTestId } = render(<Root drags={[logged([], 'a', 'press')]}><button type="button" /></Root>);
    const capture = getByTestId('root').setPointerCapture = vi.fn();
    const button = getByRole('button');
    fire(button, 'pointerdown', 0);
    fire(button, 'pointermove', 50);
    fire(button, 'pointerup', 50);
    expect(capture).not.toHaveBeenCalled();
  });

  it('leaves a press it does not take to the root around it, and keeps one it does', () => {
    const log: string[] = [];
    const inner = logged(log, 'inner', 'press', { begin: (p) => (p.at.x > 50 ? null : { move: () => {}, end: () => { log.push('inner end'); } }) });
    const { getByTestId } = render(<Root id="outer" drags={[logged(log, 'outer', 'travel')]}><Root id="inner" drags={[inner]} /></Root>);
    const el = getByTestId('inner');
    fire(el, 'pointerdown', 0);
    fire(el, 'pointermove', 20);
    fire(el, 'pointerup', 20);
    expect(log).toEqual(['inner end']);
    log.length = 0;
    fire(el, 'pointerdown', 60);
    fire(el, 'pointermove', 80);
    fire(el, 'pointerup', 80);
    expect(log).toEqual(['outer begin DIV 60', 'outer move 80', 'outer commit 80 false']);
  });

  it('is no surface to a dispatcher around it, which hears only the presses it leaves', () => {
    const log: string[] = [];
    function Canvas({ children }: { children: ReactNode }) {
      const ref = useRef<HTMLDivElement | null>(null);
      const actions = useActionsRegistry()!;
      actions.register({
        id: 'pan', label: 'pan', defaultBinding: { kind: 'drag' },
        invoker: { timing: 'ongoing', start: () => { log.push('pan'); return { onEnd: () => {} }; } },
      });
      useGestureDispatcher({ canvasRef: ref, actions, entriesById: new Map() });
      return <div ref={ref}>{children}</div>;
    }
    const inner: ControlDrag = {
      id: 'inner', label: 'inner', opens: 'press',
      begin: ({ at }) => { log.push('asked'); return at.x > 50 ? null : { move: () => {}, end: () => {} }; },
    };
    const { getByTestId } = render(
      <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider>
        <Canvas><Root drags={[inner]} /></Canvas>
      </ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
    );
    const root = getByTestId('root');
    for (const x of [0, 60]) {
      fire(root, 'pointerdown', x);
      fire(root, 'pointermove', x + 20);
      fire(root, 'pointerup', x + 20);
    }
    expect(log).toEqual(['asked', 'asked', 'pan']);
  });

  it('sends a move again for a modifier pressed over a drag under way, and not over one that has not moved', () => {
    const log: string[] = [];
    const { getByTestId } = render(<Root drags={[logged(log, 'a', 'press')]} />);
    const root = getByTestId('root');
    const shift = (type: string) => act(() => { window.dispatchEvent(new KeyboardEvent(type, { key: 'Shift', shiftKey: type === 'keydown' })); });
    fire(root, 'pointerdown', 0);
    shift('keydown');
    expect(log).toEqual(['a begin DIV 0']);
    shift('keyup');
    fire(root, 'pointermove', 5);
    shift('keydown');
    fire(root, 'pointerup', 5, { shiftKey: true });
    expect(log).toEqual(['a begin DIV 0', 'a move 5', 'a move 5 shift', 'a commit 5 false']);
  });

  it.each<[string, () => void]>([
    ['Escape', () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }],
    ['a window blur', () => { window.dispatchEvent(new Event('blur')); }],
    ['a lost pointer', () => { document.body.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })); }],
  ])('cancels once on %s, and the rest of the gesture does nothing', (_, interrupt) => {
    const log: string[] = [];
    const { getByTestId } = render(<Root drags={[logged(log, 'a', 'press')]} />);
    const root = getByTestId('root');
    fire(root, 'pointerdown', 0);
    act(interrupt);
    fire(root, 'pointermove', 30);
    fire(root, 'pointerup', 30);
    expect(log).toEqual(['a begin DIV 0', 'a cancel']);
  });

  it('cancels a run that is no longer live after a render, letting go of the pointer and of Escape', () => {
    const log: string[] = [];
    let live = true;
    const drags = [logged(log, 'a', 'press', { live: () => live })];
    const { getByTestId, rerender } = render(<Root drags={drags} />);
    fire(getByTestId('root'), 'pointerdown', 0);
    rerender(<Root drags={drags} />);
    expect(log).toEqual(['a begin DIV 0']);
    live = false;
    rerender(<Root drags={drags} />);
    expect(log).toEqual(['a begin DIV 0', 'a cancel']);
    const key = vi.fn();
    window.addEventListener('keydown', key);
    act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    window.removeEventListener('keydown', key);
    expect(key).toHaveBeenCalledTimes(1);
  });

  // A removed row's cleanup runs ahead of every effect of the render that removed it; a passive ask would also leave a
  // painted frame between.
  it('asks `live` in the layout phase, after the layout effects above it', () => {
    const order: string[] = [];
    const drags = [logged([], 'a', 'press', { live: () => { order.push('live'); return true; } })];
    function Row() {
      const ref = useRef<HTMLDivElement | null>(null);
      useLayoutEffect(() => { order.push('above'); });
      useControlDrags(ref, drags);
      useLayoutEffect(() => { order.push('below'); });
      return <div ref={ref} data-testid="row" />;
    }
    const { getByTestId, rerender } = render(<Row />);
    fire(getByTestId('row'), 'pointerdown', 0);
    order.length = 0;
    rerender(<Row />);
    expect(order).toEqual(['above', 'live', 'below']);
  });

  it('cancels on unmount, and leaves nothing listening on the window', () => {
    const log: string[] = [];
    const live = new Map<string, number>();
    const add = vi.spyOn(window, 'addEventListener').mockImplementation(function (this: Window, type: string, ...rest: unknown[]) {
      live.set(type, (live.get(type) ?? 0) + 1);
      return EventTarget.prototype.addEventListener.call(this, type, ...(rest as [EventListener]));
    } as typeof window.addEventListener);
    const remove = vi.spyOn(window, 'removeEventListener').mockImplementation(function (this: Window, type: string, ...rest: unknown[]) {
      live.set(type, (live.get(type) ?? 0) - 1);
      return EventTarget.prototype.removeEventListener.call(this, type, ...(rest as [EventListener]));
    } as typeof window.removeEventListener);
    try {
      const { getByTestId, unmount } = render(<Root drags={[logged(log, 'a', 'press')]} />);
      expect([...live.values()].every((n) => n === 0)).toBe(true);
      fire(getByTestId('root'), 'pointerdown', 0);
      expect(live.get('keydown')).toBeGreaterThan(0);
      unmount();
      expect(log).toEqual(['a begin DIV 0', 'a cancel']);
      expect([...live].filter(([, n]) => n !== 0)).toEqual([]);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });

  it.each(['press', 'travel'] as const)("cancels a '%s' run whose own begin unmounts the root, and lets go of Escape", (opens) => {
    const log: string[] = [];
    function Page() {
      const [shown, setShown] = useState(true);
      const [drags] = useState(() => {
        const of = logged(log, 'a', opens);
        return [{ ...of, begin: (...args: Parameters<ControlDrag['begin']>) => {
          const run = of.begin(...args);
          flushSync(() => setShown(false));
          return run;
        } }];
      });
      return shown ? <Root drags={drags} /> : null;
    }
    const { getByTestId } = render(<Page />);
    const remove = vi.spyOn(window, 'removeEventListener');
    const add = vi.spyOn(window, 'addEventListener');
    fire(getByTestId('root'), 'pointerdown', 0);
    expect(log).toEqual(['a begin DIV 0', 'a cancel']);
    const keys = (calls: readonly (readonly unknown[])[]) => calls.filter(([type]) => type === 'keydown' || type === 'keyup').length;
    expect(keys(add.mock.calls)).toBe(keys(remove.mock.calls));
    add.mockRestore();
    remove.mockRestore();
  });

  it('works under StrictMode, whose effects run twice', () => {
    const log: string[] = [];
    const { getByTestId } = render(<StrictMode><Root drags={[logged(log, 'a', 'press')]} /></StrictMode>);
    fire(getByTestId('root'), 'pointerdown', 0);
    fire(getByTestId('root'), 'pointerup', 0);
    expect(log).toEqual(['a begin DIV 0', 'a commit 0 false']);
  });

  it('takes only a primary press', () => {
    const log: string[] = [];
    const { getByTestId } = render(<Root drags={[logged(log, 'a', 'press')]} />);
    fire(getByTestId('root'), 'pointerdown', 0, { button: 2, buttons: 2 });
    fire(getByTestId('root'), 'pointerdown', 0, { button: 1, buttons: 4, pointerId: 2 });
    expect(log).toEqual([]);
  });
});

describe('a drag started from a handler', () => {
  /** A root with no drags of its own, whose handle, beside it on the page, starts `drags`. */
  function Handled({ drags, own = [], took, children }: { drags: readonly ControlDrag[]; own?: readonly ControlDrag[]; took?: (began: boolean) => void; children?: ReactNode }) {
    const ref = useRef<HTMLDivElement | null>(null);
    const start = useControlDrags(ref, own);
    return (
      <>
        <div ref={ref} data-testid="root">{children}</div>
        <button type="button" onPointerDown={(e) => { const began = start(e, drags); took?.(began); }}>handle</button>
      </>
    );
  }

  it('is the root\'s from the press on, wherever its handler sits, and says whether one began', () => {
    const log: string[] = [];
    const took = vi.fn();
    const drags = [logged(log, 'no', 'press', { begin: () => null }), logged(log, 'a', 'travel')];
    const { getByRole, getByTestId } = render(<Handled drags={drags} took={took} />);
    const capture = getByTestId('root').setPointerCapture = vi.fn();
    const handle = getByRole('button');
    fire(handle, 'pointerdown', 10);
    fire(handle, 'pointermove', 30);
    expect(capture).toHaveBeenCalledTimes(1);
    fire(handle, 'pointerup', 30);
    expect(log).toEqual(['a begin BUTTON 10', 'a move 30', 'a commit 30 false']);
    fire(handle, 'pointerdown', 10, { button: 2, buttons: 2 });
    expect(took.mock.calls).toEqual([[true], [false]]);
  });

  it('cancels when the root unmounts, and when its run is no longer live', () => {
    const log: string[] = [];
    let live = true;
    const drags = [logged(log, 'a', 'press', { live: () => live })];
    const { getByRole, rerender, unmount } = render(<Handled drags={drags} />);
    fire(getByRole('button'), 'pointerdown', 0);
    live = false;
    rerender(<Handled drags={drags} />);
    expect(log).toEqual(['a begin BUTTON 0', 'a cancel']);
    live = true;
    fire(getByRole('button'), 'pointerdown', 0);
    unmount();
    expect(log.slice(2)).toEqual(['a begin BUTTON 0', 'a cancel']);
  });

  it('takes no press a drag inside the root has, and none twice', () => {
    const log: string[] = [];
    const took = vi.fn();
    function Outer() {
      const ref = useRef<HTMLDivElement | null>(null);
      const start = useControlDrags(ref, []);
      return (
        <div ref={ref} onPointerDown={(e) => { took(start(e, [logged(log, 'outer', 'travel')])); took(start(e, [logged(log, 'again', 'travel')])); }}>
          <Root id="inner" drags={[logged(log, 'inner', 'press', { begin: (p) => (p.at.x > 50 ? null : { move: () => {}, end: () => { log.push('inner end'); } }) })]} />
        </div>
      );
    }
    const { getByTestId } = render(<Outer />);
    fire(getByTestId('inner'), 'pointerdown', 0);
    fire(getByTestId('inner'), 'pointerup', 0);
    expect(log).toEqual(['inner end']);
    fire(getByTestId('inner'), 'pointerdown', 60);
    fire(getByTestId('inner'), 'pointerup', 90);
    expect(log.slice(1)).toEqual(['outer begin DIV 60', 'outer commit 90 true']);
    expect(took.mock.calls).toEqual([[false], [false], [true], [false]]);
  });

  it('follows the root to the element it is now, with no render of its own', () => {
    const log: string[] = [];
    let swap = (): void => {};
    let start: ReturnType<typeof useControlDrags> | null = null;
    function Page({ root, children }: { root: { current: HTMLDivElement | null }; children?: ReactNode }) {
      const [key, setKey] = useState(0);
      swap = () => { setKey(1); };
      return <div key={key} ref={root} data-testid="root">{children}</div>;
    }
    const MemoPage = memo(Page);
    function Host() {
      const root = useRef<HTMLDivElement | null>(null);
      start = useControlDrags(root, []);
      return <MemoPage root={root} />;
    }
    const { getByTestId } = render(<Host />);
    const old = getByTestId('root');
    act(() => { swap(); });
    const now = getByTestId('root');
    expect(now).not.toBe(old);
    const capture = now.setPointerCapture = vi.fn();
    now.addEventListener('pointerdown', (e) => { start!(e, [logged(log, 'a', 'press')]); });
    fire(now, 'pointerdown', 0);
    expect(capture).toHaveBeenCalledTimes(1);
    fire(now, 'pointerup', 0);
    expect(log).toEqual(['a begin DIV 0', 'a commit 0 false']);
  });

  it('listens to nothing on a root with no drags of its own', () => {
    const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    onTestFinished(() => { add.mockRestore(); });
    const heard = (): number => add.mock.contexts.filter((on, i) => (on as HTMLElement).dataset?.testid === 'root' && add.mock.calls[i]![0] === 'pointerdown').length;
    const { rerender } = render(<Handled drags={[]} />);
    expect(heard()).toBe(0);
    rerender(<Handled drags={[]} own={[logged([], 'a', 'press')]} />);
    rerender(<Handled drags={[]} own={[logged([], 'a', 'press')]} />);
    expect(heard()).toBe(1);
  });
});

describe("a drag heard in the capture phase", () => {
  const modDrag = (log: string[], over: Partial<ControlDrag> = {}): ControlDrag => {
    const of = logged(log, 'outer', 'travel');
    return { ...of, phase: 'capture', begin: (press, ctx) => (press.event.metaKey ? of.begin(press, ctx) : null), ...over };
  };

  it('has the press ahead of a drag inside the root, which is never asked, and leaves it one it declines', () => {
    const log: string[] = [];
    const { getByTestId } = render(<Root id="outer" drags={[modDrag(log)]}><Root id="inner" drags={[logged(log, 'inner', 'press')]} /></Root>);
    const el = getByTestId('inner');
    fire(el, 'pointerdown', 0, { metaKey: true });
    fire(el, 'pointermove', 20);
    fire(el, 'pointermove', 30);
    fire(el, 'pointerup', 30);
    expect(log).toEqual(['outer begin DIV 0', 'outer move 20', 'outer move 30', 'outer commit 30 false']);
    log.length = 0;
    fire(el, 'pointerdown', 0);
    fire(el, 'pointerup', 5);
    expect(log).toEqual(['inner begin DIV 0', 'inner commit 5 true']);
  });

  it('has it ahead of a canvas inside, a handler that starts a drag there, and the root\'s own other drags', () => {
    const log: string[] = [];
    function Canvas() {
      const ref = useRef<HTMLDivElement | null>(null);
      const actions = useActionsRegistry()!;
      actions.register({
        id: 'pan', label: 'pan', defaultBinding: { kind: 'drag', mods: { meta: true } },
        invoker: { timing: 'ongoing', start: () => { log.push('pan'); return { onEnd: () => {} }; } },
      });
      useGestureDispatcher({ canvasRef: ref, actions, entriesById: new Map() });
      return <div ref={ref} data-testid="canvas" />;
    }
    function Started() {
      const ref = useRef<HTMLDivElement | null>(null);
      const start = useControlDrags(ref, []);
      return <div ref={ref} data-testid="started" onPointerDown={(e) => { log.push(`handler ${start(e, [logged(log, 'started', 'press')])}`); }} />;
    }
    const { getByTestId } = render(
      <DepRegistryProvider><ActiveToolContextProvider><ActionsProvider>
        <Root id="outer" drags={[logged(log, 'bubble', 'press'), modDrag(log)]}><Canvas /><Started /></Root>
      </ActionsProvider></ActiveToolContextProvider></DepRegistryProvider>,
    );
    const ran = ['outer begin DIV 0', 'outer move 20', 'outer commit 20 false'];
    for (const [id, heard] of [['canvas', ran], ['started', ['outer begin DIV 0', 'handler false', ...ran.slice(1)]], ['outer', ran]] as const) {
      log.length = 0;
      const el = getByTestId(id);
      fire(el, 'pointerdown', 0, { metaKey: true });
      fire(el, 'pointermove', 20, { metaKey: true });
      fire(el, 'pointerup', 20, { metaKey: true });
      expect(log).toEqual(heard);
    }
  });

  it('lets the element pressed hear its press, and keeps the drag when a handler there opens a session of its own', () => {
    const log: string[] = [];
    const { getByRole } = render(
      <Root drags={[modDrag(log)]}>
        <button type="button" onPointerDown={(e) => { log.push('heard'); openPointerSession(e.currentTarget, e, {}); }} />
      </Root>,
    );
    const b = getByRole('button');
    fire(b, 'pointerdown', 0, { metaKey: true });
    fire(b, 'pointermove', 20);
    fire(b, 'pointerup', 20);
    expect(log).toEqual(['outer begin BUTTON 0', 'heard', 'outer move 20', 'outer commit 20 false']);
  });

  it('holds one listener on the root for each phase its drags use', () => {
    const add = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    onTestFinished(() => { add.mockRestore(); });
    const heard = (): unknown[] => add.mock.calls.filter(([type], i) => type === 'pointerdown' && (add.mock.contexts[i] as HTMLElement).dataset?.testid === 'root').map((call) => call[2] === true);
    const { unmount } = render(<Root drags={[modDrag([])]} />);
    expect(heard()).toEqual([true]);
    unmount();
    add.mockClear();
    render(<Root drags={[logged([], 'a', 'press'), logged([], 'b', 'press'), modDrag([])]} />);
    expect(heard()).toEqual([true, false]);
  });
});

describe('createSweepDrag', () => {
  afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

  function swept(begin: 'takes' | 'declines' = 'takes') {
    const log: string[] = [];
    const drag = createSweepDrag<number>({
      surface: () => document.querySelector('[data-testid=root]'),
      keyOf: (el) => (el.tagName === 'BUTTON' ? Number(el.textContent) : undefined),
      begin: ({ key }) => {
        log.push(`begin ${key}`);
        return begin === 'declines' ? null : { enter: (item) => { log.push(`enter ${item.key}`); }, end: (how) => { log.push(how); } };
      },
    });
    const { getAllByRole } = render(
      <Root drags={[drag, logged(log, 'next', 'travel')]}>{[0, 1, 2, 3].map((i) => <button key={i} type="button">{i}</button>)}</Root>,
    );
    const buttons = getAllByRole('button');
    document.elementFromPoint = (x: number) => buttons[Math.floor(x / 10)] ?? null;
    return { log, first: buttons[0]! };
  }

  it('enters each item from the pressed one to the release, and nothing for a click', () => {
    const { log, first } = swept();
    fire(first, 'pointerdown', 5);
    fire(first, 'pointerup', 5);
    expect(log).toEqual(['begin 0']);
    log.length = 0;
    fire(first, 'pointerdown', 5);
    fire(first, 'pointermove', 15);
    fire(first, 'pointerup', 35);
    expect(log).toEqual(['begin 0', 'enter 0', 'enter 1', 'enter 2', 'enter 3', 'commit']);
  });

  it("starts no second sweep for a second finger, and leaves the first finger's sweep its own", () => {
    const { log, first } = swept();
    const finger = (pointerId: number, buttons = 1): PointerEventInit => ({ pointerId, pointerType: 'touch', buttons });
    fire(first, 'pointerdown', 5, finger(1));
    fire(first, 'pointermove', 15, finger(1));
    fire(first, 'pointerdown', 5, finger(2));
    fire(first, 'pointermove', 25, finger(1));
    fire(first, 'pointerup', 25, finger(1, 0));
    expect(log.filter((l) => l.startsWith('begin') || l.startsWith('enter') || l === 'commit'))
      .toEqual(['begin 0', 'enter 0', 'enter 1', 'enter 2', 'commit']);
    // The second finger's press was offered, and the sweep left it to the next drag.
    expect(log).toContain('next begin BUTTON 5');
    fire(first, 'pointerup', 5, finger(2, 0));
  });

  it('leaves a press its begin declines to the next drag', () => {
    const { log, first } = swept('declines');
    fire(first, 'pointerdown', 5);
    fire(first, 'pointerup', 5);
    expect(log).toEqual(['begin 0', 'next begin BUTTON 5', 'next cancel']);
  });
});
