import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ActionsProvider } from '@weasel-js/routing/react';
import { ActionDisabledReason, type Action } from '@weasel-js/routing';
import { pref, type PrefGroup } from '@weasel-js/prefs';
import { MenuBar } from './MenuBar';
import { menuBarTitles } from './menuBarTitles';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { Disabled, ReadOnly } from '../Disabled';

afterEach(cleanup);

const ran: string[] = [];
beforeEach(() => { ran.length = 0; });
const act1 = (id: string, label: string): Action => ({ id, label, invoker: { timing: 'immediate', run: () => { ran.push(id); } } });
const ACTIONS = [act1('file.new', 'New'), act1('file.open', 'Open'), act1('edit.undo', 'Undo')];

const SCHEMA: PrefGroup = pref.group('', {
  file: { ...pref.group('File', { new: pref.action('file.new'), open: pref.action('file.open') }, { as: 'menu' }), access: 'f' },
  edit: pref.group('Edit', { undo: pref.action('edit.undo') }, { as: 'menu' }),
});

/** File with a submenu first, so the first row opens it. */
const WITH_SUBMENU: PrefGroup = pref.group('', {
  file: pref.group('File', {
    more: pref.group('More', { open: pref.action('file.open') }, { as: 'menu' }),
    new: pref.action('file.new'),
  }, { as: 'menu' }),
  edit: SCHEMA.children.edit!,
});

function setup(schema = SCHEMA) {
  render(
    <ActionsProvider>
      <RegisterActions actions={ACTIONS} />
      <button type="button">Before</button>
      <MenuBar schema={schema} />
    </ActionsProvider>,
  );
  return { file: screen.queryByRole('menuitem', { name: 'File' })!, edit: screen.queryByRole('menuitem', { name: 'Edit' })! };
}

const rowNames = () => screen.getAllByRole('menuitem').filter((el) => el.closest('[role="menu"]')).map((el) => el.textContent);

describe('menuBarTitles', () => {
  it('makes each menu group a title and each run of anything else one other', () => {
    const titles = menuBarTitles(pref.group('', {
      a: pref.group('A', {}, { as: 'menu' }),
      b: pref.boolean('B', false),
      c: pref.boolean('C', false),
      d: pref.group('D', {}, { as: 'menu' }),
    }));
    expect(titles.map((t) => t.kind)).toEqual(['menu', 'other', 'menu']);
    const other = titles[1]!;
    expect(other.kind === 'other' && Object.keys(other.schema.children)).toEqual(['b', 'c']);
  });
});

