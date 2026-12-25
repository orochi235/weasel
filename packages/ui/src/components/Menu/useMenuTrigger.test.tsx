import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  act(() => { fireEvent.pointerDown(document.body); });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Format' }));
  expect(set).toHaveBeenCalledExactlyOnceWith('Layer 2');
});

it('stays open through a resize while one of its fields is being edited, as an on-screen keyboard opening resizes the page', () => {
  const entries: MenuEntry[] = [{ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} }];
  let trigger: MenuTrigger | null = null;
  function Bar() {
    const t = useMenuTrigger();
    trigger = t;
    return <><button ref={t.button} id={t.id}>Format</button>{t.anchor}{t.portal}</>;
  }
  render(<Bar />);
  act(() => { trigger!.show(entries, 'pointer', true); });
  act(() => { screen.getByRole('textbox', { name: 'Name' }).focus(); });
  act(() => { fireEvent(window, new Event('resize')); });
  expect(screen.queryByRole('menu')).not.toBeNull();
  act(() => { (document.activeElement as HTMLElement).blur(); });
  act(() => { fireEvent(window, new Event('resize')); });
  expect(screen.queryByRole('menu')).toBeNull();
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

it.each(['layout shift', 'page scroll', 'shadow scroll'] as const)('keeps both menu levels attached after a %s', async (movement) => {
  const entries: MenuEntry[] = [{
    kind: 'submenu', key: 'more', label: 'More',
    entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }],
  }];
  function Bar() {
    const t = useMenuTrigger(document.body);
    return <>
      <button ref={t.button} id={t.id} onClick={() => t.show(entries, 'keyboard')}>Format</button>
      {t.anchor}{t.portal}
    </>;
  }
  const host = document.createElement('div');
  document.body.append(host);
  try {
    const strip = document.createElement('div');
    const root = movement === 'shadow scroll' ? host.attachShadow({ mode: 'open' }) : host;
    root.append(strip);
    render(<Bar />, { container: strip });
    const button = strip.querySelector('button')!;
    let top = 100;
    button.getBoundingClientRect = () => DOMRect.fromRect({ x: 40, y: top, width: 60, height: 20 });
    fireEvent.click(button);
    const parent = screen.getByRole('menu');
    screen.getByRole('menuitem', { name: 'More' }).getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 40, y: parseFloat(parent.style.top), width: 100, height: 20 });
    fireEvent.keyDown(parent, { key: 'ArrowRight' });
    const child = screen.getAllByRole('menu')[1]!;
    expect(child.style.top).toBe('120px');
    top = 60;
    if (movement !== 'layout shift') fireEvent.scroll(strip);
    await waitFor(() => expect(child.style.top).toBe('80px'));
    expect(parent.style.top).toBe('80px');
  } finally {
    cleanup();
    host.remove();
  }
});

it('opens portaled submenus in the reading direction of their trigger', () => {
  const entries: MenuEntry[] = [{
    kind: 'submenu', key: 'more', label: 'More',
    entries: [{ kind: 'item', key: 'a', label: 'A', run: () => {} }],
  }];
  function Bar() {
    const t = useMenuTrigger(document.body);
    return <div style={{ direction: 'ltr' }}>
      <button ref={t.button} id={t.id} style={{ direction: 'rtl' }} onClick={() => t.show(entries, 'keyboard')}>Format</button>
      {t.anchor}{t.portal}
    </div>;
  }
  render(<Bar />);
  fireEvent.click(screen.getByRole('button', { name: 'Format' }));
  const parent = screen.getByRole('menu');
  fireEvent.keyDown(parent, { key: 'ArrowLeft' });
  expect(screen.getAllByRole('menu').map((panel) => panel.dir)).toEqual(['rtl', 'rtl']);
});

it.each([undefined, 'Text formatting'])('names a menu portaled across its trigger’s shadow boundary (%s)', (name) => {
  const host = document.createElement('div');
  document.body.append(host);
  try {
    const container = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(container);
    const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', run: () => {} }];
    function Bar() {
      const t = useMenuTrigger(document.body);
      return <>
        <button ref={t.button} id={t.id} aria-label={name} onClick={() => t.show(entries, 'keyboard')}>Format</button>
        {t.anchor}{t.portal}
      </>;
    }
    const view = render(<Bar />, { container });
    fireEvent.click(container.querySelector('button')!);
    expect(screen.getByRole('menu', { name: name ?? 'Format' })).not.toHaveAttribute('aria-labelledby');
    view.unmount();
  } finally {
    host.remove();
  }
});

it('closes an open menu when its static entries become empty', () => {
  const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', run: () => {} }];
  function Button({ items }: { items: readonly MenuEntry[] }) {
    const t = useMenuTrigger(undefined, false, items);
    return <><button ref={t.button} onClick={() => t.show(items, 'keyboard')}>Format</button>{t.anchor}{t.portal}</>;
  }
  const view = render(<Button items={entries} />);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  expect(screen.getByRole('menu')).toHaveFocus();
  view.rerender(<Button items={[]} />);
  expect(screen.queryByRole('menu')).toBeNull();
  expect(button).toHaveFocus();
});
