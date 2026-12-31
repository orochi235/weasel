import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { ActionsProvider, useCommand } from '@weasel-js/routing/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { ActionDisabledReason, type Action } from '@weasel-js/routing';
import { RegisterAction } from '@weasel-js/routing/testing/registerAction';
import { BarMenu } from './BarMenu';
import { RunScope } from '../../Run';
import { Disabled, ReadOnly } from '../../Disabled';

afterEach(cleanup);

const FILE: PrefGroup = {
  name: 'File', description: '', as: 'menu',
  children: { open: { kind: 'action', action: 'file.open', name: '', description: '', default: undefined } },
};

function Command() {
  useCommand('file.open', 'Open', () => {});
  return null;
}

describe('BarMenu', () => {
  it('opens beside its button on the side a curved bar gives it', async () => {
    // jsdom lays nothing out: the button is a 40 by 20 box at (100, 100), and the menu 0 by 0.
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = () => ({ x: 100, y: 100, left: 100, top: 100, right: 140, bottom: 120, width: 40, height: 20, toJSON: () => {} }) as DOMRect;
    try {
      await renderSettled(
        <ActionsProvider>
          <Command />
          <RunScope side="right"><BarMenu label="File" schema={FILE} values={() => undefined} defaultOpen /></RunScope>
        </ActionsProvider>,
      );
      const menu = screen.getByRole('menu');
      expect(menu.style.left).toBe('140px');
      expect(menu.style.top).toBe('100px');
    } finally {
      Element.prototype.getBoundingClientRect = rect;
    }
  });

  it('opens on mount with defaultOpen', async () => {
    await renderSettled(<ActionsProvider><Command /><BarMenu label="File" schema={FILE} values={() => undefined} defaultOpen /></ActionsProvider>);
    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeDefined();
  });

  it('opens with defaultOpen when its command registers after it mounts', async () => {
    await renderSettled(<ActionsProvider><BarMenu label="File" schema={FILE} values={() => undefined} defaultOpen /><Command /></ActionsProvider>);
    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeDefined();
  });

  it('shows a tooltip from its description, and still opens its menu on click', async () => {
    await renderSettled(<ActionsProvider><Command /><BarMenu label="File" description="File commands" schema={FILE} values={() => undefined} /></ActionsProvider>);
    const trigger = screen.getByRole('button', { name: /File/ });
    // React Aria opens a tooltip only on focus-visible, which keyboard modality grants.
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => trigger.focus());
    expect(screen.getByRole('tooltip').textContent).toContain('File commands');
    act(() => { fireEvent.click(trigger); });
    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeDefined();
  });

  it('leaves focus in another menu when a menu that opened itself closes', async () => {
    await renderSettled(
      <ActionsProvider>
        <Command />
        <BarMenu label="File" schema={FILE} values={() => undefined} defaultOpen />
        <div role="menu" tabIndex={-1} aria-label="Other" />
      </ActionsProvider>,
    );
    const other = screen.getByRole('menu', { name: 'Other' });
    act(() => other.focus());
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(screen.queryByRole('menuitem', { name: 'Open' })).toBeNull();
    expect(document.activeElement).toBe(other);
  });

  it('takes focus back when focus is in its own submenu as it closes', async () => {
    const NESTED: PrefGroup = {
      name: 'File', description: '', as: 'menu',
      children: { more: { name: 'More', description: '', as: 'menu', children: FILE.children } },
    };
    await renderSettled(<ActionsProvider><Command /><BarMenu label="File" schema={NESTED} values={() => undefined} defaultOpen /></ActionsProvider>);
    act(() => { fireEvent.click(screen.getByRole('menuitem', { name: /^More/ })); });
    const sub = screen.getAllByRole('menu').at(-1)!;
    act(() => sub.focus());
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /File/ }));
  });

  it('stays shut in a disabled bar, defaultOpen or not', async () => {
    await renderSettled(<ActionsProvider><Command /><Disabled when><BarMenu label="File" schema={FILE} values={() => undefined} defaultOpen /></Disabled></ActionsProvider>);
    expect(screen.queryByRole('menuitem', { name: 'Open' })).toBeNull();
    const trigger = screen.getByRole('button', { name: /File/ });
    act(() => { fireEvent.pointerDown(trigger); fireEvent.click(trigger); });
    expect(screen.queryByRole('menuitem', { name: 'Open' })).toBeNull();
    expect(trigger.getAttribute('aria-disabled')).toBe('true');
    expect(trigger.hasAttribute('data-disabled')).toBe(true);
  });

  it('closes its open menu when its bar turns disabled', async () => {
    const bar = (off: boolean) => <ActionsProvider><Command /><Disabled when={off}><BarMenu label="File" schema={FILE} values={() => undefined} defaultOpen /></Disabled></ActionsProvider>;
    const { rerender } = await renderSettled(bar(false));
    expect(screen.getByRole('menuitem', { name: 'Open' })).toBeDefined();
    act(() => { rerender(bar(true)); });
    expect(screen.queryByRole('menuitem', { name: 'Open' })).toBeNull();
  });

  it('opens in a read-only bar onto rows that change nothing', async () => {
    const VIEW: PrefGroup = {
      name: 'View', description: '', as: 'menu',
      children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false } },
    };
    const changes: string[] = [];
    await renderSettled(
      <ReadOnly when><BarMenu label="View" schema={VIEW} values={() => false} onChange={(path) => { changes.push(path); }} defaultOpen /></ReadOnly>,
    );
    act(() => { fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Grid' })); });
    expect(changes).toEqual([]);
  });

  it('changes nothing from a menu open as its bar turns read-only', async () => {
    const VIEW: PrefGroup = {
      name: 'View', description: '', as: 'menu',
      children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false } },
    };
    const changes: string[] = [];
    const bar = (held: boolean) => <ReadOnly when={held}><BarMenu label="View" schema={VIEW} values={() => false} onChange={(path) => { changes.push(path); }} defaultOpen /></ReadOnly>;
    const { rerender } = await renderSettled(bar(false));
    act(() => { rerender(bar(true)); });
    act(() => { fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Grid' })); });
    expect(changes).toEqual([]);
  });
});