describe('MenuBar', () => {
  it('draws a menubar of titles, underlining a declared access letter', () => {
    const { file, edit } = setup();
    expect(screen.getByRole('menubar', { name: 'Menu bar' })).toBeDefined();
    expect(file.parentElement).toBe(screen.getByRole('menubar'));
    expect(file.querySelector('span span')?.textContent).toBe('F');
    expect(edit.querySelector('span span')).toBeNull();
    expect(file.getAttribute('aria-haspopup')).toBe('menu');
    expect([file.tabIndex, edit.tabIndex]).toEqual([0, -1]);
  });

  it('opens a title’s menu on press, and closes it on a second press', () => {
    const { file } = setup();
    fireEvent.pointerDown(file);
    expect(screen.getByRole('menu').getAttribute('aria-labelledby')).toBe(file.id);
    expect(rowNames()).toEqual(['New', 'Open']);
    expect(file.getAttribute('aria-expanded')).toBe('true');
    fireEvent.pointerDown(file);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('switches to another title’s menu when the pointer moves onto it', () => {
    const { file, edit } = setup();
    fireEvent.pointerDown(file);
    fireEvent.pointerEnter(edit);
    expect(rowNames()).toEqual(['Undo']);
  });

  it.each(['touch', 'pen'])('switches to another title’s menu on a %s tap, whose pointerenter comes just before its press', (pointerType) => {
    const { file, edit } = setup();
    fireEvent.pointerDown(file);
    fireEvent.pointerEnter(edit, { pointerType });
    fireEvent.pointerDown(edit, { pointerType });
    expect(screen.getByRole('menu').getAttribute('aria-labelledby')).toBe(edit.id);
  });

  it('names the open menu by its title when the title’s key holds a space', () => {
    setup(pref.group('', { 'my tools': pref.group('Tools', { new: pref.action('file.new') }, { as: 'menu' }) }));
    const tools = screen.getByRole('menuitem', { name: 'Tools' });
    fireEvent.pointerDown(tools);
    const ids = screen.getByRole('menu').getAttribute('aria-labelledby')!.split(/\s+/);
    expect(ids.map((id) => document.getElementById(id))).toEqual([tools]);
  });

  it('keeps the title that last had focus tabbable after the pointer opens and closes another', () => {
    const { file, edit } = setup();
    act(() => file.focus());
    fireEvent.pointerDown(edit);
    fireEvent.pointerDown(edit);
    expect(screen.queryByRole('menu')).toBeNull();
    expect([file.tabIndex, edit.tabIndex]).toEqual([0, -1]);
  });

  it('runs the row a press on a title is released over', () => {
    const { file } = setup();
    fireEvent.pointerDown(file);
    fireEvent.pointerUp(screen.getByRole('menuitem', { name: 'Open' }));
    expect(ran).toEqual(['file.open']);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps the menu open, running nothing, when a press is released off any row', () => {
    const { file } = setup();
    fireEvent.pointerDown(file);
    fireEvent.pointerUp(file);
    expect(screen.getByRole('menu')).toBeDefined();
    expect(ran).toEqual([]);
  });

  it('walks the titles with Left and Right, and opens one with Down, its first row highlighted', () => {
    const { file, edit } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(edit);
    fireEvent.keyDown(edit, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(file);
    fireEvent.keyDown(file, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(edit);
    fireEvent.keyDown(edit, { key: 'ArrowDown' });
    const menu = screen.getByRole('menu');
    expect(rowNames()).toEqual(['Undo']);
    expect(menu.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: 'Undo' }).id);
  });

  it('moves focus to the first and last title on Home and End', () => {
    const { file, edit } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'End' });
    expect(document.activeElement).toBe(edit);
    fireEvent.keyDown(edit, { key: 'Home' });
    expect(document.activeElement).toBe(file);
  });

  describe('in a right-to-left layout', () => {
    beforeEach(() => { document.documentElement.dir = 'rtl'; });
    afterEach(() => { document.documentElement.removeAttribute('dir'); });

    it('steps to the next title on Left and the previous on Right', () => {
      const { file, edit } = setup(pref.group('', {
        ...SCHEMA.children,
        view: pref.group('View', { undo: pref.action('edit.undo') }, { as: 'menu' }),
      }));
      act(() => file.focus());
      fireEvent.keyDown(file, { key: 'ArrowLeft' });
      expect(document.activeElement).toBe(edit);
      fireEvent.keyDown(edit, { key: 'ArrowRight' });
      expect(document.activeElement).toBe(file);
    });

    it('opens a submenu on Left, closes it on Right, and runs on to the next menu on Left', () => {
      const { file } = setup(WITH_SUBMENU);
      act(() => file.focus());
      fireEvent.keyDown(file, { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      expect(screen.getAllByRole('menu')).toHaveLength(2);
      fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
      expect(screen.getAllByRole('menu')).toHaveLength(1);
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
      expect(rowNames()).toEqual(['Undo']);
    });
  });

  it('moves to the neighboring menu, open, on Left or Right inside one', () => {
    const { file } = setup();
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'Enter' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
    expect(rowNames()).toEqual(['Undo']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
    expect(rowNames()).toEqual(['New', 'Open']);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowLeft' });
    expect(rowNames()).toEqual(['Undo']);
    expect(document.activeElement).toBe(screen.getByRole('menu'));
  });

  it('closes on Escape to its title, and leaves the bar on a second Escape', () => {
    const { file } = setup();
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(file);
    fireEvent.keyDown(file, { key: 'Escape' });
    expect(document.activeElement).toBe(before);
  });

  it('draws a run of non-menu entries after the menubar, outside it', () => {
    render(
      <MenuBar
        schema={pref.group('', {
          file: pref.group('File', { snap: pref.boolean('Snap', false) }, { as: 'menu' }),
          zoom: pref.number('Zoom', 100),
          edit: pref.group('Edit', { grid: pref.boolean('Grid', false) }, { as: 'menu' }),
        })}
        values={{ zoom: 150 }}
      />,
    );
    const bar = screen.getByRole('menubar');
    expect(bar.textContent).not.toContain('Zoom');
    expect([...bar.children].map((el) => el.getAttribute('role'))).toEqual(['menuitem', 'menuitem']);
    expect(bar.parentElement!.textContent).toContain('Zoom');
  });

  it('still gives focus back after a title regains focus from nowhere, as when the window is refocused', () => {
    const { file } = setup();
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    act(() => file.focus());
    fireEvent.focusIn(file, { relatedTarget: null });
    fireEvent.keyDown(file, { key: 'Escape' });
    expect(document.activeElement).toBe(before);
  });

  it('gives focus back to an app’s own menu that had it, which is not one of the bar’s', () => {
    render(
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <div role="menu" tabIndex={-1} aria-label="App menu" />
        <MenuBar schema={SCHEMA} />
      </ActionsProvider>,
    );
    const app = screen.getByRole('menu', { name: 'App menu' });
    const file = screen.getByRole('menuitem', { name: 'File' });
    act(() => app.focus());
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'Escape' });
    expect(document.activeElement).toBe(app);
  });

  it('gives focus back in another document it is drawn into, as a same-origin popout is', () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const before = doc.body.appendChild(doc.createElement('button'));
    const host = doc.body.appendChild(doc.createElement('div'));
    render(<ActionsProvider><RegisterActions actions={ACTIONS} /><MenuBar schema={SCHEMA} /></ActionsProvider>, { container: host });
    const file = doc.querySelector<HTMLElement>('[role="menuitem"]')!;
    act(() => before.focus());
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'Escape' });
    expect(doc.activeElement).toBe(before);
    cleanup();
    frame.remove();
  });

  it('gives focus back to where it was after a menu opened by press is escaped twice', () => {
    const { file } = setup();
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    fireEvent.pointerDown(file);
    expect(document.activeElement).toBe(screen.getByRole('menu'));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(document.activeElement).toBe(file);
    fireEvent.keyDown(file, { key: 'Escape' });
    expect(document.activeElement).toBe(before);
  });

  it('keeps focus in the menus as the pointer switches them, giving it back to what had it when the last one closes', () => {
    const { file, edit } = setup();
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    fireEvent.pointerDown(file);
    const refocused = vi.fn();
    before.addEventListener('focus', refocused);
    fireEvent.pointerEnter(edit);
    expect(refocused).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('menu'));
    fireEvent.pointerDown(edit);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it('gives focus back to where it was, not to the title, when a row runs', () => {
    const { file } = setup();
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    fireEvent.pointerDown(file);
    fireEvent.pointerUp(screen.getByRole('menuitem', { name: 'Open' }));
    expect(ran).toEqual(['file.open']);
    expect(document.activeElement).toBe(before);
  });
});

