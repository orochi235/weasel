import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import type { PrefGroup } from '@weasel-js/prefs';
import type { EditorAction } from './editorActions';
import { PrefSchemaEditor } from '../PrefSchemaEditor';
import { keyedRow, rowKey } from '../structure/treeRows.fixture';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// jsdom lays nothing out, so the form cannot say what is under a point: the mark is given.
vi.mock('@weasel-js/ui', async (original) => ({
  ...(await original<typeof import('@weasel-js/ui')>()),
  prefDropTargetAt: () => ({ path: 'panels', where: 'into', rail: true }),
}));

afterEach(cleanup);

const START: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: {
      grid: { kind: 'string', name: 'Grid color', description: '', default: '' },
      snap: { kind: 'boolean', name: 'Snap', description: '', default: false },
    } },
    panels: { name: 'Panels', children: { dock: { kind: 'boolean', name: 'Dock', description: '', default: true } } },
  },
};

function Live({ actions }: { actions?: readonly EditorAction[] }) {
  const [schema, setSchema] = useState(START);
  return <PrefSchemaEditor schema={schema} onChange={setSchema} actions={actions} />;
}

const structure = () => screen.getByRole('tree', { name: 'Schema structure' });
const item = (key: string) => keyedRow(structure(), key);

describe('PrefSchemaEditor moves from the live preview', () => {
  it('opens a folded group in the tree when a row is dropped into it', () => {
    renderWithIcons(<Live />);
    fireEvent.click(item('panels')!.querySelector('[data-tree-twisty]')!);
    expect(item('dock')).toBeNull();
    const preview = screen.getByRole('region', { name: 'Live preview' });
    const label = within(preview).getByText('Grid color');
    fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(label, { clientX: 60, clientY: 60 });
    // The form redraws the row as it is dragged, so the release goes to a row the stage still holds.
    fireEvent.pointerUp(preview.querySelector('[data-pref-path]')!, { clientX: 60, clientY: 60 });
    expect(item('grid')).toHaveAttribute('aria-selected', 'true');
    expect(rowKey(item('grid')!.closest('[role="group"]')!.closest('[role="treeitem"]')!)).toBe('panels');
  });

  it('leaves the selection as it was when a drag that opened a page is canceled', () => {
    vi.useFakeTimers();
    try {
      renderWithIcons(<Live />);
      const label = within(screen.getByRole('region', { name: 'Live preview' })).getByText('Grid color');
      fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
      fireEvent.pointerMove(label, { clientX: 60, clientY: 60 });
      act(() => { vi.advanceTimersByTime(1000); });
      expect(item('panels')).toHaveAttribute('aria-selected', 'true');
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(item('grid')).toHaveAttribute('aria-selected', 'true');
      expect(item('panels')).toHaveAttribute('aria-selected', 'false');
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves an action selected when a drag of it that opened a page is canceled', () => {
    vi.useFakeTimers();
    try {
      renderWithIcons(<Live actions={[{ key: 'edit.undo', label: 'Undo it' }]} />);
      const actions = screen.getByRole('tree', { name: 'Actions' });
      const row = () => within(actions).getByText('Undo it').closest('[role="treeitem"]')!;
      fireEvent.click(row().firstElementChild!);
      expect(row()).toHaveAttribute('aria-selected', 'true');
      fireEvent.pointerDown(row().firstElementChild!, { button: 0, buttons: 1, pointerId: 1, clientX: 5, clientY: 5 });
      fireEvent.pointerMove(document, { buttons: 1, pointerId: 1, clientX: 600, clientY: 600 });
      act(() => { vi.advanceTimersByTime(1000); });
      expect(item('panels')).toHaveAttribute('aria-selected', 'true');
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(item('panels')).toHaveAttribute('aria-selected', 'false');
      expect(row()).toHaveAttribute('aria-selected', 'true');
    } finally {
      vi.useRealTimers();
    }
  });

  it('steps back from a move through a rail entry to the selection the drag began with', () => {
    vi.useFakeTimers();
    try {
      renderWithIcons(<Live />);
      const preview = screen.getByRole('region', { name: 'Live preview' });
      const label = within(preview).getByText('Grid color');
      fireEvent.pointerDown(label, { button: 0, clientX: 5, clientY: 5 });
      fireEvent.pointerMove(label, { clientX: 60, clientY: 60 });
      // Held on the rail entry long enough to open its page, which selects its group.
      act(() => { vi.advanceTimersByTime(1000); });
      expect(item('panels')).toHaveAttribute('aria-selected', 'true');
      fireEvent.pointerUp(preview.querySelector('[data-pref-path]')!, { clientX: 60, clientY: 60 });
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      expect(item('grid')).toHaveAttribute('aria-selected', 'true');
      expect(item('panels')).toHaveAttribute('aria-selected', 'false');
    } finally {
      vi.useRealTimers();
    }
  });
});
