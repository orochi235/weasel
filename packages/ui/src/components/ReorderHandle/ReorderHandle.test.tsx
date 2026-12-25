import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReorderHandle } from './ReorderHandle';

afterEach(() => { vi.useRealTimers(); });

it('does not pull focus back on a later render after a nudge that never re-rendered the handle', () => {
  vi.useFakeTimers();
  const { rerender } = render(<><ReorderHandle label="Row" onNudge={() => true} /><input aria-label="Elsewhere" /></>);
  const handle = screen.getByRole('button');
  handle.focus();
  fireEvent.keyDown(handle, { key: 'ArrowDown', altKey: true });
  act(() => { vi.runAllTimers(); });
  const elsewhere = screen.getByLabelText('Elsewhere');
  elsewhere.focus();
  rerender(<><ReorderHandle label="Row" onNudge={() => true} pressed /><input aria-label="Elsewhere" /></>);
  expect(document.activeElement).toBe(elsewhere);
});

it('gives focus back to a handle whose row moved without rendering it', () => {
  vi.useFakeTimers();
  render(<ReorderHandle label="Row" onNudge={() => true} />);
  const handle = screen.getByRole('button');
  handle.focus();
  fireEvent.keyDown(handle, { key: 'ArrowDown', altKey: true });
  handle.blur();
  act(() => { vi.runAllTimers(); });
  expect(document.activeElement).toBe(handle);
});

it('keeps focus on the handle when the move re-renders it', () => {
  function Host({ n }: { n: number }) {
    return <ReorderHandle label={`Row ${n}`} onNudge={() => true} />;
  }
  const { rerender } = render(<Host n={0} />);
  const handle = screen.getByRole('button');
  handle.focus();
  fireEvent.keyDown(handle, { key: 'ArrowDown', altKey: true });
  handle.blur();
  rerender(<Host n={1} />);
  expect(document.activeElement).toBe(handle);
});

function EditingHost({ n }: { n: number }) {
  return (
    <>
      <ReorderHandle label={`Row ${n}`} onNudge={() => { screen.getByLabelText<HTMLInputElement>('Editor').focus(); return true; }} />
      <input aria-label="Editor" />
    </>
  );
}

it('leaves focus on an input the owner focused in its nudge, through the render that follows', () => {
  const { rerender } = render(<EditingHost n={0} />);
  const handle = screen.getByRole('button');
  handle.focus();
  fireEvent.keyDown(handle, { key: 'ArrowDown', altKey: true });
  rerender(<EditingHost n={1} />);
  expect(document.activeElement).toBe(screen.getByLabelText('Editor'));
});

it('hands onClick a press from the keyboard and not one from a pointer, which reaches its owner through the drag', () => {
  const onClick = vi.fn();
  render(<ReorderHandle label="Row" onClick={onClick} />);
  const handle = screen.getByRole('button');
  fireEvent.click(handle, { detail: 1 });
  expect(onClick).not.toHaveBeenCalled();
  fireEvent.click(handle, { detail: 0 });
  expect(onClick).toHaveBeenCalledTimes(1);
});

it('advertises Alt+Up and Alt+Down only where something moves the item on them', () => {
  const { rerender } = render(<ReorderHandle label="Row" />);
  const handle = screen.getByRole('button');
  expect(handle).not.toHaveAttribute('aria-keyshortcuts');
  rerender(<ReorderHandle label="Row" onNudge={() => true} />);
  expect(handle).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
  rerender(<ReorderHandle label="Row" ancestorNudges />);
  expect(handle).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
  rerender(<ReorderHandle label="Row" onNudge={() => true} disabled />);
  expect(handle).not.toHaveAttribute('aria-keyshortcuts');
});

it('does not advertise the keys while held with a reason', () => {
  render(<ReorderHandle label="Row" onNudge={() => true} ancestorNudges disabled disabledReason="Locked" />);
  const handle = screen.getByRole('button', { name: /Drag to reorder Row/ });
  expect(handle).toHaveAttribute('aria-disabled', 'true');
  expect(handle).not.toHaveAttribute('aria-keyshortcuts');
});