describe('MenuBar focus after a dismiss that is not Escape', () => {
  /** Opens File's submenu from the keyboard, with focus first on Before, and closes only the submenu on Escape. */
  async function escapeSubmenu() {
    const { file } = setup(WITH_SUBMENU);
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });
    expect(screen.getAllByRole('menu')).toHaveLength(2);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    // Past the Escape keydown's own task, as a later dismiss would be.
    await act(() => new Promise((r) => setTimeout(r, 0)));
    return before;
  }

  it('gives focus back, not to the title, when a wheel closes the menu', async () => {
    const before = await escapeSubmenu();
    fireEvent.wheel(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it('gives focus back, not to the title, when a window blur closes the menu', async () => {
    const before = await escapeSubmenu();
    fireEvent.blur(window);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(before);
  });
});

describe('MenuBar conditions', () => {
  const GATED: PrefGroup = pref.group('', {
    on: pref.boolean('On', false),
    file: { ...pref.group('File', { new: pref.action('file.new') }, { as: 'menu' }), showIf: { path: 'on' } },
    edit: { ...pref.group('Edit', { undo: pref.action('edit.undo') }, { as: 'menu' }), enableIf: { path: 'on' } },
  });
  const gated = (on: boolean) => render(
    <ActionsProvider>
      <RegisterActions actions={ACTIONS} />
      <MenuBar schema={GATED} values={{ on }} />
    </ActionsProvider>,
  );

  it('leaves out a title whose showIf fails', () => {
    gated(false);
    expect(screen.queryByRole('menuitem', { name: 'File' })).toBeNull();
    cleanup();
    gated(true);
    expect(screen.getByRole('menuitem', { name: 'File' })).toBeDefined();
  });

  it('marks a title whose enableIf fails disabled, and opens it neither by press nor by key', () => {
    gated(false);
    const edit = screen.getByRole('menuitem', { name: 'Edit' });
    expect(edit.getAttribute('aria-disabled')).toBe('true');
    fireEvent.pointerDown(edit);
    act(() => edit.focus());
    for (const key of ['ArrowDown', 'Enter', ' ']) fireEvent.keyDown(edit, { key });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  const openThenFlip = (title: 'File' | 'Edit') => {
    const tree = (on: boolean) => (
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <MenuBar schema={GATED} values={{ on }} />
      </ActionsProvider>
    );
    const { rerender } = render(tree(true));
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: title }));
    expect(screen.getByRole('menu')).toBeDefined();
    rerender(tree(false));
  };

  it('closes an open menu whose title becomes hidden', () => {
    openThenFlip('File');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('gives focus back to what had it when a menu holding it closes for its title turning disabled', () => {
    const tree = (on: boolean) => (
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <button type="button">Before</button>
        <MenuBar schema={GATED} values={{ on }} />
      </ActionsProvider>
    );
    const { rerender } = render(tree(true));
    act(() => screen.getByRole('button', { name: 'Before' }).focus());
    const edit = screen.getByRole('menuitem', { name: 'Edit' });
    act(() => edit.focus());
    fireEvent.keyDown(edit, { key: 'ArrowDown' });
    expect(document.activeElement?.closest('[role="menu"]')).not.toBeNull();
    rerender(tree(false));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Before' }));
  });

  it('gives focus back to what had it when the focused title becomes hidden', () => {
    const tree = (on: boolean) => (
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <button type="button">Before</button>
        <MenuBar schema={GATED} values={{ on }} />
      </ActionsProvider>
    );
    const { rerender } = render(tree(true));
    const before = screen.getByRole('button', { name: 'Before' });
    act(() => before.focus());
    act(() => screen.getByRole('menuitem', { name: 'File' }).focus());
    rerender(tree(false));
    expect(screen.queryByRole('menuitem', { name: 'File' })).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it('keeps a run of non-menu entries mounted when its first entry is hidden or a menu between runs is', () => {
    const schema = pref.group('', {
      snap: { ...pref.boolean('Snap', false), showIf: { path: 'on' } },
      on: pref.boolean('On', false),
      zoom: pref.number('Zoom', 100),
      file: { ...pref.group('File', { new: pref.action('file.new') }, { as: 'menu' }), showIf: { path: 'on' } },
      grid: pref.boolean('Grid', false),
    });
    const tree = (on: boolean) => <ActionsProvider><MenuBar schema={schema} values={{ on }} /></ActionsProvider>;
    const { rerender } = render(tree(true));
    const runs = () => [...screen.getByRole('menubar').parentElement!.children].slice(1);
    const [first, second] = runs();
    expect(second).toBeDefined();
    rerender(tree(false));
    const now = runs();
    expect(now[0]).toBe(first);
    expect(now).toContain(second);
  });

  it('judges an entry beside the titles against the bar’s own schema when an over schema is given', () => {
    const schema = pref.group('', {
      view: pref.group('View', { grid: pref.boolean('Grid', true) }, { as: 'menu' }),
      zoom: { ...pref.number('Zoom', 100), showIf: { path: 'view.grid' } },
    });
    const over = pref.group('', { theme: pref.boolean('Theme', false) });
    render(<ActionsProvider><MenuBar schema={schema} over={over} /></ActionsProvider>);
    expect(screen.getByRole('menubar').parentElement!.textContent).toContain('Zoom');
  });

  const MIXED: PrefGroup = pref.group('', {
    on: pref.boolean('On', false),
    file: { ...pref.group('File', { new: pref.action('file.new') }, { as: 'menu' }) },
    edit: { ...pref.group('Edit', { undo: pref.action('edit.undo') }, { as: 'menu' }), enableIf: { path: 'on' } },
    view: pref.group('View', { undo: { ...pref.action('edit.undo'), showIf: { path: 'on' } } }, { as: 'menu' }),
  });
  /** File's menu open by press, with focus first on Before. */
  const openFile = () => {
    render(
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <button type="button">Before</button>
        <MenuBar schema={MIXED} values={{ on: false }} />
      </ActionsProvider>,
    );
    act(() => screen.getByRole('button', { name: 'Before' }).focus());
    const file = screen.getByRole('menuitem', { name: 'File' });
    fireEvent.pointerDown(file);
    expect(screen.getByRole('menu')).toBeDefined();
    return file;
  };

  it('steps past a disabled title with the arrow keys, as Left and Right from an open menu do', () => {
    const file = openFile();
    fireEvent.pointerDown(file);
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'View' }));
  });

  it('leaves the menu as it is on Right off a row when no other title can open', () => {
    render(
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <MenuBar schema={pref.group('', { file: WITH_SUBMENU.children.file! })} />
      </ActionsProvider>,
    );
    const file = screen.getByRole('menuitem', { name: 'File' });
    act(() => file.focus());
    fireEvent.keyDown(file, { key: 'ArrowDown' });
    const menu = screen.getByRole('menu');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    fireEvent.keyDown(menu, { key: 'ArrowRight' });
    const now = screen.getByRole('menu');
    expect(now).toBe(menu);
    expect(document.getElementById(now.getAttribute('aria-activedescendant')!)?.textContent).toBe('New');
  });

  it('closes an open menu when a disabled title is pressed', () => {
    const file = openFile();
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(file.getAttribute('aria-expanded')).not.toBe('true');
  });

  it('keeps focus in the bar when the pointer moves from an open menu onto a title with no rows', () => {
    openFile();
    const view = screen.getByRole('menuitem', { name: 'View' });
    fireEvent.pointerEnter(view);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(view);
  });

  it('keeps tracking the pointer past a title with no rows, opening the next title it moves onto', () => {
    render(
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <MenuBar schema={pref.group('', { ...MIXED.children, edit: SCHEMA.children.edit! })} values={{ on: false }} />
      </ActionsProvider>,
    );
    const view = screen.getByRole('menuitem', { name: 'View' });
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'File' }));
    fireEvent.pointerEnter(view);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(view.getAttribute('aria-expanded')).toBe('false');
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(rowNames()).toEqual(['Undo']);
  });

  it.each([
    ['a press elsewhere', () => { fireEvent.pointerDown(document.body); }],
    ['focus leaving the bar', () => { act(() => { screen.getByRole('button', { name: 'Before' }).focus(); }); }],
  ])('stops tracking the pointer past a title with no rows on %s, so a later hover opens nothing', (_, away) => {
    render(
      <ActionsProvider>
        <RegisterActions actions={ACTIONS} />
        <button type="button">Before</button>
        <MenuBar schema={pref.group('', { ...MIXED.children, edit: SCHEMA.children.edit! })} values={{ on: false }} />
      </ActionsProvider>,
    );
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'File' }));
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'View' }));
    away();
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes an open menu whose title becomes disabled', () => {
    openThenFlip('Edit');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Edit' }).getAttribute('aria-expanded')).not.toBe('true');
  });
});

