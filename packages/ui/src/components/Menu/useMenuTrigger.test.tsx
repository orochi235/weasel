import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { useMenuTrigger, type MenuTrigger } from './useMenuTrigger';

afterEach(cleanup);

it('gives focus back to the button of a silently opened menu that closes while its color picker has focus', () => {
  const entries: MenuEntry[] = [{ kind: 'color', key: 'fill', label: 'Fill', value: '#336699', set: () => {} }];
  let trigger: MenuTrigger | null = null;
  function Bar() {
    const t = useMenuTrigger();
    trigger = t;
    return <><button ref={t.button} id={t.id}>Format</button>{t.anchor}{t.portal}</>;
  }
  render(<Bar />);
  act(() => { trigger!.show(entries, 'pointer', true); });
  fireEvent.click(screen.getByRole('menuitem', { name: /^Fill/ }));
  const input = screen.getByLabelText('Fill', { selector: 'input[type="color"]' });
  act(() => { input.focus(); });
  expect(document.activeElement).toBe(input);
  act(() => { trigger!.close(); });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Format' }));
});

it('gives focus back to the button of a silently opened menu dismissed while one of its fields has focus', () => {
  const set = vi.fn();
  const entries: MenuEntry[] = [{ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set }];
  let trigger: MenuTrigger | null = null;
  function Bar() {
    const t = useMenuTrigger();
    trigger = t;
    return <><button ref={t.button} id={t.id}>Format</button>{t.anchor}{t.portal}</>;
  }
  render(<Bar />);
  act(() => { trigger!.show(entries, 'pointer', true); });
  const field = screen.getByRole('textbox', { name: 'Name' });
  act(() => { field.focus(); });
  act(() => { fireEvent.change(field, { target: { value: 'Layer 2' } }); });
  act(() => { fireEvent(window, new Event('resize')); });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Format' }));
  expect(set).toHaveBeenCalledExactlyOnceWith('Layer 2');
});

it('leaves the menu open on a secondary press of its button, and closes it on a primary one', () => {
  const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', run: () => {} }];
  let trigger: MenuTrigger | null = null;
  function Bar() {
    const t = useMenuTrigger();
    trigger = t;
    return <><button ref={t.button} id={t.id} onPointerDown={t.press}>Format</button>{t.anchor}{t.portal}</>;
  }
  render(<Bar />);
  act(() => { trigger!.show(entries, 'pointer'); });
  const button = screen.getByRole('button', { name: 'Format' });
  fireEvent.pointerDown(button, { button: 2 });
  expect(screen.queryByRole('menu')).not.toBeNull();
  fireEvent.pointerDown(button, { button: 0 });
  expect(screen.queryByRole('menu')).toBeNull();
});

it('moves an open menu with its button when an ancestor scrolls', () => {
  const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', run: () => {} }];
  let trigger: MenuTrigger | null = null;
  function Bar() {
    const t = useMenuTrigger();
    trigger = t;
    return <div data-testid="strip"><button ref={t.button} id={t.id}>Format</button>{t.anchor}{t.portal}</div>;
  }
  render(<Bar />);
  const button = screen.getByRole('button', { name: 'Format' });
  button.getBoundingClientRect = () => DOMRect.fromRect({ x: 40, y: 100, width: 60, height: 20 });
  act(() => { trigger!.show(entries, 'pointer'); });
  const top = () => screen.getByRole('menu').style.top;
  const before = top();
  button.getBoundingClientRect = () => DOMRect.fromRect({ x: 40, y: 60, width: 60, height: 20 });
  act(() => { fireEvent.scroll(screen.getByTestId('strip')); });
  expect(top()).not.toBe(before);
  expect(top()).toBe('80px');
});
