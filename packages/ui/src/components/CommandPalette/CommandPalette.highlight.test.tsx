import { cleanup, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionsProvider, useAction } from '@weasel-js/routing/react';
import { renderWithIcons } from '../../testing/withIcons';
import { CommandPalette } from './CommandPalette';

afterEach(cleanup);
const scrolled = vi.fn<(this: Element) => void>();
// jsdom has no layout, so no scrollIntoView; record which row asked for it.
beforeEach(() => {
  scrolled.mockReset();
  Element.prototype.scrollIntoView = function (this: Element) { scrolled.call(this); };
});

function Act({ id, label }: { id: string; label: string }) {
  useAction({ id, label, invoker: { timing: 'immediate' as const, run: () => {} } });
  return null;
}

function Harness({ labels }: { labels: readonly string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <ActionsProvider>
      {labels.map((l) => <Act key={l} id={l.toLowerCase()} label={l} />)}
      <button type="button" onClick={() => setOpen(true)}>open</button>
      <CommandPalette open={open} onOpenChange={setOpen} />
    </ActionsProvider>
  );
}

const search = () => screen.getByPlaceholderText('Search actions…');
const selected = () => screen.getAllByRole('option').find((o) => o.getAttribute('aria-selected') === 'true');
const openPalette = (labels: readonly string[]) => {
  renderWithIcons(<Harness labels={labels} />);
  fireEvent.click(screen.getByText('open'));
};

describe('CommandPalette highlight', () => {
  it('scrolls the highlighted row into view when a new query keeps its index', () => {
    openPalette(['Duplicate', 'Delete', 'Group']);
    scrolled.mockClear();
    fireEvent.change(search(), { target: { value: 'u' } });
    expect(selected()!.textContent).toBe('Duplicate');
    expect(scrolled.mock.contexts).toContain(selected());
  });

  it('follows a moving pointer, but not a row a keyboard scroll slides under a still one', () => {
    openPalette(['Alpha', 'Beta', 'Gamma']);
    const rows = screen.getAllByRole('option');
    fireEvent.mouseMove(rows[0]!, { screenX: 10, screenY: 10 });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(selected()).toBe(rows[2]);
    // The list scrolled under the resting pointer: the browser reports the row it now sits on.
    fireEvent.mouseEnter(rows[1]!, { screenX: 10, screenY: 10 });
    fireEvent.mouseMove(rows[1]!, { screenX: 10, screenY: 10 });
    expect(selected()).toBe(rows[2]);
    fireEvent.mouseMove(rows[1]!, { screenX: 10, screenY: 14 });
    expect(selected()).toBe(rows[1]);
  });
});
