import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { userEvent as pointer } from 'vitest/browser';
import { DataGrid } from '@weasel-js/ui/components/DataGrid';

afterEach(cleanup);

interface Row { id: string; name: string }
const ROWS: Row[] = [
  { id: 'a', name: 'Alpha' },
  { id: 'b', name: 'Beta' },
  { id: 'c', name: 'Gamma' },
];

function Grid({ tall = false }: { tall?: boolean }) {
  const [rows, setRows] = useState(ROWS);
  return (
    <DataGrid<Row>
      rows={rows}
      columns={[{ id: 'name', header: 'Name', sortable: false, render: (r) => (tall ? <p>{r.name}<br />second line</p> : r.name) }]}
      rowLabel={(r) => r.name}
      onReorder={(ids, target) => {
        const moved = rows.filter((r) => ids.includes(r.id));
        const before = rows.slice(0, target).filter((r) => !ids.includes(r.id));
        const after = rows.slice(target).filter((r) => !ids.includes(r.id));
        setRows([...before, ...moved, ...after]);
      }}
    />
  );
}

const order = () => screen.getAllByRole('button', { name: /^Drag to reorder / }).map((b) => b.getAttribute('aria-label'));

test('a handle fills its cell, in a row its own content does not set the height of', () => {
  render(<Grid tall />);
  const handle = screen.getByRole('button', { name: 'Drag to reorder Alpha' });
  const cell = handle.closest('td')!;
  const name = cell.nextElementSibling!;
  const h = handle.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  expect(c.height).toBeGreaterThan(40);
  expect(Math.abs(h.height - c.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(h.width - c.width)).toBeLessThan(1);
  expect(c.width).toBeLessThan(name.getBoundingClientRect().width / 4);
});

test('Alt+Arrow on a focused handle moves the row and keeps focus on it', async () => {
  render(<Grid />);
  const handle = screen.getByRole('button', { name: 'Drag to reorder Alpha' });
  handle.focus();
  await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
  expect(order()).toEqual(['Drag to reorder Beta', 'Drag to reorder Alpha', 'Drag to reorder Gamma']);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Drag to reorder Alpha' }));
  await userEvent.keyboard('{Alt>}{ArrowDown}{ArrowUp}{ArrowUp}{/Alt}');
  expect(order()).toEqual(['Drag to reorder Alpha', 'Drag to reorder Beta', 'Drag to reorder Gamma']);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Drag to reorder Alpha' }));
});

test('the empty state is centered, and the disclosure column centers its control with no inline padding', () => {
  const { unmount } = render(<DataGrid<Row> rows={[]} columns={[{ id: 'name', header: 'Name' }]} rowLabel={(r) => r.name} />);
  const empty = screen.getByText('—');
  expect(getComputedStyle(empty).textAlign).toBe('center');
  unmount();
  render(
    <DataGrid<Row>
      rows={ROWS}
      columns={[{ id: 'name', header: 'Name' }]}
      rowLabel={(r) => r.name}
      renderDetail={(r) => r.name}
    />,
  );
  const head = screen.getByText('Details').closest('th')!;
  for (const cell of [head, ...document.querySelectorAll('tbody tr:first-child td:first-child')]) {
    expect(getComputedStyle(cell).textAlign).toBe('center');
    expect(getComputedStyle(cell).paddingLeft).toBe('0px');
  }
});

test('a table drawn in a detail row keeps its own headers in place and its own cell padding', () => {
  render(
    <DataGrid<Row>
      rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} defaultExpandedIds={['a']}
      renderDetail={(r) => <table><thead><tr><th>Inner</th></tr></thead><tbody><tr><td>{r.name} cell</td></tr></tbody></table>}
    />,
  );
  expect(getComputedStyle(screen.getByText('Name').closest('th')!).position).toBe('sticky');
  expect(getComputedStyle(screen.getByText('Inner')).position).toBe('static');
  expect(getComputedStyle(screen.getByText('Alpha cell')).paddingTop).toBe('1px');
  // The detail row's own padding still beats the grid's cell padding.
  const detailCell = screen.getByText('Alpha cell').closest('table')!.closest('td')!;
  expect(getComputedStyle(detailCell).paddingTop).toBe('4px');
});

