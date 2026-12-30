import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { Profiler, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ActionDisabledReason, type DepRegistry } from '@weasel-js/routing';
import { ActionsProvider, DepRegistryProvider, useAction, useDepRegistry } from '@weasel-js/routing/react';
import { CommandPalette } from './CommandPalette';

afterEach(cleanup);
// jsdom has no layout, so no scrollIntoView; the palette calls it on every highlight.
beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

const runs = { duplicate: vi.fn(), delete: vi.fn(), group: vi.fn() };

function Actions() {
  useAction({
    id: 'duplicate',
    label: 'Duplicate',
    defaultBinding: { kind: 'key', key: 'd', mods: { mod: true } },
    invoker: { timing: 'immediate' as const, run: () => { runs.duplicate(); } },
  });
  useAction({
    id: 'delete',
    label: 'Delete',
    enabled: () => ActionDisabledReason.SelectionRequired,
    invoker: { timing: 'immediate' as const, run: () => { runs.delete(); } },
  });
  useAction({
    id: 'group',
    label: 'Group',
    tags: ['container', 'structure'],
    invoker: { timing: 'immediate' as const, run: () => { runs.group(); } },
  });
  return null;
}

function Sizes() {
  useAction({
    id: 'new',
    label: 'New',
    variants: [{ key: 'a4', label: 'A4', params: { size: 'a4' } }, { key: 'legal', label: 'Legal', params: { size: 'legal' } }],
    invoker: { timing: 'immediate' as const, run: () => {} },
  });
  return null;
}

function Spelled() {
  useAction({
    id: 'zoom',
    label: 'Zoom',
    shortcut: 'Z then drag',
    defaultBinding: { kind: 'key', key: 'z' },
    invoker: { timing: 'immediate' as const, run: () => {} },
  });
  return null;
}

function Harness({ sizes = false, spelled = false }: { sizes?: boolean; spelled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <ActionsProvider>
      <Actions />
      {sizes && <Sizes />}
      {spelled && <Spelled />}
      <button type="button" onClick={() => setOpen(true)}>open</button>
      <CommandPalette open={open} onOpenChange={setOpen} />
    </ActionsProvider>
  );
}

const palette = () => screen.queryByRole('dialog');
const search = () => screen.getByPlaceholderText('Search actions…');
const options = () => screen.getAllByRole('option');
const selected = () => options().find((o) => o.getAttribute('aria-selected') === 'true');
// The palette snapshots the registry when it opens, so open it the way a
// user does: after the actions have registered.
const openPalette = (sizes = false, spelled = false) => {
  renderWithIcons(<Harness sizes={sizes} spelled={spelled} />);
  fireEvent.click(screen.getByText('open'));
};
const flush = () => act(async () => { await Promise.resolve(); });

