import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { LayerList } from '@weasel-js/ui/components/LayerList';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

test('a row\'s first gridcell adds no box, so its content lays out as the row\'s own', () => {
  renderWithIcons(
    <div style={{ width: 240 }}>
      <LayerList items={[{ id: 'a', label: 'Alpha' }]} onReorder={() => {}} onRemove={() => {}} />
    </div>,
  );
  const row = screen.getByRole('row');
  const cell = screen.getAllByRole('gridcell')[0]!;
  expect(getComputedStyle(cell).display).toBe('contents');
  const label = screen.getByText('Alpha').getBoundingClientRect();
  const remove = screen.getByRole('button', { name: 'Remove Alpha' }).getBoundingClientRect();
  const box = row.getBoundingClientRect();
  expect(remove.left).toBeGreaterThanOrEqual(label.right);
  expect(remove.top).toBeGreaterThanOrEqual(box.top);
  expect(remove.bottom).toBeLessThanOrEqual(box.bottom);
  expect(label.top).toBeGreaterThanOrEqual(box.top);
  expect(label.bottom).toBeLessThanOrEqual(box.bottom);
});

test('a row with no remove button keeps its toggles in the column of a row that has one', () => {
  renderWithIcons(
    <div style={{ width: 240 }}>
      <LayerList
        items={[{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta', removable: false }, { id: 'c', label: 'Gamma', locked: true }]}
        onRemove={() => {}}
        onVisibilityChange={() => {}}
        onLockChange={() => {}}
      />
    </div>,
  );
  const left = (name: string) => screen.getByRole('checkbox', { name }).getBoundingClientRect().left;
  expect(left('Show Beta')).toBe(left('Show Alpha'));
  expect(left('Show Gamma')).toBe(left('Show Alpha'));
});

test('a row with no remove button keeps the remove column a themed button height takes', () => {
  renderWithIcons(
    <div style={{ width: 240, ['--wzl-button-h' as string]: '40px' }}>
      <LayerList
        items={[{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta', removable: false }]}
        onRemove={() => {}}
        onVisibilityChange={() => {}}
      />
    </div>,
  );
  const left = (name: string) => screen.getByRole('checkbox', { name }).getBoundingClientRect().left;
  expect(left('Show Beta')).toBe(left('Show Alpha'));
});

test('a narrow panel keeps every add button inside the list', () => {
  for (const width of [240, 160]) {
    const { unmount } = renderWithIcons(
      <div style={{ width }}>
        <LayerList items={[]} title="Layers" addKinds={['Rectangle', 'Ellipse', 'Polygon']} onAdd={() => {}} />
      </div>,
    );
    const box = screen.getByRole('heading', { name: 'Layers' }).parentElement!.parentElement!.getBoundingClientRect();
    for (const kind of ['Rectangle', 'Ellipse', 'Polygon']) {
      const add = screen.getByRole('button', { name: `Add ${kind}` }).getBoundingClientRect();
      expect(add.left, `${kind} at ${width}`).toBeGreaterThanOrEqual(box.left);
      expect(add.right, `${kind} at ${width}`).toBeLessThanOrEqual(box.right);
    }
    unmount();
  }
});