test('a disabled grid, with or without a reason, draws its sort buttons and handles as refusing', () => {
  for (const disabledReason of [undefined, 'Loading']) {
    const { unmount } = render(
      <DataGrid<Row> rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} rowLabel={(r) => r.name} onReorder={() => {}} disabled {...(disabledReason ? { disabledReason } : {})} />,
    );
    expect(getComputedStyle(screen.getByRole('button', { name: 'Name' })).cursor).toBe('not-allowed');
    expect(getComputedStyle(screen.getByRole('button', { name: 'Drag to reorder Alpha' })).cursor).toBe('not-allowed');
    unmount();
  }
});

test('the leading handle and disclosure headers stay pinned with the rest of the header', () => {
  render(<DataGrid<Row> rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} rowLabel={(r) => r.name} onReorder={() => {}} renderDetail={(r) => r.name} />);
  for (const name of ['Reorder', 'Details']) expect(getComputedStyle(screen.getByText(name).closest('th')!).position).toBe('sticky');
});

test('a disabled grid in an enabled grid\'s detail row draws its own rows as refusing, with no hover', async () => {
  render(
    <DataGrid<Row>
      rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} rowLabel={(r) => r.name} onRowClick={() => {}}
      defaultExpandedIds={['a']}
      renderDetail={(r) => (r.id === 'a'
        ? <DataGrid<Row> rows={[{ id: 'i', name: 'Inner' }]} columns={[{ id: 'name', header: 'Inner name' }]} onRowClick={() => {}} disabled />
        : null)}
    />,
  );
  const inner = screen.getByText('Inner').closest('td')!;
  const outer = screen.getByText('Beta').closest('td')!;
  expect(getComputedStyle(inner.closest('tr')!).cursor).toBe('not-allowed');
  expect(getComputedStyle(outer.closest('tr')!).cursor).toBe('pointer');
  const innerRest = getComputedStyle(inner).backgroundColor;
  await pointer.hover(inner);
  expect(getComputedStyle(inner).backgroundColor).toBe(innerRest);
  const outerRest = getComputedStyle(outer).backgroundColor;
  await pointer.hover(outer);
  expect(getComputedStyle(outer).backgroundColor).not.toBe(outerRest);
});

test('sorting a column squeezed to its header keeps the header on one line', async () => {
  render(
    <div style={{ width: 60 }}>
      <DataGrid<Row> rows={ROWS} columns={[{ id: 'id', header: 'Id' }, { id: 'name', header: 'Row name' }]} rowLabel={(r) => r.name} />
    </div>,
  );
  const button = screen.getByRole('button', { name: /^Row name/ });
  // Under two of its font's sizes tall is one line.
  const oneLine = () => button.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(button).fontSize);
  expect(oneLine()).toBe(true);
  await userEvent.click(button);
  expect(button.closest('th')!.getAttribute('aria-sort')).toBe('ascending');
  expect(oneLine()).toBe(true);
});

test('sorting moves no header and widens no column, its caret in the gutter beside the label', async () => {
  render(
    <div style={{ width: 60 }}>
      <DataGrid<Row> rows={ROWS} columns={[{ id: 'id', header: 'Identifier', numeric: true }, { id: 'name', header: 'Row name' }]} rowLabel={(r) => r.name} />
    </div>,
  );
  const labels = () => ['Identifier', 'Row name'].map((t) => {
    const range = document.createRange();
    range.selectNodeContents(screen.getByText(t).firstChild!);
    return range.getBoundingClientRect();
  });
  const places = () => [...labels(), ...screen.getAllByRole('columnheader').map((h) => h.getBoundingClientRect())].map((r) => [r.x, r.y, r.width, r.height]);
  const before = places();
  const mark = () => document.querySelector('[data-sort-mark]')!.getBoundingClientRect();
  await userEvent.click(screen.getByRole('button', { name: 'Identifier' }));
  expect(places()).toEqual(before);
  expect(mark().right).toBeLessThanOrEqual(labels()[0]!.left + 0.5);
  await userEvent.click(screen.getByRole('button', { name: 'Row name' }));
  expect(places()).toEqual(before);
  expect(mark().left).toBeGreaterThanOrEqual(labels()[1]!.right - 0.5);
});

