import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { DataGrid } from './DataGrid';

interface Row { id: string; name: string }
const ROWS: Row[] = [{ id: 'a', name: 'Alpha' }, { id: 'b', name: 'Beta' }];

describe('DataGridRow activation', () => {
  it.each([
    <div key="ce" contentEditable="" suppressContentEditableWarning data-testid="t">Alpha</div>,
    <div key="pt" contentEditable="plaintext-only" suppressContentEditableWarning data-testid="t">Alpha</div>,
    <span key="tb" role="textbox" data-testid="t">Alpha</span>,
  ] as ReactNode[])('leaves a click in an editable cell to the editor', (cell) => {
    const onRowClick = vi.fn();
    const columns = [{ id: 'name', header: 'Name', render: (r: Row) => (r.id === 'a' ? cell : r.name) }];
    const { getByTestId } = render(<DataGrid<Row> rows={ROWS} columns={columns} onRowClick={onRowClick} />);
    fireEvent.click(getByTestId('t'));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