it('opens a pending default when a preference reveals its first row', async () => {
  const schema: PrefGroup = {
    ...FILE,
    children: {
      open: { kind: 'action', action: 'file.open', name: '', description: '', default: undefined, showIf: { path: 'visible' } },
    },
  };
  const bar = (visible: boolean) => (
    <ActionsProvider><Command /><BarMenu label="File" schema={schema} values={() => visible} defaultOpen /></ActionsProvider>
  );
  const { rerender } = await renderSettled(bar(false));
  expect(screen.queryByRole('menu')).toBeNull();
  rerender(bar(true));
  expect(await screen.findByRole('menuitem', { name: 'Open' })).toBeInTheDocument();
});

describe('a BarMenu handed another schema', () => {
  function Commands() {
    useCommand('file.open', 'Open', () => {});
    useCommand('file.save', 'Save', () => {});
    return null;
  }
  const menu = (...actions: string[]): PrefGroup => ({
    ...FILE,
    children: Object.fromEntries(actions.map((action) => [action.replace('.', '-'), { kind: 'action', action, name: '', description: '', default: undefined }])),
  });
  const bar = (schema: PrefGroup) => <ActionsProvider><Commands /><BarMenu label="File" schema={schema} values={() => undefined} defaultOpen /></ActionsProvider>;
  const items = () => screen.queryAllByRole('menuitem').map((item) => item.textContent);

  it('redraws its open menu with the new rows', async () => {
    const { rerender } = await renderSettled(bar(menu('file.open')));
    act(() => { rerender(bar(menu('file.open', 'file.save'))); });
    expect(items()).toEqual(['Open', 'Save']);
  });

  it('stays closed where the reader closed it', async () => {
    const { rerender } = await renderSettled(bar(menu('file.open')));
    const trigger = screen.getByRole('button', { name: /File/ });
    act(() => { fireEvent.pointerDown(trigger, { button: 0 }); fireEvent.click(trigger, { detail: 1 }); });
    expect(items()).toEqual([]);
    act(() => { rerender(bar(menu('file.save'))); });
    expect(items()).toEqual([]);
  });

  it('opens by defaultOpen at its first row, whether it never had one or lost them all', async () => {
    const { rerender } = await renderSettled(bar(menu()));
    expect(items()).toEqual([]);
    act(() => { rerender(bar(menu('file.open'))); });
    expect(items()).toEqual(['Open']);
    act(() => { rerender(bar(menu())); });
    expect(items()).toEqual([]);
    act(() => { rerender(bar(menu('file.save'))); });
    expect(items()).toEqual(['Save']);
  });
});