describe('CommandPalette', () => {
  it('titles a variant with its action, and a search for the action finds it by label', () => {
    openPalette(true);
    fireEvent.change(search(), { target: { value: 'new' } });
    expect(options().map((o) => o.textContent)).toEqual(['New: A4', 'New: Legal']);
  });

  it('tells assistive tech which action Enter will run, as the highlight moves', () => {
    openPalette();
    const input = screen.getByRole('combobox', { name: 'Search actions' });
    const list = screen.getByRole('listbox');
    expect(input.getAttribute('aria-controls')).toBe(list.id);
    expect(input.getAttribute('aria-activedescendant')).toBe(selected()!.id);
    const first = selected()!.id;
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(selected()!.id).not.toBe(first);
    expect(input.getAttribute('aria-activedescendant')).toBe(selected()!.id);
  });

  it('is a titled dialog', () => {
    openPalette();
    expect(screen.getByRole('dialog', { name: 'Commands' })).toBeTruthy();
  });

  it('lists every action and filters by label', () => {
    openPalette();
    expect(options().map((o) => o.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('Duplicate'), expect.stringContaining('Delete'), expect.stringContaining('Group')]),
    );
    fireEvent.change(search(), { target: { value: 'gro' } });
    expect(options()).toHaveLength(1);
    expect(options()[0].textContent).toContain('Group');
    fireEvent.change(search(), { target: { value: 'zzz' } });
    expect(screen.getByText('No matching actions.')).toBeTruthy();
  });

  it('finds an action by a tag, and names the tag only on a row the tag alone found', () => {
    openPalette();
    fireEvent.change(search(), { target: { value: 'STRUCT' } });
    expect(options()).toHaveLength(1);
    expect(within(options()[0]).getByText('Group')).toBeTruthy();
    expect(within(options()[0]).getByText('structure')).toBeTruthy();
    fireEvent.change(search(), { target: { value: 'gro' } });
    expect(options()[0].textContent).toBe('Group');
  });

  it('draws a shortcut as keycaps', () => {
    openPalette();
    const row = options().find((o) => o.textContent?.includes('Duplicate'))!;
    const caps = row.querySelectorAll('kbd[data-kind]');
    expect(caps.length).toBeGreaterThan(0);
    expect(within(row).getByText('D')).toBeTruthy();
  });

  it('shows an action’s own shortcut text in place of its binding', () => {
    openPalette(false, true);
    const row = options().find((o) => o.textContent?.includes('Zoom'))!;
    expect(row.textContent).toBe('ZoomZ then drag');
    expect(row.querySelector('kbd')).toBeNull();
  });

  it('shows why a disabled action is disabled', () => {
    openPalette();
    const row = options().find((o) => o.textContent?.includes('Delete'))!;
    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(row.textContent).toContain('Selection required');
  });

  it('shows a reason written as text as it is', () => {
    function Full() {
      useAction({
        id: 'full',
        label: 'Add another',
        enabled: () => 'At most 8 at once',
        invoker: { timing: 'immediate' as const, run: () => {} },
      });
      return null;
    }
    function FullHarness() {
      const [open, setOpen] = useState(false);
      return (
        <ActionsProvider>
          <Full />
          <button type="button" onClick={() => setOpen(true)}>open</button>
          <CommandPalette open={open} onOpenChange={setOpen} />
        </ActionsProvider>
      );
    }
    renderWithIcons(<FullHarness />);
    fireEvent.click(screen.getByText('open'));
    const row = options().find((o) => o.textContent?.includes('Add another'))!;
    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(row.textContent).toContain('At most 8 at once');
  });

  it('opens on the first enabled row, so Enter runs something', async () => {
    const run = vi.fn();
    function DisabledFirst() {
      useAction({
        id: 'delete',
        label: 'Delete',
        enabled: () => ActionDisabledReason.SelectionRequired,
        invoker: { timing: 'immediate' as const, run: () => {} },
      });
      useAction({ id: 'group', label: 'Group', invoker: { timing: 'immediate' as const, run } });
      return null;
    }
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <ActionsProvider>
          <DisabledFirst />
          <button type="button" onClick={() => setOpen(true)}>open</button>
          <CommandPalette open={open} onOpenChange={setOpen} />
        </ActionsProvider>
      );
    }
    renderWithIcons(<Host />);
    fireEvent.click(screen.getByText('open'));
    expect(selected()!.textContent).toBe('Group');
    fireEvent.keyDown(search(), { key: 'Enter' });
    await flush();
    expect(run).toHaveBeenCalledOnce();
  });

  it('moves the highlight with the arrows, landing on a disabled row too', () => {
    openPalette();
    const labels = options().map((o) => o.textContent ?? '');
    expect(labels).toHaveLength(3);
    expect(selected()!.textContent).toBe(labels[0]);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(selected()!.textContent).toBe(labels[1]);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(selected()!.textContent).toBe(labels[2]);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(selected()!.textContent).toBe(labels[0]);
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    expect(selected()!.textContent).toBe(labels[2]);
  });

  it('shows the reason of a disabled row the highlight lands on, and runs nothing on Enter', async () => {
    runs.delete.mockClear();
    openPalette();
    fireEvent.change(search(), { target: { value: 'delete' } });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(selected()!.getAttribute('aria-disabled')).toBe('true');
    expect(selected()!.textContent).toContain('Selection required');
    fireEvent.keyDown(search(), { key: 'Enter' });
    await flush();
    expect(runs.delete).not.toHaveBeenCalled();
    expect(palette()).not.toBeNull();
  });

  it('runs the highlighted action on Enter and closes', async () => {
    runs.group.mockClear();
    openPalette();
    fireEvent.change(search(), { target: { value: 'group' } });
    fireEvent.keyDown(search(), { key: 'Enter' });
    await flush();
    expect(runs.group).toHaveBeenCalledOnce();
    expect(palette()).toBeNull();
  });

  it('runs a row on a primary click, not on the press a drag away can still cancel', async () => {
    runs.group.mockClear();
    openPalette();
    const row = options().find((o) => o.textContent?.includes('Group'))!;
    expect(fireEvent.mouseDown(row, { button: 0 })).toBe(false);
    fireEvent.click(row, { button: 1 });
    await flush();
    expect(runs.group).not.toHaveBeenCalled();
    fireEvent.click(row, { button: 0 });
    await flush();
    expect(runs.group).toHaveBeenCalledOnce();
  });

  it('leaves an input method\'s Enter to it', async () => {
    runs.group.mockClear();
    openPalette();
    fireEvent.change(search(), { target: { value: 'group' } });
    for (const init of [{ key: 'Enter', isComposing: true }, { key: 'Enter', keyCode: 229 }]) fireEvent.keyDown(search(), init);
    await flush();
    expect(runs.group).not.toHaveBeenCalled();
    expect(palette()).not.toBeNull();
  });

  it('reopens with an empty search and the first row highlighted', () => {
    openPalette();
    fireEvent.change(search(), { target: { value: 'gro' } });
    fireEvent.keyDown(search(), { key: 'Escape' });
    fireEvent.click(screen.getByText('open'));
    expect((search() as HTMLInputElement).value).toBe('');
    expect(selected()!.textContent).toBe(options()[0].textContent);
  });

  it('never commits a reopened palette still holding the last search', () => {
    const seen: string[] = [];
    renderWithIcons(
      <Profiler
        id="palette"
        onRender={() => {
          const input = screen.queryByPlaceholderText<HTMLInputElement>('Search actions…');
          if (input) seen.push(input.value);
        }}
      >
        <Harness />
      </Profiler>,
    );
    fireEvent.click(screen.getByText('open'));
    fireEvent.change(search(), { target: { value: 'gro' } });
    fireEvent.keyDown(search(), { key: 'Escape' });
    seen.length = 0;
    fireEvent.click(screen.getByText('open'));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((v) => v === '')).toBe(true);
  });

  it('closes on Escape without running anything', () => {
    runs.duplicate.mockClear();
    openPalette();
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(palette()).toBeNull();
    expect(runs.duplicate).not.toHaveBeenCalled();
  });
});

