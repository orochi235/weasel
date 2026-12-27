import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RowTip } from './RowTip';
import { REST_MS } from './useRowTip';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const Row = ({ tick }: { tick: number }) => (
  <div id="row" data-tick={tick}>
    <RowTip rowId="row" why={<>Needs a selection</>} />
  </div>
);

it('opens once the rest is up, though its host renders a new `why` element more often than that', () => {
  vi.useFakeTimers();
  const { rerender } = render(<Row tick={0} />);
  for (let t = 1; t <= 3; t++) {
    act(() => { vi.advanceTimersByTime(REST_MS / 3); });
    rerender(<Row tick={t} />);
  }
  act(() => { vi.advanceTimersByTime(1); });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Needs a selection');
});

it.each([['open', REST_MS + 1], ['still resting', REST_MS / 2]])('follows its row to a new element under the same id, %s', (_, before) => {
  vi.useFakeTimers();
  const Replaced = ({ take }: { take: number }) => (
    <StrictMode><div key={take} id="row" data-take={take} /><RowTip rowId="row" why="Needs a selection" /></StrictMode>
  );
  const { rerender } = render(<Replaced take={0} />);
  act(() => { vi.advanceTimersByTime(before); });
  rerender(<Replaced take={1} />);
  act(() => { vi.advanceTimersByTime(REST_MS + 1); });
  expect(screen.getByRole('tooltip')).toHaveTextContent('Needs a selection');
});

it('closes on Escape, and stays closed as its host renders again', () => {
  vi.useFakeTimers();
  const { rerender } = render(<Row tick={0} />);
  act(() => { vi.advanceTimersByTime(REST_MS); });
  expect(screen.getByRole('tooltip')).toBeInTheDocument();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
  rerender(<Row tick={1} />);
  act(() => { vi.advanceTimersByTime(REST_MS); });
  expect(screen.queryByRole('tooltip')).toBeNull();
});