describe('an open BarMenu nothing in it has written', () => {
  const schema: PrefGroup = {
    ...FILE,
    children: {
      open: { kind: 'action', action: 'file.open', name: '', description: '', default: undefined },
      save: { kind: 'action', action: 'file.save', name: '', description: '', default: undefined, showIf: { path: 'visible' } },
    },
  };
  const items = () => screen.queryAllByRole('menuitem').map((item) => item.textContent);

  it('redraws when it is handed other values', async () => {
    function Commands() {
      useCommand('file.open', 'Open', () => {});
      useCommand('file.save', 'Save', () => {});
      return null;
    }
    const bar = (visible: boolean) => <ActionsProvider><Commands /><BarMenu label="File" schema={schema} values={() => visible} defaultOpen /></ActionsProvider>;
    const { rerender } = await renderSettled(bar(false));
    expect(items()).toEqual(['Open']);
    act(() => { rerender(bar(true)); });
    expect(items()).toEqual(['Open', 'Save']);
  });

  it('redraws when an action is registered again, enabled', async () => {
    const open = (enabled: boolean): Action => ({ id: 'file.open', label: 'Open', enabled: () => enabled || ActionDisabledReason.NotApplicable, invoker: { timing: 'immediate', run: () => {} } });
    const both: PrefGroup = {
      ...FILE,
      children: {
        open: { kind: 'action', action: 'file.open', name: '', description: '', default: undefined },
        save: { kind: 'action', action: 'file.save', name: '', description: '', default: undefined },
      },
    };
    const bar = (enabled: boolean) => (
      <ActionsProvider>
        <RegisterAction action={open(enabled)} />
        <RegisterAction action={{ id: 'file.save', label: 'Save', invoker: { timing: 'immediate', run: () => {} } }} />
        <BarMenu label="File" schema={both} values={() => undefined} defaultOpen />
      </ActionsProvider>
    );
    const { rerender } = await renderSettled(bar(false));
    const row = () => screen.getByRole('menuitem', { name: 'Open' });
    expect(row().getAttribute('aria-disabled')).toBe('true');
    act(() => { rerender(bar(true)); });
    expect(row().getAttribute('aria-disabled')).toBeNull();
  });
});

describe('an open BarMenu whose host changes under it', () => {
  const VIEW: PrefGroup = {
    name: 'View', description: '', as: 'menu',
    children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false, showIf: { path: 'shown' } } },
  };

  it('writes through the onChange it is given now, not the one its rows were drawn with', async () => {
    const saves: string[] = [];
    const values = (path: string) => path === 'shown' || undefined;
    const bar = (doc: string) => <BarMenu label="View" schema={VIEW} values={values} onChange={(path) => { saves.push(`${doc}:${path}`); }} defaultOpen />;
    const { rerender } = await renderSettled(bar('a'));
    act(() => { rerender(bar('b')); });
    act(() => { fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Grid' })); });
    expect(saves).toEqual(['b:grid']);
  });

  it('opens by defaultOpen again when a value takes its last row away and then gives it back', async () => {
    const bar = (shown: boolean) => <BarMenu label="View" schema={VIEW} values={(path) => (path === 'shown' ? shown : undefined)} onChange={() => {}} defaultOpen />;
    const { rerender } = await renderSettled(bar(true));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    act(() => { rerender(bar(false)); });
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(bar(true));
    expect(await screen.findByRole('menuitemcheckbox', { name: 'Grid' })).toBeInTheDocument();
  });
});
