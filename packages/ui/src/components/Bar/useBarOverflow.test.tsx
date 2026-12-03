import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BAR_ITEM, useBarOverflow } from './useBarOverflow';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A bar holding `keys`, of which only `drawn` are on its line to be measured. */
function Line({ keys, drawn, vertical = false }: { keys: string[]; drawn: string[]; vertical?: boolean }) {
  const { bar, natural } = useBarOverflow(true, keys, vertical);
  return (
    <div ref={bar} data-testid="bar" data-natural={natural ?? 'unknown'}>
      {drawn.map((key) => <span key={key} {...{ [BAR_ITEM]: key }}>{key}</span>)}
    </div>
  );
}

it('forgets the size of an item that leaves, so one coming back off the line is measured afresh', () => {
  const { rerender } = render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).not.toBe('unknown');
  rerender(<Line keys={['a']} drawn={['a']} />);
  rerender(<Line keys={['a', 'b']} drawn={['a']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('unknown');
});

it('forgets the lengths it measured along one axis when the bar turns to the other', () => {
  // Every item is 180 wide and 20 tall.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 180, height: 20 } as DOMRect);
  const { rerender } = render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('360');
  rerender(<Line keys={['a', 'b']} drawn={['a']} vertical />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('unknown');
});
