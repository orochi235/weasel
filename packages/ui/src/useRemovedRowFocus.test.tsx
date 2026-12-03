import { expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { useRemovedRowFocus, type FocusRow } from './useRemovedRowFocus';

function Tree({ rows }: { rows: readonly FocusRow[] }) {
  const kept = useRemovedRowFocus<HTMLLIElement>(rows, (id, els) => els.get(id)?.focus());
  const under = (parent: string) => rows.filter((r) => r.parentId === parent).map((r) => (
    <li key={r.id} ref={kept.rowRef(r.id)} tabIndex={-1}>{r.id}</li>
  ));
  return (
    <ul>
      {rows.filter((r) => r.parentId == null).map((r) => (
        <li key={r.id} ref={kept.rowRef(r.id)} tabIndex={-1}>{r.id}<ul>{under(r.id)}</ul></li>
      ))}
    </ul>
  );
}

it('gives focus back to a focused row drawn again on a new element, as when it moves to another branch', () => {
  const before = [{ id: 'p' }, { id: 'a', parentId: 'p' }, { id: 'b', parentId: 'p' }, { id: 'q' }];
  const view = render(<Tree rows={before} />);
  screen.getByText('b').focus();
  const after = [{ id: 'p' }, { id: 'a', parentId: 'p' }, { id: 'q' }, { id: 'b', parentId: 'q' }];
  view.rerender(<Tree rows={after} />);
  expect(document.activeElement).toBe(screen.getByText('b'));
});

it('leaves focus where it is when the focused row keeps its element', () => {
  const rows = [{ id: 'p' }, { id: 'a', parentId: 'p' }, { id: 'b', parentId: 'p' }];
  const view = render(<Tree rows={rows} />);
  const b = screen.getByText('b');
  b.focus();
  view.rerender(<Tree rows={[...rows]} />);
  expect(document.activeElement).toBe(b);
});

function SelfSwapping({ rowRef }: { rowRef: (el: HTMLElement | null) => void }) {
  const [big, setBig] = useState(false);
  const swap = <button type="button" onClick={() => setBig(true)}>swap</button>;
  return big ? <section ref={rowRef} tabIndex={-1}>big</section> : <div ref={rowRef} tabIndex={-1}>small{swap}</div>;
}

function Owner({ n }: { n: number }) {
  const rows = [{ id: 'a' }, { id: 'b' }];
  const kept = useRemovedRowFocus<HTMLElement>(rows, (id, els) => els.get(id)?.focus());
  return <div data-n={n}><SelfSwapping rowRef={kept.rowRef('a')} /><div ref={kept.rowRef('b')} tabIndex={-1}>b</div></div>;
}

it('handles a row a child redraws on its own in that commit, not on a later render of the owner', async () => {
  const view = render(<Owner n={0} />);
  const swap = screen.getByRole('button', { name: 'swap' });
  swap.focus();
  act(() => { fireEvent.click(swap); });
  await act(async () => { await Promise.resolve(); });
  expect(document.activeElement).toBe(screen.getByText('big'));
  (document.activeElement as HTMLElement).blur();
  view.rerender(<Owner n={1} />);
  expect(document.activeElement).toBe(document.body);
});
