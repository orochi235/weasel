import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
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
