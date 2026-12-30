import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DataGrid, type DataGridProps } from './DataGrid';

interface Row { id: string; name: string }
const ROWS: Row[] = [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }];

describe('DataGridRow activation', () => {
  it.each([
    // React's types refuse `contentEditable=""`, which the DOM reads as `true`.
    <span key="ce" dangerouslySetInnerHTML={{ __html: '<div contenteditable="" data-testid="t">Alpha</div>' }} />,
    <div key="pt" contentEditable="plaintext-only" suppressContentEditableWarning data-testid="t">Alpha</div>,
    <span key="tb" role="textbox" data-testid="t">Alpha</span>,
  ] as ReactNode[])('leaves a click in an editable cell to the editor', (cell) => {
    const onRowClick = vi.fn();
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => (r.id === 'a' ? cell : r.name) }];
    const { getByTestId } = render(<DataGrid<Row> rows={ROWS} columns={columns} onRowClick={onRowClick} />);
    fireEvent.click(getByTestId('t'));
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it.each(['audio', 'video'] as const)('leaves a click on %s controls to the media element, under onRowClick and pressExpands', (Tag) => {
    const onRowClick = vi.fn();
    const onExpandedChange = vi.fn();
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => (r.id === 'a' ? <Tag controls data-testid="t" /> : r.name) }];
    const { getByTestId } = render(
      <DataGrid<Row> rows={ROWS} columns={columns} onRowClick={onRowClick} pressExpands
        renderDetail={(r) => r.name} onExpandedChange={onExpandedChange} />,
    );
    fireEvent.click(getByTestId('t'));
    expect(onRowClick).not.toHaveBeenCalled();
    expect(onExpandedChange).not.toHaveBeenCalled();
  });

  it.each([
    ['onRowClick', {}],
    ['pressExpands', { pressExpands: true, renderDetail: (r: Row) => r.name }],
  ] as const)('leaves a click or key a cell element prevented to that element, under %s', (_, extra) => {
    const onRowClick = vi.fn();
    const onExpandedChange = vi.fn();
    const surface = (
      <span data-testid="t" onClick={(e) => { e.preventDefault(); }}>Alpha</span>
    );
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => (r.id === 'a' ? surface : r.name) }];
    const { getByTestId } = render(
      <DataGrid<Row> rows={ROWS} columns={columns} onExpandedChange={onExpandedChange}
        {...('pressExpands' in extra ? extra : { onRowClick })} />,
    );
    fireEvent.click(getByTestId('t'));
    const row = getByTestId('t').closest('tr')!;
    row.addEventListener('keydown', (e) => { e.preventDefault(); }, { capture: true });
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onRowClick).not.toHaveBeenCalled();
    expect(onExpandedChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Beta'));
    expect(onRowClick.mock.calls.length + onExpandedChange.mock.calls.length).toBe(1);
  });

  it('leaves a click on a control a cell portals elsewhere to that control', () => {
    const onRowClick = vi.fn();
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => createPortal(<button type="button">Apply {r.id}</button>, document.body) }];
    render(<DataGrid<Row> rows={ROWS} columns={columns} onRowClick={onRowClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Apply a' }));
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it('activates a row once for a held key, not on each repeat', () => {
    const onRowClick = vi.fn();
    render(<DataGrid<Row> rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} onRowClick={onRowClick} />);
    const row = screen.getByText('Alpha').closest('tr')!;
    fireEvent.keyDown(row, { key: ' ' });
    fireEvent.keyDown(row, { key: ' ', repeat: true });
    fireEvent.keyDown(row, { key: 'Enter', repeat: true });
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });
});