describe('CommandPalette: per entry', () => {
  function Order() {
    useAction({
      id: 'order',
      label: 'Order',
      description: 'Move the selection in the stack',
      enabled: (_d, _at, _c, p) => (p?.step === 'up' ? 'Already at the top' : true),
      variants: [
        { key: 'up', label: 'Up', shortcut: 'U', params: { step: 'up' } },
        { key: 'down', label: 'Down', grade: 'danger', description: 'Send it down', params: { step: 'down' } },
      ],
      invoker: { timing: 'immediate' as const, run: () => {} },
    });
    return null;
  }
  function OrderHarness() {
    const [open, setOpen] = useState(false);
    return (
      <ActionsProvider>
        <Order />
        <button type="button" onClick={() => setOpen(true)}>open</button>
        <CommandPalette open={open} onOpenChange={setOpen} />
      </ActionsProvider>
    );
  }
  const row = (label: string) => options().find((o) => o.textContent?.includes(label))!;

  it('asks enabled once per variant, shows its own shortcut text, and hints with its description', () => {
    renderWithIcons(<OrderHarness />);
    fireEvent.click(screen.getByText('open'));
    expect(row('Up').getAttribute('aria-disabled')).toBe('true');
    expect(row('Up').textContent).toContain('Already at the top');
    expect(row('Up').textContent).toContain('U');
    expect(row('Up')).toHaveAttribute('aria-description', 'Already at the top');
    expect(row('Down').getAttribute('aria-disabled')).toBe('false');
    expect(row('Down')).toHaveAttribute('aria-description', 'Send it down');
    expect(row('Down')).toHaveAttribute('title', 'Send it down');
    expect(row('Down')).toHaveAttribute('data-grade', 'danger');
    expect(row('Up')).not.toHaveAttribute('data-grade');
    expect(selected()).toBe(row('Down'));
  });
});

