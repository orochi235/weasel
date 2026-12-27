import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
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

test('a kind or a title of one word wider than the panel breaks inside it', () => {
  const kinds = ['BackgroundReferenceImage', 'Box'];
  renderWithIcons(
    <div style={{ width: 160 }}>
      <LayerList items={[]} title="BackgroundReferenceImages" addKinds={kinds} onAdd={() => {}} />
    </div>,
  );
  const heading = screen.getByRole('heading');
  const box = heading.parentElement!.parentElement!.getBoundingClientRect();
  const buttons = kinds.map((kind) => screen.getByRole('button', { name: `Add ${kind}` }));
  for (const el of [heading, ...buttons]) {
    const rect = el.getBoundingClientRect();
    expect(rect.left, el.textContent!).toBeGreaterThanOrEqual(box.left);
    expect(rect.right, el.textContent!).toBeLessThanOrEqual(box.right + 0.5);
    expect(el.scrollWidth, el.textContent!).toBeLessThanOrEqual(el.clientWidth);
  }
  for (const el of buttons) expect(el.scrollHeight, el.textContent!).toBeLessThanOrEqual(el.clientHeight);
  // A short kind keeps the control height.
  expect(getComputedStyle(buttons[1]!).height).toBe(getComputedStyle(buttons[1]!).minHeight);
});

test('a rename whose row moves to another parent keeps its draft, its caret, and the next keystroke', async () => {
  const onRename = vi.fn();
  const kid = { id: 'a', label: 'Alpha' };
  const moved = (inTo: boolean) => (
    <LayerList
      items={[{ id: 'g', label: 'From', children: inTo ? [] : [kid] }, { id: 'h', label: 'To', children: inTo ? [kid] : [] }]}
      onRename={onRename}
    />
  );
  const { rerender } = renderWithIcons(moved(false));
  await userEvent.dblClick(screen.getByText('Alpha'));
  await userEvent.keyboard('Draft{ArrowLeft}{ArrowLeft}');
  const before = screen.getByRole('textbox');
  rerender(moved(true));
  const field = screen.getByRole<HTMLInputElement>('textbox');
  expect(field).not.toBe(before);
  expect(document.activeElement).toBe(field);
  expect([field.value, field.selectionStart, field.selectionEnd]).toEqual(['Draft', 3, 3]);
  await userEvent.keyboard('X');
  expect(onRename).not.toHaveBeenCalled();
  await userEvent.keyboard('{Enter}');
  expect(onRename.mock.calls).toEqual([['a', 'DraXft']]);
  expect(document.activeElement).toBe(screen.getByRole('row', { name: 'Alpha' }));
});