describe('DataGridRow under pressExpands', () => {
  const grid = (props: Partial<DataGridProps<Row>> = {}) => {
    const onExpandedChange = vi.fn();
    render(
      <DataGrid<Row>
        rows={[...ROWS, { id: 'c', name: 'Gamma' }]} columns={[{ id: 'name', header: 'Name' }]} pressExpands
        renderDetail={(r) => <span>detail {r.name}</span>} rowExpandable={(r) => r.id !== 'b'}
        onExpandedChange={onExpandedChange} {...props}
      />,
    );
    return onExpandedChange;
  };
  const rowOf = (name: string) => screen.getByText(name).closest('tr')!;

  it("toggles a row from a press or a key as its disclosure does, leaving the others open", () => {
    const onExpandedChange = grid();
    const disclosure = () => rowOf('Gamma').querySelector('button')!;
    fireEvent.click(rowOf('Alpha'));
    fireEvent.click(rowOf('Gamma'));
    expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(['a', 'c']));
    fireEvent.click(disclosure());
    expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(['a']));
    fireEvent.keyDown(rowOf('Gamma'), { key: 'Enter' });
    expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(['a', 'c']));
    expect(onExpandedChange).toHaveBeenCalledTimes(4);
  });

  // By its disclosure's `aria-label`, which accname reads for a description too; dom-accessibility-api reads it only for a
  // name, so these follow the reference rather than asking jsdom for the description.
  const describers = (tr: HTMLElement) => (tr.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)
    .map((id) => document.getElementById(id)!);
  const disclosureOf = (tr: HTMLElement) => describers(tr).find((el) => el.hasAttribute('aria-expanded'));

  it('describes a row a press toggles by its disclosure, so the focused row says which way Space goes', () => {
    grid();
    expect(disclosureOf(rowOf('Alpha'))).toBe(rowOf('Alpha').querySelector('button'));
    expect(disclosureOf(rowOf('Alpha'))).toHaveAttribute('aria-label', 'Show details');
    fireEvent.keyDown(rowOf('Alpha'), { key: ' ' });
    expect(disclosureOf(rowOf('Alpha'))).toHaveAttribute('aria-label', 'Hide details');
    expect(rowOf('Beta')).not.toHaveAttribute('aria-describedby');
  });

  it('describes a row a press toggles by its hold reason and its disclosure both', () => {
    grid({ readOnly: true, readOnlyReason: 'Locked by review' });
    const by = describers(rowOf('Alpha'));
    expect(by).toHaveLength(2);
    expect(by.some((el) => el.textContent?.includes('Locked by review'))).toBe(true);
    expect(disclosureOf(rowOf('Alpha'))).toHaveAttribute('aria-label', 'Show details');
  });

  it('gives a row with nothing to expand no focus, and leaves its keys to the page', () => {
    grid();
    expect(rowOf('Alpha')).toHaveAttribute('tabindex', '0');
    expect(rowOf('Beta')).not.toHaveAttribute('tabindex');
    // fireEvent answers false for a default-prevented event.
    expect(fireEvent.keyDown(rowOf('Beta'), { key: ' ' })).toBe(true);
    expect(fireEvent.keyDown(rowOf('Beta'), { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(rowOf('Alpha'), { key: ' ' })).toBe(false);
  });

  it('still activates every row when onRowClick is given too', () => {
    const onRowClick = vi.fn();
    const onExpandedChange = grid({ onRowClick });
    fireEvent.click(rowOf('Alpha'));
    fireEvent.click(rowOf('Beta'));
    expect(onRowClick.mock.calls.map(([r]) => (r as Row).id)).toEqual(['a', 'b']);
    expect(onExpandedChange).toHaveBeenCalledTimes(1);
  });
});

