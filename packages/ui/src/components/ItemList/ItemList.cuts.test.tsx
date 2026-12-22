import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { LIST_END } from '@weasel-js/ui-logic';
import { ItemList, type ItemListProps, type ItemListRow } from './ItemList';

afterEach(() => { cleanup(); });

const ROWS = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, label: id.toUpperCase() }));

function Cut(props: Partial<ItemListProps> & { initial?: string[]; onChange?(cuts: string[]): void }) {
  const { initial = ['c', 'e'], onChange, ...rest } = props;
  const [cuts, setCuts] = useState<string[]>(initial);
  return (
    <ItemList
      rows={ROWS}
      selectionMode="single"
      onAction={() => {}}
      cuts={cuts}
      onCutsChange={(next) => { setCuts(next); onChange?.(next); }}
      containerProps={{ 'aria-label': 'Queue' }}
      {...rest}
    />
  );
}

const cutCss = readFileSync(resolve(__dirname, 'CutBar.module.css'), 'utf8');
/** The declarations of the stylesheet's first rule for `selector`, written at the top level. */
const cutRule = (selector: string) => {
  const escaped = selector.replace(/[.[\]]/g, '\\$&');
  return cutCss.match(new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`))?.[1] ?? '';
};

const order = (list: HTMLElement) => Array.from(list.children).map((el) => (
  el.querySelector('[role="separator"]') ? '|' : el.textContent
)).join('');

describe('ItemList cuts', () => {
  it('draws a separator ahead of each cut row, valued by its gap and range', () => {
    render(<Cut />);
    const list = screen.getByRole('grid');
    expect(order(list)).toBe('AB|CD|EF');
    const [first, second] = screen.getAllByRole('separator');
    expect(first).toHaveAttribute('aria-valuenow', '2');
    expect(first).toHaveAttribute('aria-valuemin', '1');
    expect(first).toHaveAttribute('aria-valuemax', '3');
    expect(second).toHaveAttribute('aria-orientation', 'horizontal');
    expect(first).toHaveAttribute('tabindex', '0');
  });

  it('ignores a cut on the first row', () => {
    render(<Cut initial={['a']} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('draws a cut on the first row above it under minGroup 0, and moves it to the top', () => {
    const onChange = vi.fn();
    render(<Cut initial={['c']} minGroup={0} onChange={onChange} cutLabel={() => 'run above'} />);
    fireEvent.keyDown(screen.getByRole('separator'), { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    expect(order(screen.getByRole('grid'))).toBe('|ABCDEF');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '0');
  });

  it('draws a cut below the last row under minGroup 0, sends it there with End, and back onto a row', () => {
    const onChange = vi.fn();
    render(<Cut initial={['e']} minGroup={0} onChange={onChange} renderGroup={(g) => `#${g.ids.length}`} />);
    fireEvent.keyDown(screen.getByRole('separator'), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith([LIST_END]);
    expect(order(screen.getByRole('grid'))).toBe('#6ABCDEF|#0');
    const bar = screen.getByRole('separator');
    expect(bar).toHaveAttribute('aria-valuenow', '6');
    expect(bar).toHaveAttribute('aria-valuemax', '6');
    fireEvent.keyDown(bar, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(['f']);
  });

  it('draws nothing for a cut at the end under minGroup 1', () => {
    render(<Cut initial={[LIST_END]} />);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('focuses the last row when Delete removes a cut at the end', () => {
    render(<Cut initial={[LIST_END]} minGroup={0} />);
    fireEvent.keyDown(screen.getByRole('separator'), { key: 'Delete' });
    expect(document.activeElement).toBe(screen.getByRole('gridcell', { name: 'F' }));
  });

  it('moves a focused cut one gap per arrow, keeping focus on it', () => {
    const onChange = vi.fn();
    render(<Cut onChange={onChange} />);
    const bar = screen.getAllByRole('separator')[0]!;
    bar.focus();
    fireEvent.keyDown(bar, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(['d', 'e']);
    expect(order(screen.getByRole('grid'))).toBe('ABC|D|EF');
    expect(document.activeElement).toBe(screen.getAllByRole('separator')[0]);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('sends a cut to the ends of its range with Home and End', () => {
    const onChange = vi.fn();
    render(<Cut onChange={onChange} />);
    const bar = screen.getAllByRole('separator')[1]!;
    fireEvent.keyDown(bar, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(['c', 'f']);
    fireEvent.keyDown(screen.getAllByRole('separator')[1]!, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(['c', 'd']);
  });

  it('holds a cut minGroup rows from its neighbor', () => {
    const onChange = vi.fn();
    render(<Cut initial={['c']} minGroup={2} onChange={onChange} />);
    const bar = screen.getByRole('separator');
    expect(bar).toHaveAttribute('aria-valuemax', '4');
    fireEvent.keyDown(bar, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(['e']);
  });

  it('removes a focused cut with Delete, and focuses the row below it', () => {
    const onChange = vi.fn();
    render(<Cut onChange={onChange} />);
    fireEvent.keyDown(screen.getAllByRole('separator')[0]!, { key: 'Delete' });
    expect(onChange).toHaveBeenLastCalledWith(['e']);
    expect(document.activeElement).toBe(screen.getByRole('gridcell', { name: 'C' }));
  });

  it('focuses the row below a cut Delete removes in a list of plain rows too', () => {
    render(<Cut selectionMode={undefined} onAction={undefined} />);
    fireEvent.keyDown(screen.getAllByRole('separator')[0]!, { key: 'Delete' });
    expect(document.activeElement).toBe(screen.getByRole('gridcell', { name: 'C' }));
  });

  it('adds a cut above a row with Mod+Enter, and does not activate it', () => {
    const onChange = vi.fn();
    const onAction = vi.fn();
    render(<Cut onChange={onChange} onAction={onAction} />);
    const row = screen.getByRole('gridcell', { name: 'B' });
    fireEvent.keyDown(row, { key: 'Enter', ctrlKey: true, metaKey: true });
    expect(onChange).toHaveBeenLastCalledWith(['c', 'e', 'b']);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('draws a label over the cut, which also names it', () => {
    render(<Cut cutLabel={(g) => `Group ${g.index + 1}`} />);
    const bar = screen.getByRole('separator', { name: 'Group 2' });
    expect(bar.textContent).toBe('Group 2');
  });

  it('marks a cut busy through cutBusy, with a spinner beside its label', () => {
    render(<Cut cutLabel={(g) => `Group ${g.index + 1}`} cutBusy={(g) => g.index === 2} />);
    const busy = screen.getByRole('separator', { name: 'Group 3' });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    expect(busy.querySelector('svg circle')).not.toBeNull();
    expect(screen.getByRole('separator', { name: 'Group 2' })).not.toHaveAttribute('aria-busy');
  });

  it('heads each group through renderGroup', () => {
    render(<Cut renderGroup={(g) => `#${g.index}:${g.ids.length}`} />);
    expect(order(screen.getByRole('grid'))).toBe('#0:2AB|#1:2CD|#2:2EF');
  });

  it('draws fixed cuts without onCutsChange: no grip, no tab stop, no keys', () => {
    render(<ItemList rows={ROWS} cuts={['c']} />);
    const bar = screen.getByRole('separator');
    expect(bar).not.toHaveAttribute('tabindex');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar.querySelector('svg')).toBeNull();
  });

  it('moves nothing while read-only, and keeps cuts out of the tab order while disabled', () => {
    const onChange = vi.fn();
    const { rerender } = render(<Cut onChange={onChange} readOnly />);
    fireEvent.keyDown(screen.getAllByRole('separator')[0]!, { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('gridcell', { name: 'B' }), { key: 'Enter', ctrlKey: true, metaKey: true });
    expect(onChange).not.toHaveBeenCalled();
    rerender(<Cut onChange={onChange} disabled />);
    expect(screen.getAllByRole('separator')[0]).toHaveAttribute('tabindex', '-1');
  });

  it('runs a horizontal list with Left and Right, and stands its cuts upright', () => {
    const onChange = vi.fn();
    render(<Cut axis="x" onChange={onChange} />);
    const bar = screen.getAllByRole('separator')[0]!;
    expect(bar).toHaveAttribute('aria-orientation', 'vertical');
    fireEvent.keyDown(bar, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(['d', 'e']);
    const a = screen.getByRole('gridcell', { name: 'A' });
    a.focus();
    fireEvent.keyDown(a, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('gridcell', { name: 'B' }));
  });

  it('does not take focus back for a key edit the owner rejected', () => {
    const { rerender } = render(<ItemList rows={ROWS} selectionMode="single" cuts={['c']} onCutsChange={() => {}} />);
    fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowDown' });
    const a = screen.getByRole('gridcell', { name: 'A' });
    act(() => { a.focus(); });
    rerender(<ItemList rows={ROWS} selectionMode="single" cuts={['c']} onCutsChange={() => {}} containerProps={{ 'aria-label': 'Later' }} />);
    expect(document.activeElement).toBe(a);
  });

  it('keeps a group head with its group when a cut is added above it', () => {
    function Head({ first }: { first: string }) {
      const [open, setOpen] = useState(false);
      return <button type="button" onClick={() => setOpen(true)}>{`${first}${open ? ' open' : ''}`}</button>;
    }
    const props = { rows: ROWS, renderGroup: (g: { ids: readonly string[] }) => <Head first={g.ids[0]!} /> };
    const { rerender } = render(<ItemList {...props} cuts={['e']} />);
    fireEvent.click(screen.getByRole('button', { name: 'e' }));
    rerender(<ItemList {...props} cuts={['e', 'c']} />);
    expect(screen.getByRole('button', { name: 'e open' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'c' })).toBeInTheDocument();
  });

  it('makes rows reachable for Mod+Enter when editable cuts are all the list does', () => {
    for (const given of [['e'], []]) {
      const onCutsChange = vi.fn();
      render(<ItemList rows={ROWS} cuts={given} onCutsChange={onCutsChange} containerProps={{ 'aria-label': 'Q' }} />);
      const cells = within(screen.getByRole('grid')).getAllByRole('gridcell');
      expect(cells.filter((c) => c.tabIndex === 0)).toEqual([cells[0]]);
      const cell = cells[2]!;
      fireEvent.keyDown(cell, { key: 'Enter', ctrlKey: true, metaKey: true });
      expect(onCutsChange).toHaveBeenLastCalledWith([...given, 'c']);
      fireEvent.keyDown(cell, { key: 'Enter' });
      expect(onCutsChange).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });

  it('marks an editable cut disabled while the list is read-only, as no key moves it', () => {
    const { rerender } = render(<Cut readOnly />);
    expect(screen.getAllByRole('separator')[0]).toHaveAttribute('aria-disabled', 'true');
    rerender(<Cut />);
    expect(screen.getAllByRole('separator')[0]).not.toHaveAttribute('aria-disabled');
  });

  it('keys rows apart from cuts and heads, whatever their ids', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rows = ['a', 'cut:0', 'head:0', 'd'].map((id) => ({ id, label: id }));
    render(<ItemList rows={rows} cuts={['head:0']} renderGroup={(g) => g.ids[0]} />);
    expect(error.mock.calls.filter(([m]) => String(m).includes('same key'))).toEqual([]);
    error.mockRestore();
  });

  it('keeps a group head with its group when a cut above an earlier group is removed', () => {
    function Head({ first }: { first: string }) {
      const [open, setOpen] = useState(false);
      return <button type="button" onClick={() => setOpen(true)}>{`${first}${open ? ' open' : ''}`}</button>;
    }
    const props = { rows: ROWS, renderGroup: (g: { ids: readonly string[] }) => <Head first={g.ids[0]!} /> };
    const { rerender } = render(<ItemList {...props} cuts={['c', 'e']} />);
    fireEvent.click(screen.getByRole('button', { name: 'e' }));
    rerender(<ItemList {...props} cuts={['e']} />);
    expect(screen.getByRole('button', { name: 'e open' })).toBeInTheDocument();
  });

  it('keeps touches from scrolling only on a cut that drags', () => {
    expect(cutRule('.cut')).not.toMatch(/touch-action/);
    expect(cutRule('.cut[data-movable]')).toMatch(/touch-action:\s*none/);
  });

  it('strokes a cut in a system color under forced colors', () => {
    const forced = cutCss.match(/@media \(forced-colors: active\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(forced).toMatch(/\.line \{[^}]*forced-color-adjust:\s*none;[^}]*background:\s*CanvasText/);
  });
});

describe('what a list with cuts owns', () => {
  const OWNS: Record<string, string[]> = { grid: ['row'], row: ['gridcell'], list: ['listitem'], listbox: ['option'] };
  /** The nearest descendants of `el` with a role, through elements without one. */
  const owned = (el: Element): Element[] => Array.from(el.children).flatMap((c) => (c.hasAttribute('role') ? [c] : owned(c)));
  const rows: ItemListRow[] = ['a', 'b', 'c'].map((id) => ({ id, label: id }));
  const props = { rows, cuts: ['b'], renderGroup: () => 'Head', cutLabel: () => 'Cut' };

  it.each([
    ['a list', {}, 'list'],
    ['a selectable list', { selectionMode: 'single' }, 'grid'],
    ['a selectable list with editable cuts', { selectionMode: 'multiple', onCutsChange: () => {} }, 'grid'],
    ['a grid', { onAction: () => {} }, 'grid'],
    ['a grid with controls', { rows: rows.map((r) => ({ ...r, trailing: <button type="button">x</button> })) }, 'grid'],
  ] as const)('is only the roles %s may own', (_, more, role) => {
    render(<ItemList {...props} {...more} containerProps={{ 'aria-label': 'l' }} />);
    const list = screen.getByRole(role);
    const check = (el: Element) => {
      const allowed = OWNS[el.getAttribute('role')!];
      if (!allowed) return;
      const inner = owned(el);
      expect(inner.length).toBeGreaterThan(0);
      for (const c of inner) {
        expect(allowed).toContain(c.getAttribute('role'));
        check(c);
      }
    };
    check(list);
    // Two heads, a cut, and three rows.
    expect(owned(list)).toHaveLength(6);
  });

  it('is a listbox with neither cuts nor heads', () => {
    render(<ItemList rows={rows} selectionMode="single" />);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});

it('keeps a group header mounted when its cut moves to and from the end', () => {
  render(<Cut initial={['e']} minGroup={0} renderGroup={(g) => <input aria-label={`Group ${g.index}`} />} />);
  const field = screen.getByRole('textbox', { name: 'Group 1' });
  fireEvent.change(field, { target: { value: 'Draft' } });
  fireEvent.keyDown(screen.getByRole('separator'), { key: 'End' });
  expect(screen.getByRole('textbox', { name: 'Group 1' })).toBe(field);
  fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowUp' });
  expect(screen.getByRole('textbox', { name: 'Group 1' })).toHaveValue('Draft');
});

it('uses the default name for a cut label made of collapsible whitespace', () => {
  render(<Cut initial={['c']} cutLabel={() => ' \t '} />);
  expect(screen.getByRole('separator')).toHaveAccessibleName('Cut');
});

it('restores cut focus after a busy render and delayed confirmation', () => {
  const onCutsChange = vi.fn();
  const props = { rows: ROWS, onCutsChange };
  const { rerender } = render(<ItemList {...props} cuts={['c']} />);
  const bar = screen.getByRole('separator');
  act(() => { bar.focus(); });
  fireEvent.keyDown(bar, { key: 'ArrowDown' });
  expect(onCutsChange).toHaveBeenCalledWith(['d']);
  rerender(<ItemList {...props} cuts={['c']} cutBusy={() => true} />);
  act(() => { bar.blur(); });
  rerender(<ItemList {...props} cuts={['d']} />);
  expect(screen.getByRole('separator')).toHaveFocus();
});
