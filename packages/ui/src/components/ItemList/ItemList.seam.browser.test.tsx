import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ItemList } from '@weasel-js/ui/components/ItemList';

afterEach(cleanup);

test.each([
  { direction: 'ltr', dropIndex: 0, label: 'A', edge: 'left' },
  { direction: 'rtl', dropIndex: 0, label: 'A', edge: 'right' },
  { direction: 'ltr', dropIndex: 2, label: 'B', edge: 'right' },
  { direction: 'rtl', dropIndex: 2, label: 'B', edge: 'left' },
] as const)('draws drop $dropIndex inside the $edge edge in $direction', ({ direction, dropIndex, label, edge }) => {
  render(
    <div style={{ direction }}>
      <ItemList axis="x" dropIndex={dropIndex} rows={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} />
    </div>,
  );
  const row = screen.getByText(label).closest('[data-drop]')!;
  const seam = getComputedStyle(row, '::before');
  expect(seam.content).toBe('""');
  expect(seam.getPropertyValue(edge)).toBe('0px');
  expect(seam.width).toBe('2px');
  expect(getComputedStyle(row).boxShadow).toBe('none');
});
