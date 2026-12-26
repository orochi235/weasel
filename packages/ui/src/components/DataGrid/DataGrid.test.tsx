import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DataGrid } from './DataGrid';

interface Row { id: string; name: string; count: number }
const ROWS: Row[] = [
  { id: 'a', name: 'Alpha', count: 3 },
  { id: 'b', name: 'Beta', count: 1 },
  { id: 'c', name: 'Gamma', count: 2 },
];
const COLUMNS = [
  { id: 'name', header: 'Name' },
  { id: 'count', header: 'Count' },
];

const ROW_H = 30;

/** Stub row geometry: header at y 0..30, then one 30px row each. */
function stubGeometry(container: HTMLElement): void {
  const rows = Array.from(container.querySelectorAll('tbody tr')) as HTMLElement[];
  rows.forEach((row, i) => {
    const top = (i + 1) * ROW_H;
    Object.defineProperty(row, 'getBoundingClientRect', {
      value: () => ({ x: 0, y: top, top, left: 0, right: 300, bottom: top + ROW_H, width: 300, height: ROW_H }) as unknown as DOMRect,
    });
  });
}

function pointer(type: string, y: number): PointerEvent {
  return new PointerEvent(type, { clientX: 20, clientY: y, bubbles: true, cancelable: true, pointerId: 1 });
}

describe('DataGrid numeric columns', () => {
  // The proxy class names prove the grid asked for `numeric`; the stylesheet check proves the rule.
  it('groups rows under heading rows, in the order each group first comes, sorting within each group', () => {
    const rows = [...ROWS, { id: 'd', name: 'Delta', count: 0 }];
    const { container } = render(
      <DataGrid rows={rows} columns={COLUMNS} defaultSort={{ columnId: 'count', direction: 'asc' }}
        groupOf={(r) => (r.count >= 2 ? 'many' : 'few')} groupHeader={(g, of) => `${g} (${of.length})`} />,
    );
    expect([...container.querySelectorAll('tbody tr')].map((tr) => tr.textContent)).toEqual(['many (2)', 'Gamma2', 'Alpha3', 'few (2)', 'Delta0', 'Beta1']);
    expect(container.querySelector('tbody tr th')!.getAttribute('colspan')).toBe('2');
  });

  it('sets a numeric column, header and cells, in the numeric class', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={[COLUMNS[0], { ...COLUMNS[1], numeric: true }]} />);
    const cells = (i: number) => [...container.querySelectorAll(`tr > :nth-child(${i})`)];
    expect(cells(2).every((c) => /_numeric_/.test(c.className))).toBe(true);
    expect(cells(1).some((c) => /_numeric_/.test(c.className))).toBe(false);
  });

  it('composes the numeric face and ends the column', () => {
    const css = readFileSync(resolve(__dirname, 'DataGrid.module.css'), 'utf8');
    expect(css).toMatch(/\.numeric \{\s*composes: numeric from '@weasel-js\/theme\/numeric\.module\.css';/);
    expect(css).toMatch(/\.table \.numeric \{\s*text-align: end;/);
  });

  it('starts text cells at the reading start, so a right-to-left grid aligns them right', () => {
    const css = readFileSync(resolve(__dirname, 'DataGrid.module.css'), 'utf8');
    expect(css).toMatch(/\.table > thead > tr > th,\s*\.table > tbody > tr > td \{[^}]*text-align: start;/);
  });

  it('lights an activatable row on hover only while the grid is not disabled', () => {
    const css = readFileSync(resolve(__dirname, 'DataGrid.module.css'), 'utf8');
    expect(css).toMatch(/\.grid:not\(\[data-held='disabled'\]\) > :where\(\.table\) > :where\(tbody\) > \.clickable:hover > td \{/);
    expect(css).not.toMatch(/^\.clickable:hover/m);
  });

  it('ranks the empty cell and the disclosure column with the table cells they override', () => {
    const css = readFileSync(resolve(__dirname, 'DataGrid.module.css'), 'utf8');
    expect(css).toMatch(/\.table \.empty \{[^}]*text-align: center;/);
    expect(css).toMatch(/\.table \.detailCol,\s*\.table \.detailCell \{[^}]*padding-inline: 0;[^}]*text-align: center;/);
  });
});