describe('MenuBar in a Disabled or ReadOnly scope', () => {
  const VIEW: PrefGroup = pref.group('', { view: pref.group('View', { grid: pref.boolean('Grid', false) }, { as: 'menu' }) });

  it('opens no title inside a Disabled scope', () => {
    render(<ActionsProvider><Disabled><MenuBar schema={VIEW} /></Disabled></ActionsProvider>);
    const view = screen.getByRole('menuitem', { name: 'View' });
    expect(view.getAttribute('aria-disabled')).toBe('true');
    fireEvent.pointerDown(view);
    act(() => view.focus());
    fireEvent.keyDown(view, { key: 'ArrowDown' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('writes nothing from a menu row inside a ReadOnly scope', () => {
    const changes: unknown[] = [];
    render(
      <ActionsProvider>
        <ReadOnly><MenuBar schema={VIEW} values={{ 'view.grid': false }} onChange={(path, value) => changes.push([path, value])} /></ReadOnly>
      </ActionsProvider>,
    );
    const view = screen.getByRole('menuitem', { name: 'View' });
    act(() => view.focus());
    fireEvent.keyDown(view, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitemcheckbox', { name: 'Grid' })).toBeDefined();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Enter' });
    expect(changes).toEqual([]);
  });
});

describe('an open MenuBar menu nothing in it has written', () => {
  const schema = pref.group('', {
    file: pref.group('File', {
      new: pref.action('file.new'),
      open: { ...pref.action('file.open'), showIf: { path: 'on' } },
    }, { as: 'menu' }),
  });

  it('redraws when it is handed other values', () => {
    const tree = (on: boolean) => <ActionsProvider><RegisterActions actions={ACTIONS} /><MenuBar schema={schema} values={{ on }} /></ActionsProvider>;
    const { rerender } = render(tree(false));
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'File' }));
    expect(rowNames()).toEqual(['New']);
    act(() => { rerender(tree(true)); });
    expect(rowNames()).toEqual(['New', 'Open']);
  });

  it('refreshes open rows when a parent supplies a new schema', () => {
    let enabled = false;
    const action = { ...ACTIONS[0]!, enabled: () => enabled || ActionDisabledReason.NotApplicable };
    const actions = [action];
    const tree = () => (
      <ActionsProvider>
        <RegisterActions actions={actions} />
        <MenuBar schema={{ ...SCHEMA }} />
      </ActionsProvider>
    );
    const { rerender } = render(tree());
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'File' }));
    const row = () => screen.getByRole('menuitem', { name: 'New' });
    expect(row().getAttribute('aria-disabled')).toBe('true');
    enabled = true;
    rerender(tree());
    expect(row().getAttribute('aria-disabled')).toBeNull();
    enabled = false;
    rerender(tree());
    expect(row().getAttribute('aria-disabled')).toBe('true');
  });

  it('redraws when an action is registered again, enabled', () => {
    const tree = (enabled: boolean) => (
      <ActionsProvider>
        <RegisterActions actions={[{ ...ACTIONS[0]!, enabled: () => enabled || ActionDisabledReason.NotApplicable }, ACTIONS[1]!]} />
        <MenuBar schema={schema} values={{ on: false }} />
      </ActionsProvider>
    );
    const { rerender } = render(tree(false));
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'File' }));
    const row = () => screen.getAllByRole('menuitem').find((el) => el.closest('[role="menu"]') && el.textContent === 'New')!;
    expect(row().getAttribute('aria-disabled')).toBe('true');
    act(() => { rerender(tree(true)); });
    expect(row().getAttribute('aria-disabled')).toBeNull();
  });
});
