import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BAR_ITEM } from '../reorder/barMarks';
import { stubLayout } from '../layoutStub.fixtures';
import { useBarOverflow } from './useBarOverflow';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A bar holding `keys`, of which only `drawn` are on its line to be measured. */
function Line({ keys, drawn, vertical = false, footer = false, lead = false }: { keys: string[]; drawn: string[]; vertical?: boolean; footer?: boolean; lead?: boolean }) {
  const { bar, natural } = useBarOverflow(true, keys.map((key) => ({ key })), vertical, lead);
  const Root = footer ? 'footer' : 'div';
  return (
    <Root ref={bar} data-testid="bar" data-natural={natural ?? 'unknown'}>
      {drawn.map((key) => <span key={key} {...{ [BAR_ITEM]: key }}>{key}</span>)}
    </Root>
  );
}

it('forgets the size of an item that leaves, so one coming back off the line is measured afresh', () => {
  stubLayout(() => ({ width: 30, height: 20 }));
  const { rerender } = render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).not.toBe('unknown');
  rerender(<Line keys={['a']} drawn={['a']} />);
  rerender(<Line keys={['a', 'b']} drawn={['a']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('unknown');
});

it('forgets the lengths it measured along one axis when the bar turns to the other', () => {
  // Every item is 180 wide and 20 tall.
  stubLayout(() => ({ width: 180, height: 20 }));
  const { rerender } = render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('360');
  rerender(<Line keys={['a', 'b']} drawn={['a']} vertical />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('unknown');
});

it('measures the element that replaces its root, not the one that left', () => {
  let width = 30;
  stubLayout(() => ({ width, height: 20 }));
  const { rerender } = render(<Line keys={['a']} drawn={['a']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('30');
  width = 50;
  rerender(<Line keys={['a']} drawn={['a']} footer />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('50');
});

it.each([
  ['scaled 2x', (w: number, h: number) => ({ left: 0, top: 0, width: w * 2, height: h * 2 })],
  ['turned a quarter', (w: number, h: number) => ({ left: 0, top: 0, width: h, height: w })],
])('measures its items by their layout lengths under an ancestor %s', (_, shown) => {
  const isBar = (el: Element) => el.getAttribute('data-testid') === 'bar';
  stubLayout((el) => {
    const [width, height] = isBar(el) ? [100, 20] : [40, 20];
    return { width, height, shown: shown(width, height) };
  });
  render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('80');
});

it('keeps what it measured while the bar has no layout box, rather than reading every length as 0', () => {
  let hidden = false;
  stubLayout(() => (hidden ? null : { width: 180, height: 20 }));
  const { rerender } = render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('360');
  hidden = true;
  // A lead joining measures the line again.
  rerender(<Line keys={['a', 'b']} drawn={['a', 'b']} lead />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('360');
});
