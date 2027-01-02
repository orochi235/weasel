import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { DialogRow } from './DialogRow';

function setup() {
  const calls: string[] = [];
  renderWithIcons(
    <DialogRow
      label="Globs"
      summary="a"
      onOpen={() => calls.push('open')}
      onDone={() => calls.push('done')}
      onCancel={() => calls.push('cancel')}
    >
      {() => <input aria-label="glob" />}
    </DialogRow>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  return calls;
}

describe('DialogRow given onCancel', () => {
  it('reports opening, and Done as done', () => {
    const calls = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(calls).toEqual(['open', 'done']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('draws a Cancel button beside Done, which cancels', () => {
    const calls = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(calls).toEqual(['open', 'cancel']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('cancels on Escape', () => {
    const calls = setup();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'glob' }), { key: 'Escape' });
    expect(calls).toEqual(['open', 'cancel']);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('DialogRow without onCancel', () => {
  it('draws no Cancel button, and Escape still closes it as done', () => {
    const onDone = vi.fn();
    renderWithIcons(
      <DialogRow label="Globs" summary="a" onDone={onDone}>
        {() => <input aria-label="glob" />}
      </DialogRow>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'glob' }), { key: 'Escape' });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});


it('settles only the opening that supplied close, using the latest callbacks', () => {
  const staleDone = vi.fn();
  const done = vi.fn();
  const cancel = vi.fn();
  let close!: () => void;
  const body = (settle: () => void) => {
    close = settle;
    return null;
  };
  const view = (onDone: () => void) => (
    <DialogRow label="Globs" summary="a" onDone={onDone} onCancel={cancel}>{body}</DialogRow>
  );
  const { rerender } = renderWithIcons(view(staleDone));
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  open();
  const previous = close;
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  act(previous);
  expect(staleDone).not.toHaveBeenCalled();
  open();
  const current = close;
  act(previous);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  rerender(view(done));
  act(() => { current(); current(); });
  expect(staleDone).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledTimes(1);
});


it('uses the current cancel handler for a retained close while held and retires close on unmount', () => {
  const staleCancel = vi.fn();
  const cancel = vi.fn();
  const done = vi.fn();
  let close!: () => void;
  const body = (settle: () => void) => {
    close = settle;
    return null;
  };
  const view = (disabled: boolean, onCancel: () => void) => (
    <DialogRow label="Globs" summary="a" disabled={disabled} onDone={done} onCancel={onCancel}>{body}</DialogRow>
  );
  const { rerender, unmount } = renderWithIcons(view(false, staleCancel));
  const open = () => fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
  open();
  const first = close;
  rerender(view(true, cancel));
  act(first);
  expect(staleCancel).not.toHaveBeenCalled();
  expect(cancel).toHaveBeenCalledTimes(1);
  rerender(view(false, cancel));
  open();
  const second = close;
  unmount();
  act(second);
  expect(done).not.toHaveBeenCalled();
});