describe('DataGrid sorting', () => {
  it('cycles a sortable header asc → desc → none from the keyboard', () => {
    render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} />);
    const header = screen.getByRole('button', { name: /Name/ });
    const th = header.closest('th')!;
    expect(th).toHaveAttribute('aria-sort', 'none');
    fireEvent.click(header);
    expect(th).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.click(header);
    expect(th).toHaveAttribute('aria-sort', 'descending');
    fireEvent.click(header);
    expect(th).toHaveAttribute('aria-sort', 'none');
  });

  it('sorts NaN last with the nullish values, so the numbers around it still sort', () => {
    const rows: Row[] = [5, Number.NaN, 3, 9, 1].map((count, i) => ({ id: `r${i}`, name: `n${i}`, count }));
    render(<DataGrid<Row> rows={rows} columns={COLUMNS} defaultSort={{ columnId: 'count', direction: 'asc' }} />);
    const counts = screen.getAllByRole('row').slice(1).map((tr) => tr.lastElementChild!.textContent);
    expect(counts).toEqual(['1', '3', '5', '9', 'NaN']);
  });

  it('leaves a non-sortable column with no sort control and no aria-sort', () => {
    render(<DataGrid<Row> rows={ROWS} columns={[{ id: 'name', header: 'Name', sortable: false }]} />);
    expect(screen.queryByRole('button', { name: /Name/ })).toBeNull();
    expect(screen.getByRole('columnheader')).not.toHaveAttribute('aria-sort');
  });

  it('sorts by no column that does not sort, whether defaultSort names it or it stops sorting once sorted', () => {
    const names = () => screen.getAllByRole('row').slice(1).map((tr) => tr.firstElementChild!.textContent);
    const unsortable = [{ id: 'name', header: 'Name', sortable: false }];
    const { rerender } = render(<DataGrid<Row> rows={ROWS} columns={unsortable} defaultSort={{ columnId: 'name', direction: 'desc' }} />);
    expect(names()).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(screen.getByRole('columnheader')).not.toHaveAttribute('aria-sort');

    rerender(<DataGrid<Row> rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} defaultSort={{ columnId: 'name', direction: 'desc' }} />);
    expect(names()).toEqual(['Gamma', 'Beta', 'Alpha']);
    rerender(<DataGrid<Row> rows={ROWS} columns={unsortable} defaultSort={{ columnId: 'name', direction: 'desc' }} />);
    expect(names()).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(screen.getByRole('columnheader')).toHaveTextContent(/^Name$/);
    // The sort left when the column stopped sorting, so it does not come back with it.
    rerender(<DataGrid<Row> rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} defaultSort={{ columnId: 'name', direction: 'desc' }} />);
    expect(names()).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'none');
  });

  it('drops a sort whose column leaves, so the column comes back unsorted and the rows reorder again', () => {
    const names = () => screen.getAllByRole('row').slice(1).map((tr) => tr.querySelector('td:nth-child(2)')!.textContent);
    const grid = (columns: typeof COLUMNS) => <DataGrid<Row> rows={ROWS} columns={columns} onReorder={() => {}} />;
    const { rerender } = render(grid(COLUMNS));
    fireEvent.click(screen.getByRole('button', { name: /^Name/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Name/ }));
    expect(names()).toEqual(['Gamma', 'Beta', 'Alpha']);
    rerender(grid([COLUMNS[1]!]));
    rerender(grid(COLUMNS));
    expect(names()).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(screen.getByRole('button', { name: /^Name/ }).closest('th')).toHaveAttribute('aria-sort', 'none');
    expect(screen.getByRole('button', { name: 'Drag to reorder row 1' })).not.toHaveAttribute('aria-disabled');
  });

  it('applies a defaultSort naming a column that arrives later, once it does', () => {
    const names = () => screen.getAllByRole('row').slice(1).map((tr) => tr.lastElementChild!.textContent);
    const grid = (columns: typeof COLUMNS) => (
      <DataGrid<Row> rows={ROWS} columns={columns} defaultSort={{ columnId: 'count', direction: 'asc' }} />
    );
    const { rerender } = render(grid([COLUMNS[0]!]));
    expect(names()).toEqual(['Alpha', 'Beta', 'Gamma']);
    rerender(grid([COLUMNS[0]!]));
    rerender(grid(COLUMNS));
    expect(names()).toEqual(['1', '2', '3']);
  });
});

