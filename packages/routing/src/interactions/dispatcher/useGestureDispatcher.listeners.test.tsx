import { describe, it, expect, vi } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { useGestureDispatcher } from './useGestureDispatcher';

function Probe({ actionDef, enabled = true, views, keyboard, affordanceAt, classifyTarget }: {
  actionDef: Action;
  enabled?: boolean;
  views?: Parameters<typeof useGestureDispatcher>[0]['views'];
  keyboard?: boolean;
  affordanceAt?: (p: { x: number; y: number }) => import('../actions/invoker').AffordanceHit | null;
  classifyTarget?: (p: { x: number; y: number }) => import('@weasel-js/gestures').BodyClassification;
}) {
  const registry = useActionsRegistry();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  // Always register (last-writer-wins is safe here)
  registry?.register(actionDef);
  useGestureDispatcher({
    canvasRef,
    actions: registry!,
    entriesById: new Map(),
    enabled,
    views,
    ...(keyboard !== undefined ? { keyboard } : {}),
    affordanceAt,
    classifyTarget,
  });
  return <canvas ref={canvasRef} />;
}

function Harness({ children }: { children: React.ReactNode }) {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>
          {children}
        </ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}

describe('useGestureDispatcher', () => {
  it('window keydown matching defaultBinding fires the action invoker.run', () => {
    const spy = vi.fn();
    const action: Action = {
      id: 'demo.a',
      label: 'Demo A',
      defaultBinding: { kind: 'key', key: 'a' },
      invoker: { timing: 'immediate', run: () => spy() },
    };
    render(<Harness><Probe actionDef={action} /></Harness>);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('window keydown with no matching binding does NOT fire any action', () => {
    const spy = vi.fn();
    const action: Action = {
      id: 'demo.a',
      label: 'Demo A',
      defaultBinding: { kind: 'key', key: 'a' },
      invoker: { timing: 'immediate', run: () => spy() },
    };
    render(<Harness><Probe actionDef={action} /></Harness>);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' })); });
    expect(spy).not.toHaveBeenCalled();
  });

  it('in a text field, runs a function key only for a binding declaring inFields', () => {
    const help = vi.fn();
    const plain = vi.fn();
    const helps: Action = {
      id: 'demo.help',
      label: 'Help',
      defaultBinding: [{ spec: { kind: 'key', key: 'F1' }, opts: { inFields: true } }],
      invoker: { timing: 'immediate', run: () => help() },
    };
    const other: Action = {
      id: 'demo.f2',
      label: 'F2',
      defaultBinding: { kind: 'key', key: 'F2' },
      invoker: { timing: 'immediate', run: () => plain() },
    };
    render(<Harness><Probe actionDef={helps} /><Probe actionDef={other} /></Harness>);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const typed = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      act(() => { input.dispatchEvent(e); });
      return e.defaultPrevented;
    };
    expect(typed({ key: 'F1', code: 'F1' })).toBe(true);
    expect(help).toHaveBeenCalledTimes(1);
    expect(typed({ key: 'F2', code: 'F2' })).toBe(false);
    expect(plain).not.toHaveBeenCalled();
    document.body.removeChild(input);
  });

  it('in a text field, runs a chord only for a binding declaring inFields', () => {
    const save = vi.fn();
    const plain = vi.fn();
    const saves: Action = {
      id: 'demo.save',
      label: 'Save',
      defaultBinding: [{ spec: { kind: 'key', key: 's', mods: { ctrl: true } }, opts: { inFields: true } }],
      invoker: { timing: 'immediate', run: () => save() },
    };
    const other: Action = {
      id: 'demo.k',
      label: 'K',
      defaultBinding: { kind: 'key', key: 'k', mods: { ctrl: true } },
      invoker: { timing: 'immediate', run: () => plain() },
    };
    render(<Harness><Probe actionDef={saves} /><Probe actionDef={other} /></Harness>);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const typed = (init: KeyboardEventInit) => {
      const e = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      act(() => { input.dispatchEvent(e); });
      return e.defaultPrevented;
    };
    expect(typed({ key: 's', ctrlKey: true })).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(typed({ key: 'k', ctrlKey: true })).toBe(false);
    expect(typed({ key: 's' })).toBe(false);
    expect(plain).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledTimes(1);
    document.body.removeChild(input);
  });

  it('keydown inside editable target is skipped', () => {
    const spy = vi.fn();
    const action: Action = {
      id: 'demo.a',
      label: 'Demo A',
      defaultBinding: { kind: 'key', key: 'a' },
      invoker: { timing: 'immediate', run: () => spy() },
    };
    render(<Harness><Probe actionDef={action} /></Harness>);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    act(() => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })); });
    expect(spy).not.toHaveBeenCalled();
    document.body.removeChild(input);
  });

  it('enabled: false opts out — keydown does not fire', () => {
    const spy = vi.fn();
    const action: Action = {
      id: 'demo.a',
      label: 'Demo A',
      defaultBinding: { kind: 'key', key: 'a' },
      invoker: { timing: 'immediate', run: () => spy() },
    };
    render(<Harness><Probe actionDef={action} enabled={false} /></Harness>);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); });
    expect(spy).not.toHaveBeenCalled();
  });

  it('releases document pointer tracking when disabled', () => {
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const action: Action = {
      id: 'demo.presence',
      label: 'Presence',
      invoker: { timing: 'immediate', run: () => {} },
    };
    try {
      const probe = (enabled: boolean) => <Harness><Probe actionDef={action} enabled={enabled} /></Harness>;
      const { rerender } = render(probe(true));
      const tracking = add.mock.calls.find(([type]) => type === 'pointerover');
      expect(tracking).toBeDefined();
      rerender(probe(false));
      expect(remove).toHaveBeenCalledWith(...tracking!);
    } finally {
      add.mockRestore();
      remove.mockRestore();
    }
  });

  it('subscribes to view changes on the registry object', () => {
    const unsubscribe = vi.fn();
    const subscribed = vi.fn();
    const views = {
      targets: () => [],
      resolver: { begin: () => ({ id: null }), at: () => ({ id: null }), end: () => {} },
      subscribed,
      subscribe(listener: () => void) {
        this.subscribed(listener);
        return unsubscribe;
      },
    };
    const action: Action = {
      id: 'demo.views',
      label: 'Views',
      invoker: { timing: 'immediate', run: () => {} },
    };
    const { unmount } = render(<Harness><Probe actionDef={action} views={views} /></Harness>);
    expect(subscribed).toHaveBeenCalledOnce();
    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('unmount detaches listeners and cancels in-flight handles', () => {
    const endSpy = vi.fn();
    const action: Action = {
      id: 'demo.held',
      label: 'Demo held',
      defaultBinding: { kind: 'keyHeld', key: ' ' },
      invoker: { timing: 'ongoing', start: () => ({ onEnd: (_c, reason) => endSpy(reason) }) },
    };
    /** Window key listeners a mount-then-unmount attaches and never removes. */
    const stranded = (enabled: boolean): number => {
      const add = vi.spyOn(window, 'addEventListener');
      const remove = vi.spyOn(window, 'removeEventListener');
      const { unmount } = render(<Harness><Probe actionDef={action} enabled={enabled} /></Harness>);
      if (enabled) act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })); });
      act(() => { unmount(); });
      const left = add.mock.calls.filter(([type, listener]) =>
        (type === 'keydown' || type === 'keyup')
        && !remove.mock.calls.some(([t, l]) => t === type && l === listener));
      add.mockRestore();
      remove.mockRestore();
      return left.length;
    };
    stranded(false); // absorbs what the first mount in a realm installs for good
    // A proxy: a listener left behind is inert once the dispatcher is disposed, so only its removal shows.
    expect(stranded(true)).toBe(0);
    expect(endSpy).toHaveBeenCalledWith('cancel');
  });

  it('wheel event on canvas fires WheelSpec binding', () => {
    const spy = vi.fn();
    const action: Action = {
      id: 'demo.wheel',
      label: 'Demo wheel',
      defaultBinding: { kind: 'wheel', mods: { ctrl: true } },
      invoker: { timing: 'immediate', run: () => spy() },
    };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => {
      canvas.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, bubbles: true }));
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('hands a wheel counted in lines or pages over in pixels', () => {
    const seen: unknown[] = [];
    const action: Action = {
      id: 'demo.wheelDelta',
      label: 'Demo wheel delta',
      defaultBinding: { kind: 'wheel' },
      invoker: { timing: 'immediate', run: (_d, p) => { seen.push(p?.deltaY); } },
    };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => {
      // Firefox reports a mouse wheel's notches as lines.
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 3, deltaMode: 1, bubbles: true }));
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 3, deltaMode: 0, bubbles: true }));
    });
    expect(seen).toEqual([48, 3]);
  });

  it('turns a page of wheel into the canvas width across and its height down', () => {
    const seen: unknown[] = [];
    const action: Action = {
      id: 'demo.wheelPage',
      label: 'Demo wheel page',
      defaultBinding: { kind: 'wheel' },
      invoker: { timing: 'immediate', run: (_d, p) => { seen.push([p?.deltaX, p?.deltaY]); } },
    };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    Object.defineProperty(canvas, 'clientWidth', { value: 300 });
    Object.defineProperty(canvas, 'clientHeight', { value: 200 });
    act(() => {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: 1, deltaY: 1, deltaMode: 2, bubbles: true }));
    });
    expect(seen).toEqual([[300, 200]]);
  });
});
