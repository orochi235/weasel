import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { createRef } from 'react';
import { createPortal } from 'react-dom';
import userEvent from '@testing-library/user-event';
import { Pressable } from '../Pressable';
import { ComboBox } from '../ComboBox';
import { Callout, CalloutTrigger } from './Callout';
import { renderWithIcons } from '../../testing/withIcons';

const OPTIONS = [{ value: 'a', label: 'Apple' }, { value: 'b', label: 'Banana' }];
const RECT = { x: 0, y: 0, width: 10, height: 10 };

function Composed({ onDismiss, combo }: { onDismiss: () => void; combo?: boolean }) {
  return (
    <CalloutTrigger>
      <Pressable>
        <button type="button">Explain</button>
      </Pressable>
      <Callout title="Heads up" onDismiss={onDismiss}>
        {combo ? <ComboBox aria-label="Fruit" options={OPTIONS} /> : 'Body text'}
      </Callout>
    </CalloutTrigger>
  );
}

/** Open the combo box's menu, then press Escape, which closes the menu and leaves the callout up. */
async function escapeTheMenu(): Promise<void> {
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('listbox')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
}

describe('Callout onDismiss and Escape', () => {
  it('stays quiet for an Escape that closed a menu inside a pinned callout', async () => {
    const onDismiss = vi.fn();
    renderWithIcons(
      <Callout open anchorRect={RECT} title="Note" onDismiss={onDismiss}>
        <ComboBox aria-label="Fruit" options={OPTIONS} />
      </Callout>,
    );
    await escapeTheMenu();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('stays quiet for an Escape that closed a menu inside a composed callout', async () => {
    const onDismiss = vi.fn();
    renderWithIcons(<Composed onDismiss={onDismiss} combo />);
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }));
    await escapeTheMenu();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not hold that Escape against a later close by other means', async () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    renderWithIcons(
      <>
        <button type="button">outside</button>
        <Callout open anchorRect={RECT} title="Note" onDismiss={onDismiss} onOpenChange={onOpenChange}>
          <ComboBox aria-label="Fruit" options={OPTIONS} />
        </Callout>
      </>,
    );
    await escapeTheMenu();
    await new Promise((r) => setTimeout(r, 0));
    await userEvent.setup().click(screen.getByRole('button', { name: 'outside' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('stays quiet for a close in the same turn as an Escape a menu inside took', async () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    renderWithIcons(
      <>
        <button type="button">outside</button>
        <Callout open anchorRect={RECT} title="Note" onDismiss={onDismiss} onOpenChange={onOpenChange}>
          <ComboBox aria-label="Fruit" options={OPTIONS} />
        </Callout>
      </>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox', { name: 'Fruit' }));
    await user.keyboard('{ArrowDown}');
    // The open menu hides the rest of the page from assistive technology, the outside button included.
    const outside = screen.getByRole('button', { name: 'outside', hidden: true });
    act(() => {
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Fruit' }), { key: 'Escape' });
      outside.focus();
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('stays quiet for a close in the same turn as an Escape a child handled and stopped', () => {
    const onDismiss = vi.fn();
    const onOpenChange = vi.fn();
    renderWithIcons(
      <>
        <button type="button">outside</button>
        <Callout open anchorRect={RECT} title="Note" onDismiss={onDismiss} onOpenChange={onOpenChange}>
          <input
            aria-label="Name"
            onKeyDown={(e) => {
              if (e.key !== 'Escape') return;
              e.stopPropagation();
              screen.getByRole('button', { name: 'outside' }).focus();
            }}
          />
        </Callout>
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'Name' });
    act(() => input.focus());
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' });
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('closes and reports for an Escape from content it portaled elsewhere', () => {
    const onDismiss = vi.fn();
    renderWithIcons(
      <Callout defaultOpen anchorRect={RECT} title="Note" onDismiss={onDismiss}>
        {createPortal(<input aria-label="Aside" />, document.body)}
      </Callout>,
    );
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Aside' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('keeps an Escape it handles from the overlays around it', () => {
    const onDismiss = vi.fn();
    const around = vi.fn();
    renderWithIcons(
      <div onKeyDown={around}>
        <Callout defaultOpen anchorRect={RECT} title="Note" onDismiss={onDismiss}>Body</Callout>
      </div>,
    );
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(around).not.toHaveBeenCalled();
  });

  it('honors isKeyboardDismissDisabled', () => {
    const onDismiss = vi.fn();
    renderWithIcons(<Callout defaultOpen isKeyboardDismissDisabled anchorRect={RECT} title="Note" onDismiss={onDismiss}>Body</Callout>);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('reports the Escape that closes a composed callout', () => {
    const onDismiss = vi.fn();
    renderWithIcons(<Composed onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape from the trigger focus stays on, composed or by triggerRef, reporting once', () => {
    const onDismiss = vi.fn();
    const composed = renderWithIcons(<Composed onDismiss={onDismiss} />);
    const explain = screen.getByRole('button', { name: 'Explain' });
    explain.focus();
    fireEvent.click(explain);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(explain, { key: 'Escape', repeat: true });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(explain, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(explain, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    composed.unmount();

    const byRef = vi.fn();
    const onOpenChange = vi.fn();
    const enclosing = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    renderWithIcons(
      <div onKeyDown={enclosing}>
        <button type="button" ref={ref}>Anchor</button>
        <Callout triggerRef={ref} defaultOpen title="Note" onDismiss={byRef} onOpenChange={onOpenChange}>Body</Callout>
      </div>,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Anchor' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(byRef).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(enclosing).not.toHaveBeenCalled();
  });
  it('hears Escape at its composed trigger when positioned by a rectangle', () => {
    const onDismiss = vi.fn();
    renderWithIcons(
      <CalloutTrigger>
        <Pressable><button type="button">Explain</button></Pressable>
        <Callout anchorRect={RECT} title="Note" onDismiss={onDismiss}>Body</Callout>
      </CalloutTrigger>,
    );
    const trigger = screen.getByRole('button', { name: 'Explain' });
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('follows the current anchor and lets its input take Escape first', () => {
    const onDismiss = vi.fn();
    const first = createRef<HTMLDivElement>();
    const second = createRef<HTMLDivElement>();
    const view = (moved: boolean) => (
      <>
        <div ref={first}><input aria-label="First" /></div>
        <div ref={second}>
          <input aria-label="Editing" onKeyDown={(e) => e.preventDefault()} />
          <input aria-label="Idle" />
        </div>
        <Callout triggerRef={moved ? second : first} defaultOpen title="Note" onDismiss={onDismiss}>Body</Callout>
      </>
    );
    const { rerender } = renderWithIcons(view(false));
    rerender(view(true));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'First' }), { key: 'Escape' });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Editing' }), { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Idle' }), { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

});