describe('DataGrid reorder', () => {
  it('reports the drop index of the row the pointer is over', () => {
    const onReorder = vi.fn();
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} />);
    stubGeometry(container);
    const handles = screen.getAllByRole('button', { name: /^Drag to reorder / });
    // Grab row 2 ('c', y 90..120) and drop it on the upper half of row 0 ('a', y 30..60).
    fireEvent(handles[2], pointer('pointerdown', 105));
    fireEvent(handles[2], pointer('pointermove', 35));
    fireEvent(handles[2], pointer('pointerup', 35));
    expect(onReorder).toHaveBeenCalledWith(['c'], 0);
  });

  it('moves nothing when the grid turns read-only while a drag is under way', () => {
    const onReorder = vi.fn();
    const grid = (readOnly: boolean) => <DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} readOnly={readOnly} />;
    const { container, rerender } = render(grid(false));
    stubGeometry(container);
    const handle = screen.getAllByRole('button', { name: /^Drag to reorder / })[2]!;
    fireEvent(handle, pointer('pointerdown', 105));
    fireEvent(handle, pointer('pointermove', 35));
    rerender(grid(true));
    fireEvent(handle, pointer('pointerup', 35));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it.each([
    ['read-only', { readOnly: true }],
    ['disabled', { disabled: true }],
  ] as const)('cancels a drag the grid turns %s under, ghost and drop line, even when lifted before release', (_, held) => {
    const onReorder = vi.fn();
    const grid = (on: boolean) => <DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} {...(on ? held : {})} />;
    const { container, rerender } = render(grid(false));
    stubGeometry(container);
    const handle = screen.getAllByRole('button', { name: /^Drag to reorder / })[2]!;
    fireEvent(handle, pointer('pointerdown', 105));
    fireEvent(handle, pointer('pointermove', 35));
    expect(document.querySelector('[class*="_ghost_"]')).not.toBeNull();
    rerender(grid(true));
    expect(document.querySelector('[class*="_ghost_"]')).toBeNull();
    fireEvent(handle, pointer('pointermove', 40));
    expect(document.querySelector('[class*="_ghost_"]')).toBeNull();
    expect(container.querySelector('[class*="dropBefore"], [class*="dropAfter"]')).toBeNull();
    rerender(grid(false));
    fireEvent(handle, pointer('pointermove', 35));
    fireEvent(handle, pointer('pointerup', 35));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('cancels a drag when a sort arrives mid-press, so the sorted rows take no move', () => {
    const onReorder = vi.fn();
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} />);
    stubGeometry(container);
    const handle = screen.getAllByRole('button', { name: /^Drag to reorder / })[2]!;
    fireEvent(handle, pointer('pointerdown', 105));
    fireEvent(handle, pointer('pointermove', 35));
    const header = screen.getByRole('button', { name: /^Name/ });
    fireEvent.click(header);
    expect(document.querySelector('[class*="_ghost_"]')).toBeNull();
    // Cleared again before release: the press stays cancelled.
    fireEvent.click(header);
    fireEvent.click(header);
    fireEvent(handle, pointer('pointermove', 35));
    fireEvent(handle, pointer('pointerup', 35));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('reports items.length when the drop lands past the last row', () => {
    const onReorder = vi.fn();
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} />);
    stubGeometry(container);
    const handles = screen.getAllByRole('button', { name: /^Drag to reorder / });
    fireEvent(handles[0], pointer('pointerdown', 45));
    fireEvent(handles[0], pointer('pointermove', 400));
    fireEvent(handles[0], pointer('pointerup', 400));
    expect(onReorder).toHaveBeenCalledWith(['a'], ROWS.length);
  });

  it('names each handle for its row with rowLabel, and by position without it', () => {
    const { rerender } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={() => {}} rowLabel={(r) => r.name} />);
    expect(screen.getAllByRole('button', { name: /^Drag to reorder / }).map((b) => b.getAttribute('aria-label')))
      .toEqual(['Drag to reorder Alpha', 'Drag to reorder Beta', 'Drag to reorder Gamma']);
    rerender(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={() => {}} />);
    expect(screen.getAllByRole('button', { name: /^Drag to reorder / }).map((b) => b.getAttribute('aria-label')))
      .toEqual(['Drag to reorder row 1', 'Drag to reorder row 2', 'Drag to reorder row 3']);
  });

  it('names the keys that move a row on its handle', () => {
    render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={() => {}} />);
    expect(screen.getAllByRole('button', { name: /^Drag to reorder / })[0]).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
  });

  it('leaves the handle cell a plain cell, with the press on the button inside it', () => {
    const onReorder = vi.fn();
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} />);
    stubGeometry(container);
    const cell = container.querySelector('tbody tr td:first-child') as HTMLElement;
    expect(cell).toHaveRole('cell');
    fireEvent(cell, pointer('pointerdown', 45));
    fireEvent(cell, pointer('pointermove', 400));
    fireEvent(cell, pointer('pointerup', 400));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('moves a row one place with Alt+ArrowDown and Alt+ArrowUp on its handle', () => {
    const onReorder = vi.fn();
    render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} rowLabel={(r) => r.name} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag to reorder Alpha' }), { key: 'ArrowDown', altKey: true });
    expect(onReorder).toHaveBeenLastCalledWith(['a'], 2);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag to reorder Gamma' }), { key: 'ArrowUp', altKey: true });
    expect(onReorder).toHaveBeenLastCalledWith(['c'], 1);
    expect(onReorder).toHaveBeenCalledTimes(2);
  });

  it('moves nothing for an arrow without Alt, or a row already at the end', () => {
    const onReorder = vi.fn();
    render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} rowLabel={(r) => r.name} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag to reorder Alpha' }), { key: 'ArrowDown' });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag to reorder Alpha' }), { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag to reorder Gamma' }), { key: 'ArrowDown', altKey: true });
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('does not activate the row when a key lands on the handle', () => {
    const onRowClick = vi.fn();
    render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={() => {}} onRowClick={onRowClick} rowLabel={(r) => r.name} />);
    const handle = screen.getByRole('button', { name: 'Drag to reorder Alpha' });
    fireEvent.keyDown(handle, { key: 'Enter' });
    fireEvent.click(handle);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe('DataGrid row hooks', () => {
  it('adds rowClassName to each body row', () => {
    const { container } = render(
      <DataGrid<Row> rows={ROWS} columns={COLUMNS} rowClassName={(r) => (r.count > 1 ? `hot-${r.id}` : undefined)} />,
    );
    const trs = container.querySelectorAll('tbody tr');
    expect(trs[0]).toHaveClass('hot-a');
    expect(trs[1]).not.toHaveAttribute('class');
    expect(trs[2]).toHaveClass('hot-c');
  });

  it('calls onRowClick with the row, from a click or Enter/Space on the focused row', () => {
    const onRowClick = vi.fn();
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} onRowClick={onRowClick} />);
    const tr = container.querySelectorAll('tbody tr')[1] as HTMLElement;
    expect(tr).toHaveAttribute('tabindex', '0');
    expect(tr).not.toHaveAttribute('role');
    expect(screen.getAllByRole('row')).toHaveLength(ROWS.length + 1);
    fireEvent.click(tr.querySelector('td')!);
    expect(onRowClick).toHaveBeenLastCalledWith(ROWS[1]);
    fireEvent.keyDown(tr, { key: 'Enter' });
    fireEvent.keyDown(tr, { key: ' ' });
    expect(onRowClick).toHaveBeenCalledTimes(3);
  });

  it('ignores clicks and keys that land on a control inside a cell', () => {
    const onRowClick = vi.fn();
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => <button type="button">{r.name}</button> }];
    render(<DataGrid<Row> rows={ROWS} columns={columns} onRowClick={onRowClick} />);
    const button = screen.getByRole('button', { name: 'Alpha' });
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('ignores clicks on a control known only by its ARIA role or tabindex', () => {
    const onRowClick = vi.fn();
    const columns = [{
      id: 'name', header: 'Name',
      render: (r: Row) => (
        <>
          <span role="switch" aria-checked="false" aria-label={`${r.name} on`} />
          <span tabIndex={0} aria-label={`${r.name} widget`} />
        </>
      ),
    }];
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={columns} onRowClick={onRowClick} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Alpha on' }));
    fireEvent.click(screen.getByLabelText('Alpha widget'));
    expect(onRowClick).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector('tbody td')!);
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it('leaves rows unfocusable without onRowClick', () => {
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} />);
    expect(container.querySelector('tbody tr')).not.toHaveAttribute('tabindex');
  });
});