describe('DataGridRow detail', () => {
  it('starts a row closed when its id comes back after leaving an uncontrolled grid', () => {
    const onExpandedChange = vi.fn();
    const grid = (rows: Row[]) => (
      <DataGrid<Row>
        rows={rows} columns={[{ id: 'name', header: 'Name' }]}
        renderDetail={(r) => <span>detail {r.name}</span>} onExpandedChange={onExpandedChange}
      />
    );
    const { rerender } = render(grid(ROWS));
    fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[0]!);
    expect(screen.getByText('detail Alpha')).toBeInTheDocument();
    rerender(grid([ROWS[1]!]));
    rerender(grid([{ id: 'a', name: 'Another' }, ROWS[1]!]));
    expect(screen.queryByText('detail Another')).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[1]!);
    expect(onExpandedChange).toHaveBeenLastCalledWith(new Set(['b']));
  });

  it('offers no disclosure on a row renderDetail draws nothing for, unless rowExpandable says it does', () => {
    const renderDetail = (r: Row) => (r.id === 'a' ? null : <span>detail {r.id}</span>);
    const columns = [{ id: 'name', header: 'Name' }];
    const { rerender } = render(<DataGrid<Row> rows={ROWS} columns={columns} renderDetail={renderDetail} />);
    expect(screen.getAllByRole('button', { name: 'Show details' })).toHaveLength(1);
    expect(screen.getByText('Alpha').closest('tr')!.querySelector('button')).toBeNull();
    rerender(<DataGrid<Row> rows={ROWS} columns={columns} renderDetail={renderDetail} rowExpandable={() => true} />);
    expect(screen.getAllByRole('button', { name: 'Show details' })).toHaveLength(2);
  });

  it.each([false, '', undefined])('draws no detail row, and links none, when renderDetail returns %j', (none) => {
    const { container } = render(
      <DataGrid<Row>
        rows={ROWS} columns={[{ id: 'name', header: 'Name' }]}
        renderDetail={(r) => (r.id === 'a' ? none : <span>detail {r.id}</span>)} defaultExpandedIds={['a', 'b']}
        rowExpandable={() => true}
      />,
    );
    expect(container.querySelectorAll('tbody tr[data-detail-of]')).toHaveLength(1);
    const alpha = screen.getByText('Alpha').closest('tr')!;
    const disclosure = alpha.querySelector('button')!;
    expect(disclosure).not.toHaveAttribute('aria-controls');
    // What it reports follows the detail row that is there, not the expanded set.
    expect(disclosure).toHaveAccessibleName('Show details');
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(alpha).not.toHaveAttribute('data-expanded');
  });

  it('reports a row expanded once its detail arrives, and closed while an opened row has none', () => {
    const columns = [{ id: 'name', header: 'Name' }];
    const grid = (ready: boolean) => (
      <DataGrid<Row>
        rows={ROWS} columns={columns} rowExpandable={() => true} defaultExpandedIds={['a']}
        renderDetail={(r) => (ready ? <span>detail {r.id}</span> : null)}
      />
    );
    const { rerender } = render(grid(false));
    const alpha = () => screen.getByText('Alpha').closest('tr')!;
    expect(alpha().querySelector('button')).toHaveAttribute('aria-expanded', 'false');
    expect(alpha()).not.toHaveAttribute('data-expanded');
    rerender(grid(true));
    expect(alpha().querySelector('button')).toHaveAttribute('aria-expanded', 'true');
    expect(alpha().querySelector('button')).toHaveAccessibleName('Hide details');
    expect(alpha()).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByText('detail a')).toBeInTheDocument();
  });

  it('links the disclosure to its detail row when the row id is cut mid-surrogate pair', () => {
    render(
      <DataGrid<Row>
        rows={[{ id: 'note \uD83D', name: 'Alpha' }]} columns={[{ id: 'name', header: 'Name' }]}
        renderDetail={(r) => <span>detail {r.name}</span>}
      />,
    );
    const toggle = screen.getByRole('button', { name: 'Show details' });
    fireEvent.click(toggle);
    const controls = toggle.getAttribute('aria-controls')!;
    expect(controls).not.toMatch(/\s/);
    expect(document.getElementById(controls)).toBe(screen.getByText('detail Alpha').closest('tr'));
  });
});

const ROW_H = 30;

/** Stub each body row's box, `ROW_H` tall, stacked under a header. */
function stubGeometry(container: HTMLElement): void {
  Array.from(container.querySelectorAll('tbody tr')).forEach((row, i) => {
    const top = (i + 1) * ROW_H;
    Object.defineProperty(row, 'getBoundingClientRect', {
      value: () => ({ x: 0, y: top, top, left: 0, right: 300, bottom: top + ROW_H, width: 300, height: ROW_H }) as unknown as DOMRect,
    });
  });
}

const pointer = (type: string, y: number) =>
  new PointerEvent(type, { clientX: 20, clientY: y, bubbles: true, cancelable: true, pointerId: 1 });

