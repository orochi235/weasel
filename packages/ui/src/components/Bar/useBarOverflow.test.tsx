import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BAR_ITEM } from './barMarks';
import { useBarOverflow } from './useBarOverflow';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A bar holding `keys`, of which only `drawn` are on its line to be measured. */
function Line({ keys, drawn, vertical = false, footer = false }: { keys: string[]; drawn: string[]; vertical?: boolean; footer?: boolean }) {
  const { bar, natural } = useBarOverflow(true, keys.map((key) => ({ key })), vertical);
  const Root = footer ? 'footer' : 'div';
  return (
    <Root ref={bar} data-testid="bar" data-natural={natural ?? 'unknown'}>
      {drawn.map((key) => <span key={key} {...{ [BAR_ITEM]: key }}>{key}</span>)}
    </Root>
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

it('measures the element that replaces its root, not the one that left', () => {
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 30, height: 20 } as DOMRect);
  const { rerender } = render(<Line keys={['a']} drawn={['a']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('30');
  rect.mockReturnValue({ width: 50, height: 20 } as DOMRect);
  rerender(<Line keys={['a']} drawn={['a']} footer />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('50');
});

it("measures its items in its own untransformed frame, under an ancestor scaled 2x", () => {
  const isBar = (el: Element) => el.getAttribute('data-testid') === 'bar';
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function box(this: Element) {
    return { width: isBar(this) ? 200 : 80, height: isBar(this) ? 40 : 40 } as DOMRect;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function width(this: HTMLElement) {
    return isBar(this) ? 100 : 40;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => 20);
  render(<Line keys={['a', 'b']} drawn={['a', 'b']} />);
  expect(screen.getByTestId('bar').dataset.natural).toBe('80');
});
