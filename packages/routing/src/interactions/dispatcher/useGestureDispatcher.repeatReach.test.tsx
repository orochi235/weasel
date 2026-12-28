/** A key's repeat goes to the canvas holding the keys, though another canvas under the pointer still holds the key. */
import { expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from './useGestureDispatcher';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';

const NO_ENTRIES = new Map();

function Canvas({ name, action }: { name: string; action: Action }): ReactNode {
  const registry = useActionsRegistry()!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => registry.register(action), [registry, action]);
  useGestureDispatcher({ canvasRef, actions: registry, entriesById: NO_ENTRIES });
  return <canvas ref={canvasRef} data-name={name} />;
}

function Scope({ children }: { children: ReactNode }): ReactNode {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>{children}</ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

const fire = (name: string, type: string, init: PointerEventInit = {}): void => {
  act(() => { document.querySelector(`canvas[data-name="${name}"]`)!.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init })); });
};
const key = (repeat: boolean): void => {
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', code: 'KeyH', repeat, cancelable: true })); });
};

it('runs the focused canvas\'s binding on each repeat once the keys move to it', () => {
  const start = vi.fn(() => ({ onEnd: () => {} }));
  const run = vi.fn();
  const hold: Action = { id: 'hold', label: 'Hold', defaultBinding: { kind: 'keyHeld', key: 'h' }, invoker: { timing: 'ongoing', start } };
  const step: Action = { id: 'step', label: 'Step', defaultBinding: { kind: 'key', key: 'h' }, invoker: { timing: 'immediate', run: () => run() } };
  render(<><Scope><Canvas name="a" action={hold} /></Scope><Scope><Canvas name="b" action={step} /></Scope></>);
  fire('a', 'pointerdown', { pointerId: 1 });
  fire('a', 'pointerup', { pointerId: 1 });
  fire('a', 'pointermove', { pointerId: 1 });
  key(false);
  key(true);
  expect(start).toHaveBeenCalledOnce();
  expect(run).not.toHaveBeenCalled();
  fire('b', 'pointerdown', { pointerId: 2 });
  key(true);
  expect(run).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledOnce();
});


it.each([false, true])('leaves a field its held chord unless inFields is set (%s)', (inFields) => {
  const onEnd = vi.fn();
  const start = vi.fn(() => ({ onEnd }));
  const action: Action = {
    id: 'hold', label: 'Hold',
    defaultBinding: [{ spec: { kind: 'keyHeld', key: 'h', mods: { ctrl: true } }, opts: { inFields } }],
    invoker: { timing: 'ongoing', start },
  };
  const { getByRole } = render(<Scope><Canvas name="a" action={action} /><input /></Scope>);
  fire('a', 'pointerdown', { pointerId: 1 });
  const chord = { key: 'h', code: 'KeyH', ctrlKey: true, cancelable: true, bubbles: true };
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', chord)); });
  expect(start).toHaveBeenCalledOnce();
  const field = getByRole('textbox');
  field.focus();
  const repeat = new KeyboardEvent('keydown', { ...chord, repeat: true });
  act(() => { field.dispatchEvent(repeat); });
  expect(repeat.defaultPrevented).toBe(inFields);
  expect(start).toHaveBeenCalledOnce();
  act(() => { field.dispatchEvent(new KeyboardEvent('keyup', chord)); });
  expect(onEnd).toHaveBeenCalledOnce();
});