test('the sorted header uses the active foreground color', () => {
  const { container } = render(
    <div>
      <DataGrid rows={ROWS} columns={[{ id: 'id', header: 'Id' }, { id: 'name', header: 'Name' }]} />
    </div>,
  );
  const table = container.querySelector('table')!;
  table.style.setProperty('--wzl-fg', 'rgb(1, 2, 3)');
  table.style.setProperty('--wzl-fg-muted', 'rgb(4, 5, 6)');
  screen.getByRole('button', { name: 'Name' }).focus();
  fireEvent.click(screen.getByRole('button', { name: 'Name' }));
  expect(getComputedStyle(screen.getByRole('columnheader', { name: /^Name/ })).color).toBe('rgb(1, 2, 3)');
  expect(getComputedStyle(screen.getByRole('columnheader', { name: 'Id' })).color).toBe('rgb(4, 5, 6)');
});

test.each([['rtl', 'ltr'], ['ltr', 'rtl']])('keeps %s ghost column order in a %s portal host', (direction, hostDirection) => {
  const { container } = render(
    <div data-wzl-portal-host dir={hostDirection}>
      <div dir={direction}>
        <DataGrid rows={ROWS} columns={[{ id: 'id', header: 'Id' }, { id: 'name', header: 'Name' }]} onReorder={() => {}} />
      </div>
    </div>,
  );
  const table = container.querySelector('table')!;
  const handle = screen.getAllByRole('button', { name: /^Drag to reorder / })[0]!;
  const at = handle.getBoundingClientRect();
  const press = { pointerId: 1, button: 0, buttons: 1, clientX: at.left + 4, clientY: at.top + 4 };
  const move = { ...press, clientY: press.clientY + 18 };
  fireEvent.pointerDown(handle, press);
  fireEvent.pointerMove(table, move);
  const ghost = container.querySelector<HTMLTableElement>('[inert] table')!;
  expect(ghost).toBeInTheDocument();
  const columnOrder = (cells: HTMLCollectionOf<HTMLTableCellElement>) => {
    const first = cells.item(cells.length - 2)!.getBoundingClientRect();
    const second = cells.item(cells.length - 1)!.getBoundingClientRect();
    return Math.sign(second.left - first.left);
  };
  const expectedOrder = direction === 'rtl' ? -1 : 1;
  expect(columnOrder(table.tHead!.rows[0]!.cells)).toBe(expectedOrder);
  expect(columnOrder(ghost.tBodies[0]!.rows[0]!.cells)).toBe(expectedOrder);
  fireEvent.pointerUp(table, { ...move, buttons: 0 });
});

test.each([1, 1.5])('the ghost columns follow table resizes under a host scaled by %s', async (scale) => {
  const view = (width: number) => (
    <div data-wzl-portal-host style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
      <div style={{ width }}>
        <DataGrid rows={ROWS} columns={[{ id: 'id', header: 'Id' }, { id: 'name', header: 'Name' }]} onReorder={() => {}} />
      </div>
    </div>
  );
  const { container, rerender } = render(view(360));
  const table = container.querySelector('table')!;
  const handle = screen.getAllByRole('button', { name: /^Drag to reorder / })[0]!;
  const at = handle.getBoundingClientRect();
  const press = { pointerId: 1, button: 0, buttons: 1, clientX: at.left + 4, clientY: at.top + 4 };
  const move = { ...press, clientY: press.clientY + 18 };
  fireEvent.pointerDown(handle, press);
  fireEvent.pointerMove(table, move);
  const ghost = container.querySelector<HTMLTableElement>('[inert] table')!;
  expect(ghost).toBeInTheDocument();
  const widthDifference = () => {
    const headers = table.tHead!.rows[0]!.cells;
    return Math.max(...Array.from(ghost.tBodies[0]!.rows[0]!.cells, (cell, i) =>
      Math.abs(cell.getBoundingClientRect().width - headers.item(i)!.getBoundingClientRect().width),
    ));
  };
  for (const width of [210, 430]) {
    rerender(view(width));
    await expect.poll(widthDifference).toBeLessThan(2);
  }
  fireEvent.pointerUp(table, { ...move, buttons: 0 });
});
