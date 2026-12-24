import { createPortal } from 'react-dom';

import { afterEach, expect, it } from 'vitest';
import { pref } from '@weasel-js/prefs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ActionsProvider, useAction, useMenus } from '@weasel-js/routing/react';
import { ContextMenuHost } from './ContextMenuHost';
import { useContextMenu } from './useContextMenu';

afterEach(cleanup);

const del = { id: 'delete', label: 'Delete', invoker: { timing: 'immediate' as const, run: () => {} } };
const paste = { id: 'paste', label: 'Paste', invoker: { timing: 'immediate' as const, run: () => {} } };
const MENUS = [
  { id: 'row', menu: pref.group('', { delete: pref.action('delete') }) },
  { id: 'list', menu: pref.group('', { paste: pref.action('paste') }) },
];
const PARAMS = { nodeId: 'n1' };

function Row({ menu }: { menu: string }) {
  useAction(del);
  useAction(paste);
  useMenus(MENUS);
  const { ref, onContextMenu } = useContextMenu(menu, { params: PARAMS });
  return <div ref={ref} onContextMenu={onContextMenu}>row</div>;
}

const mount = (menu: string) => render(<ActionsProvider><Row menu={menu} /><ContextMenuHost /></ActionsProvider>);

it('opens the named menu at the pointer and blocks the browser menu', () => {
  mount('row');
  const ev = fireEvent.contextMenu(screen.getByText('row'), { clientX: 20, clientY: 30 });
  expect(ev).toBe(false);
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeTruthy();
});

it('leaves the browser menu alone when no such menu exists', () => {
  mount('missing');
  const ev = fireEvent.contextMenu(screen.getByText('row'), { clientX: 20, clientY: 30 });
  expect(ev).toBe(true);
  expect(screen.queryByRole('menu')).toBeNull();
});

it('highlights the first row of a menu raised from the keyboard, and none of one raised by the pointer', () => {
  mount('row');
  const fire = (init: Record<string, unknown>) => {
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    Object.assign(ev, init);
    fireEvent(screen.getByText('row'), ev);
    return screen.getByRole('menu').getAttribute('aria-activedescendant');
  };
  expect(fire({})).toBeNull();
  expect(fire({ pointerType: 'mouse' })).toBeNull();
  expect(fire({ pointerType: '' })).toBe(screen.getByRole('menuitem', { name: 'Delete' }).id);
  expect(fire({ mozInputSource: 6 })).toBe(screen.getByRole('menuitem', { name: 'Delete' }).id);
});

it('reads a plain mouse event, as WebKit fires, as from the keyboard when the ContextMenu key or Shift+F10 raised it', () => {
  mount('row');
  const row = screen.getByText('row');
  const fire = () => {
    fireEvent(row, new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    return screen.getByRole('menu').getAttribute('aria-activedescendant');
  };
  fireEvent.keyDown(row, { key: 'ContextMenu' });
  expect(fire()).toBe(screen.getByRole('menuitem', { name: 'Delete' }).id);
  // The key raised one menu only.
  expect(fire()).toBeNull();
  fireEvent.keyDown(row, { key: 'ContextMenu' });
  fireEvent.pointerDown(row);
  expect(fire()).toBeNull();
  fireEvent.keyDown(row, { key: 'F10', shiftKey: true });
  expect(fire()).toBe(screen.getByRole('menuitem', { name: 'Delete' }).id);
  fireEvent.keyDown(row, { key: 'a' });
  expect(fire()).toBeNull();
});

function Nested() {
  useAction(del);
  useAction(paste);
  useMenus(MENUS);
  const list = useContextMenu('list');
  const row = useContextMenu('row');
  return <div {...list}><div {...row}>row</div>list</div>;
}

it('keeps the menu a nested element opened, rather than an ancestor using the hook replacing it', () => {
  render(<ActionsProvider><Nested /><ContextMenuHost /></ActionsProvider>);
  fireEvent.contextMenu(screen.getByText('row'), { clientX: 20, clientY: 30 });
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: 'Paste' })).toBeNull();
});

it('recognizes a keyboard context menu from an iframe trigger with the host in the parent', () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  try {
    const body = frame.contentDocument!.body;
    render(<ActionsProvider>{createPortal(<Row menu="row" />, body)}<ContextMenuHost /></ActionsProvider>);
    const row = body.firstElementChild!;
    fireEvent.keyDown(row, { key: 'F10', shiftKey: true });
    fireEvent.contextMenu(row);
    expect(screen.getByRole('menu').getAttribute('aria-activedescendant'))
      .toBe(screen.getByRole('menuitem', { name: 'Delete' }).id);
  } finally {
    cleanup();
    frame.remove();
  }
});

it('runs an item with the params a call names, over the hook\'s own', () => {
  const runs: unknown[] = [];
  const named = { id: 'named', label: 'Named', invoker: { timing: 'immediate' as const, run: (_d: unknown, p: unknown) => { runs.push(p); } } };
  const menus = [{ id: 'named', menu: pref.group('', { named: pref.action('named') }) }];
  function Rows() {
    useAction(named);
    useMenus(menus);
    const { ref, onContextMenu } = useContextMenu('named', { params: { from: 'list', nodeId: 'none' } });
    return (
      <div ref={ref}>
        <div onContextMenu={(e) => onContextMenu(e, { nodeId: 'a' })}>a</div>
        <div onContextMenu={(e) => onContextMenu(e, { nodeId: 'b' })}>b</div>
      </div>
    );
  }
  render(<ActionsProvider><Rows /><ContextMenuHost /></ActionsProvider>);
  fireEvent.contextMenu(screen.getByText('b'), { clientX: 20, clientY: 30 });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Named' }));
  expect(runs).toEqual([expect.objectContaining({ from: 'list', nodeId: 'b' })]);
});

function PortalRow() {
  useAction(del);
  useMenus(MENUS);
  const { ref, onContextMenu } = useContextMenu('row');
  return (
    <div ref={ref} onContextMenu={onContextMenu}>
      <button type="button">bar button</button>
      {createPortal(<input aria-label="Radius" />, document.body)}
    </div>
  );
}

it('opens nothing, and leaves the native menu, for a contextmenu React bubbles up from a portal', () => {
  render(<ActionsProvider><PortalRow /><ContextMenuHost /></ActionsProvider>);
  expect(fireEvent.contextMenu(screen.getByRole('textbox', { name: 'Radius' }))).toBe(true);
  expect(screen.queryByRole('menu')).toBeNull();
  expect(fireEvent.contextMenu(screen.getByRole('button', { name: 'bar button' }))).toBe(false);
  expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeTruthy();
});