/** Render a reorderable grid with row b's detail open, and drag row a to `y` without dropping it. */
function dragOverExpanded(y: number) {
  const { container } = render(
    <DataGrid<Row>
      rows={ROWS} columns={[{ id: 'name', header: 'Name' }]} onReorder={() => {}}
      renderDetail={(r) => <span>detail {r.id}</span>} defaultExpandedIds={['a', 'b']}
    />,
  );
  stubGeometry(container);
  const handles = screen.getAllByRole('button', { name: /^Drag to reorder / });
  fireEvent(handles[0]!, pointer('pointerdown', 45));
  fireEvent(handles[0]!, pointer('pointermove', y));
  const [rowA, detailA, rowB, detailB] = Array.from(container.querySelectorAll('tbody tr'));
  return { rowA: rowA!, detailA: detailA!, rowB: rowB!, detailB: detailB! };
}

describe('DataGridRow while dragging', () => {
  it('draws a drop past an expanded last row under its detail row, where the row will land', () => {
    const { rowB, detailB } = dragOverExpanded(145);
    expect(detailB.className).toMatch(/_dropAfter_/);
    expect(rowB.className).not.toMatch(/_dropAfter_/);
  });

  it('dims a dragged row\'s detail row with it, since the two move together', () => {
    const { rowA, detailA, detailB } = dragOverExpanded(105);
    expect(rowA.className).toMatch(/_dragging_/);
    expect(detailA.className).toMatch(/_dragging_/);
    expect(detailB.className).not.toMatch(/_dragging_/);
  });

  it('draws the dragged row under the pointer, as the kit\'s other lists do', () => {
    dragOverExpanded(105);
    const ghost = document.querySelector('[class*="_ghost_"]');
    expect(ghost?.textContent).toBe('Alpha');
  });
});

it.each([false, true])('keeps a pending open request until detail arrives (controlled: %s)', (controlled) => {
  const onExpandedChange = vi.fn();
  const view = (ready: boolean) => (
    <DataGrid rows={ROWS} columns={[{ id: 'name', header: 'Name' }]}
      {...(controlled ? { expandedIds: new Set(['a']) } : { defaultExpandedIds: ['a'] })}
      rowExpandable={(r) => r.id === 'a'} pressExpands
      renderDetail={() => ready ? 'Loaded details' : null} onExpandedChange={onExpandedChange} />
  );
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByRole('button', { name: 'Show details' }));
  fireEvent.click(screen.getByText('Alpha'));
  expect(onExpandedChange).not.toHaveBeenCalled();
  rerender(view(true));
  expect(screen.getByText('Loaded details')).toBeInTheDocument();
});

it('leaves clicks on shadow controls to the controls while plain shadow content activates the row', () => {
  const onRowClick = vi.fn();
  const onExpandedChange = vi.fn();
  render(<DataGrid rows={ROWS} columns={[{ id: 'name', header: 'Name', render: (r) => <div data-testid={r.id}><button slot="action" type="button">Slotted</button></div> }]}
    onRowClick={onRowClick} pressExpands renderDetail={(r) => r.name} onExpandedChange={onExpandedChange} />);
  const host = screen.getByTestId('a');
  const shadow = host.attachShadow({ mode: 'open' });
  const button = document.createElement('button');
  const slot = document.createElement('slot');
  slot.name = 'action';
  const plain = document.createElement('span');
  shadow.append(button, slot, plain);
  fireEvent.click(button);
  fireEvent.click(host.querySelector('button')!);
  expect(onRowClick).not.toHaveBeenCalled();
  expect(onExpandedChange).not.toHaveBeenCalled();
  fireEvent.click(plain);
  expect(onRowClick).toHaveBeenCalledWith(ROWS[0]);
  expect(onExpandedChange).toHaveBeenCalledWith(new Set(['a']));
});

it.each<{ content: ReactNode }>([{ content: [] }, { content: [null, false] }, { content: <></> }])(
  'shows no detail row for empty React content $content', ({ content }) => {
    for (const explicit of [false, true]) {
      const { container, unmount } = render(
        <DataGrid rows={ROWS} columns={[{ id: 'name', header: 'Name' }]}
          defaultExpandedIds={['a']} renderDetail={() => content} rowExpandable={explicit ? () => true : undefined} />,
      );
      expect(container.querySelector('[data-detail-of]')).toBeNull();
      expect(screen.queryAllByRole('button', { name: 'Show details' })).toHaveLength(explicit ? ROWS.length : 0);
      unmount();
    }
});
