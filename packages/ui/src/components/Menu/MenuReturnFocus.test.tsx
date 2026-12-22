import { afterEach, expect, it } from 'vitest';
import { useEffect } from 'react';
import { pref } from '@weasel-js/prefs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuHost } from '@weasel-js/routing';
import { ActionsProvider, useAction, useMenuHost, useMenus } from '@weasel-js/routing/react';
import { ContextMenuHost } from './ContextMenuHost';

afterEach(cleanup);

const cut = { id: 'cut', label: 'Cut', invoker: { timing: 'immediate' as const, run: () => {} } };
const MENUS = [{ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) }];

let host: MenuHost | null = null;
function Actions({ openOnMount = false }: { openOnMount?: boolean }) {
  useAction(cut);
  useMenus(MENUS);
  host = useMenuHost();
  useEffect(() => { if (openOnMount) host!.open({ menu: 'm', client: { x: 0, y: 0 }, source: 'keyboard' }); }, [openOnMount]);
  return null;
}

function App({ withHost = true, openOnMount = false }: { withHost?: boolean; openOnMount?: boolean }) {
  return (
    <ActionsProvider>
      <button>trigger</button>
      <input aria-label="elsewhere" />
      <Actions openOnMount={openOnMount} />
      {withHost && <ContextMenuHost />}
    </ActionsProvider>
  );
}

const trigger = () => screen.getByRole('button', { name: 'trigger' });
const openMenu = () => act(() => { host!.open({ menu: 'm', client: { x: 0, y: 0 }, source: 'keyboard' }); });

it('gives focus back to the trigger after closing a menu opened in the commit that mounts the host', () => {
  const { rerender } = render(<App withHost={false} />);
  act(() => { trigger().focus(); });
  rerender(<App openOnMount />);
  expect(document.activeElement).toBe(screen.getByRole('menu'));
  act(() => { fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' }); });
  expect(document.activeElement).toBe(trigger());
});

it('gives focus back to the trigger when the host unmounts with its menu open', () => {
  const { rerender } = render(<App />);
  act(() => { trigger().focus(); });
  openMenu();
  expect(document.activeElement).toBe(screen.getByRole('menu'));
  rerender(<App withHost={false} />);
  expect(document.activeElement).toBe(trigger());
});

it('leaves focus where it went when it left the menu before the menu closed', () => {
  render(<App />);
  act(() => { trigger().focus(); });
  openMenu();
  const elsewhere = screen.getByRole('textbox', { name: 'elsewhere' });
  act(() => { elsewhere.focus(); });
  act(() => { fireEvent(window, new Event('resize')); });
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(elsewhere);
});

it('leaves focus in another menu when the context menu closes', () => {
  render(<App />);
  act(() => { trigger().focus(); });
  openMenu();
  const other = document.createElement('div');
  other.setAttribute('role', 'menu');
  other.tabIndex = -1;
  document.body.append(other);
  try {
    act(() => { other.focus(); });
    act(() => { host!.close(); });
    expect(document.activeElement).toBe(other);
  } finally {
    other.remove();
  }
});