describe('CommandPalette: a plain id equal to a variant key', () => {
  function SharedKey() {
    useAction({
      id: 'align',
      label: 'Align',
      variants: [{ key: 'left', label: 'Left', params: { side: 'left' } }],
      enabled: () => ActionDisabledReason.SelectionRequired,
      invoker: { timing: 'immediate' as const, run: () => {} },
    });
    useAction({ id: 'align:left', label: 'Flush left', invoker: { timing: 'immediate' as const, run: () => {} } });
    return null;
  }

  it('draws two rows, each with its own state, and highlights them one at a time', () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <ActionsProvider>
          <SharedKey />
          <button type="button" onClick={() => setOpen(true)}>open</button>
          <CommandPalette open={open} onOpenChange={setOpen} />
        </ActionsProvider>
      );
    }
    renderWithIcons(<Host />);
    fireEvent.click(screen.getByText('open'));
    expect(options().map((o) => [o.textContent?.startsWith('Align: Left'), o.getAttribute('aria-disabled')])).toEqual([
      [true, 'true'], [false, 'false'],
    ]);
    expect(selected()!.textContent).toBe('Flush left');
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    expect(selected()!.textContent).toContain('Align: Left');
    expect(options().filter((o) => o.getAttribute('aria-selected') === 'true')).toHaveLength(1);
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(selected()!.textContent).toBe('Flush left');
  });
});

describe('CommandPalette: an entry refused when run', () => {
  it('stays open and shows the reason, when the action turned disabled with no registry change', async () => {
    const run = vi.fn();
    const state = { canUndo: true };
    function Undo() {
      useAction({
        id: 'undo',
        label: 'Undo',
        enabled: () => state.canUndo || 'Nothing to undo',
        invoker: { timing: 'immediate' as const, run },
      });
      return null;
    }
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <ActionsProvider>
          <Undo />
          <button type="button" onClick={() => setOpen(true)}>open</button>
          <CommandPalette open={open} onOpenChange={setOpen} />
        </ActionsProvider>
      );
    }
    renderWithIcons(<Host />);
    fireEvent.click(screen.getByText('open'));
    expect(selected()!.getAttribute('aria-disabled')).toBe('false');
    state.canUndo = false;
    fireEvent.keyDown(search(), { key: 'Enter' });
    await flush();
    expect(run).not.toHaveBeenCalled();
    expect(palette()).not.toBeNull();
    expect(options()[0].getAttribute('aria-disabled')).toBe('true');
    expect(options()[0].textContent).toContain('Nothing to undo');
  });
});

it('updates availability on a dependency notice while keeping the default highlight', async () => {
  let deps: DepRegistry | undefined;
  let canUndo = false;
  const undo = vi.fn();
  const redo = vi.fn();
  function Commands() {
    deps = useDepRegistry();
    useAction({ id: 'undo', label: 'Undo', enabled: () => canUndo || ActionDisabledReason.NotApplicable, invoker: { timing: 'immediate', run: undo } });
    useAction({ id: 'redo', label: 'Redo', invoker: { timing: 'immediate', run: redo } });
    return null;
  }
  renderWithIcons(
    <DepRegistryProvider>
      <ActionsProvider>
        <Commands />
        <CommandPalette open onOpenChange={() => {}} />
      </ActionsProvider>
    </DepRegistryProvider>,
  );
  expect(selected()).toHaveTextContent('Redo');
  expect(screen.getByRole('option', { name: /^Undo/ })).toHaveAttribute('aria-disabled', 'true');
  act(() => {
    canUndo = true;
    deps?.changed?.();
  });
  expect(screen.getByRole('option', { name: /^Undo/ })).toHaveAttribute('aria-disabled', 'false');
  expect(selected()).toHaveTextContent('Redo');
  fireEvent.keyDown(search(), { key: 'Enter' });
  await flush();
  expect(redo).toHaveBeenCalledOnce();
  expect(undo).not.toHaveBeenCalled();
});
