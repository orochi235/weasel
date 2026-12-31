import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { dynamicActionId, type Action, type ActionsRegistry } from '@weasel-js/routing';
import { ActionsProvider, InputScope, useActionsRegistry } from '@weasel-js/routing/react';
import { ActionLeaf } from '../Prefs/leafKinds/ActionLeaf';
import { ActionButton, type ActionButtonProps } from './ActionButton';

/** A button whose previews are logged as `+name` and `-name`. */
function logged() {
  const log: string[] = [];
  const preview = (name: string) => () => { log.push(`+${name}`); return () => { log.push(`-${name}`); }; };
  const at = (name: string, props: Partial<ActionButtonProps> = {}) => (
    <ActionButton label="Flip" preview={preview(name)} previewOf={['flip', { axis: name }]} onPress={() => {}} {...props} />
  );
  const held = { disabled: true, disabledReason: 'Select something first' };
  const { rerender, unmount } = render(at('x'));
  return { log, held, unmount, to: (name: string, props?: Partial<ActionButtonProps>) => rerender(at(name, props)), button: screen.getByRole('button') };
}

describe("an action button's preview", () => {
  test('shows once the button is enabled under a resting pointer, or while it holds focus', () => {
    for (const arrive of [(b: HTMLElement) => { fireEvent.pointerEnter(b); }, (b: HTMLElement) => b.focus()]) {
      const t = logged();
      t.to('x', t.held);
      act(() => arrive(t.button));
      expect(t.log).toEqual([]);
      t.to('x');
      expect(t.log).toEqual(['+x']);
      t.to('x', t.held);
      expect(t.log).toEqual(['+x', '-x']);
      t.unmount();
    }
  });

  test('changes with what is previewed, and not with a new function for the same thing', () => {
    const t = logged();
    fireEvent.pointerEnter(t.button);
    t.to('x');
    expect(t.log).toEqual(['+x']);
    t.to('y');
    expect(t.log).toEqual(['+x', '-x', '+y']);
    t.unmount();
    expect(t.log).toEqual(['+x', '-x', '+y', '-y']);
  });

  test('stays down after a press until the pointer or focus arrives again', () => {
    const t = logged();
    fireEvent.pointerEnter(t.button);
    fireEvent.click(t.button);
    t.to('x', t.held);
    t.to('y');
    expect(t.log).toEqual(['+x', '-x']);
    fireEvent.pointerLeave(t.button);
    fireEvent.pointerEnter(t.button);
    expect(t.log).toEqual(['+x', '-x', '+y']);
  });

  test('is shown once by a preview that draws its owner again', () => {
    const shown = vi.fn();
    function Owner() {
      const [on, setOn] = useState(false);
      return <ActionButton label="Flip" active={on} preview={() => { shown(); setOn(true); return () => setOn(false); }} onPress={() => {}} />;
    }
    render(<Owner />);
    fireEvent.pointerEnter(screen.getByRole('button'));
    expect(shown).toHaveBeenCalledOnce();
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  });

  test('is not shown by a tap, nor by a touch that scrolls, and is by focus after either', () => {
    const t = logged();
    const touch = { pointerType: 'touch' };
    fireEvent.pointerEnter(t.button, touch);
    fireEvent.pointerLeave(t.button, touch);
    act(() => t.button.focus());
    fireEvent.click(t.button);
    act(() => t.button.blur());
    fireEvent.pointerEnter(t.button, touch);
    fireEvent.pointerCancel(t.button, touch);
    fireEvent.pointerLeave(t.button, touch);
    expect(t.log).toEqual([]);
    act(() => t.button.focus());
    expect(t.log).toEqual(['+x']);
  });

  test('moves to the scope a shared toolbar now runs its action in', () => {
    const log: string[] = [];
    const registries: Record<string, ActionsRegistry> = {};
    function Canvas({ name }: { name: string }) {
      registries[name] = useActionsRegistry()!;
      return null;
    }
    render(
      <ActionsProvider>
        <ActionLeaf leaf={{ kind: 'action', name: 'Flip', description: '', action: 'flip', default: undefined }} path="flip" />
        <InputScope><Canvas name="one" /></InputScope>
        <InputScope><Canvas name="two" /></InputScope>
      </ActionsProvider>,
    );
    act(() => {
      for (const [name, reg] of Object.entries(registries)) {
        const flip: Action = {
          id: dynamicActionId('flip'), label: 'Flip', invoker: { timing: 'immediate', run: () => {} },
          preview: () => { log.push(`+${name}`); return () => { log.push(`-${name}`); }; },
        };
        reg.register(flip);
      }
      registries.one!.activate();
    });
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Flip' }));
    expect(log).toEqual(['+one']);
    act(() => registries.two!.activate());
    expect(log).toEqual(['+one', '-one', '+two']);
  });
});