describe('DataGrid detail rows', () => {
  const detail = (r: Row) => <span>detail {r.id}</span>;

  it('names the disclosure column in text, as it names the handle column of a reorderable grid', () => {
    render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} renderDetail={detail} onReorder={() => {}} />);
    const names = screen.getAllByRole('columnheader').map((th) => th.textContent);
    expect(names.slice(0, 2)).toEqual(['Reorder', 'Details']);
  });

  it('expands a full-width detail row under its row from the disclosure', () => {
    const { container } = render(<DataGrid<Row> rows={ROWS} columns={COLUMNS} renderDetail={detail} />);
    const toggle = screen.getAllByRole('button', { name: 'Show details' })[1]!;
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('detail b')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const cell = screen.getByText('detail b').closest('td')!;
    expect(cell).toHaveAttribute('colspan', String(COLUMNS.length + 1));
    const detailRow = cell.closest('tr')!;
    expect(toggle).toHaveAttribute('aria-controls', detailRow.id);
    const trs = Array.from(container.querySelectorAll('tbody tr'));
    expect(trs.indexOf(detailRow)).toBe(2);
    expect(trs[1]).toHaveAttribute('data-expanded', 'true');
  });

  it('links the disclosure to its detail row when the row id holds a space', () => {
    render(<DataGrid<Row> rows={[{ ...ROWS[0]!, id: 'route 1' }]} columns={COLUMNS} renderDetail={detail} />);
    const toggle = screen.getByRole('button', { name: 'Show details' });
    fireEvent.click(toggle);
    const controls = toggle.getAttribute('aria-controls')!;
    expect(controls).not.toMatch(/\s/);
    expect(document.getElementById(controls)).toBe(screen.getByText('detail route 1').closest('tr'));
  });

  it('follows controlled expandedIds and reports toggles through onExpandedChange', () => {
    const onExpandedChange = vi.fn();
    const { rerender } = render(
      <DataGrid<Row> rows={ROWS} columns={COLUMNS} renderDetail={detail} expandedIds={new Set(['a'])} onExpandedChange={onExpandedChange} />,
    );
    expect(screen.getByText('detail a')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /details/ })[2]!);
    expect(onExpandedChange).toHaveBeenCalledWith(new Set(['a', 'c']));
    expect(screen.queryByText('detail c')).toBeNull();
    rerender(<DataGrid<Row> rows={ROWS} columns={COLUMNS} renderDetail={detail} expandedIds={new Set(['c'])} />);
    expect(screen.queryByText('detail a')).toBeNull();
    expect(screen.getByText('detail c')).toBeInTheDocument();
  });

  it('keeps each detail row under its parent when sorted', () => {
    const { container } = render(
      <DataGrid<Row> rows={ROWS} columns={COLUMNS} renderDetail={detail} defaultExpandedIds={['a', 'b']} defaultSort={{ columnId: 'count', direction: 'asc' }} />,
    );
    const text = Array.from(container.querySelectorAll('tbody tr')).map((tr) => tr.textContent);
    expect(text).toEqual(['Beta1', 'detail b', 'Gamma2', 'Alpha3', 'detail a']);
  });

  it('offers no disclosure on rows rowExpandable rejects, and renders nothing when renderDetail returns null', () => {
    render(
      <DataGrid<Row>
        rows={ROWS}
        columns={COLUMNS}
        renderDetail={(r) => (r.id === 'c' ? null : detail(r))}
        rowExpandable={(r) => r.id !== 'b'}
        defaultExpandedIds={['a', 'b', 'c']}
      />,
    );
    expect(screen.getAllByRole('button', { name: /details/ })).toHaveLength(2);
    expect(screen.getByText('detail a')).toBeInTheDocument();
    expect(screen.queryByText('detail b')).toBeNull();
    expect(screen.getAllByRole('row')).toHaveLength(ROWS.length + 2);
  });

  it('measures drop indices against data rows only, skipping open detail rows', () => {
    const onReorder = vi.fn();
    const { container } = render(
      <DataGrid<Row> rows={ROWS} columns={COLUMNS} onReorder={onReorder} renderDetail={detail} defaultExpandedIds={['a']} />,
    );
    // Rows in the DOM: a, detail a, b, c. Stub only the data rows' geometry.
    const dataRows = Array.from(container.querySelectorAll('tbody tr')).filter((tr) => !tr.id);
    dataRows.forEach((row, i) => {
      const top = (i + 1) * ROW_H;
      Object.defineProperty(row, 'getBoundingClientRect', {
        value: () => ({ x: 0, y: top, top, left: 0, right: 300, bottom: top + ROW_H, width: 300, height: ROW_H }) as unknown as DOMRect,
      });
    });
    const detailRow = container.querySelector('tbody tr[id]')!;
    Object.defineProperty(detailRow, 'getBoundingClientRect', {
      value: () => ({ x: 0, y: 0, top: 0, left: 0, right: 300, bottom: 0, width: 300, height: 0 }) as unknown as DOMRect,
    });
    const handle = dataRows[2]!.querySelector('td button')!;
    fireEvent(handle, pointer('pointerdown', 105));
    fireEvent(handle, pointer('pointermove', 65));
    fireEvent(handle, pointer('pointerup', 65));
    expect(onReorder).toHaveBeenCalledWith(['c'], 1);
  });
});

describe('DataGrid column ids', () => {
  it('reads a column named for an Object.prototype key as the row lacking it', () => {
    const { container } = render(<DataGrid rows={ROWS} columns={[{ id: 'constructor', header: 'Ctor' }]} />);
    const cells = [...container.querySelectorAll('tbody td')];
    expect(cells.length).toBe(ROWS.length);
    expect(cells.every((c) => c.textContent === '')).toBe(true);
  });
});
