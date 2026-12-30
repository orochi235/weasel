import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { KeyCap, KeySequence } from '@weasel-js/ui/components/Keycaps';

afterEach(cleanup);

const spanOf = (root: Element, text: string) => [...root.querySelectorAll('span')].find((e) => e.textContent === text && !e.children.length)!;
const box = (el: Element) => el.getBoundingClientRect();
const sameLine = (a: Element, b: Element) => box(a).top < box(b).bottom && box(b).top < box(a).bottom;

test('a shortcut keeps its leader, arrow, and key in order in right-to-left prose', () => {
  const { container } = render(<p dir="rtl"><KeySequence leader={[{ label: 'Loupe' }]} keys={[{ label: '⌘' }, { label: '2' }]} /></p>);
  const [command, two] = container.querySelectorAll('kbd');
  const lefts = [spanOf(container, 'Loupe'), spanOf(container, '▸'), command!, spanOf(container, '+'), two!].map((e) => box(e).left);
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
});

test('a right-to-left leader label reads in its own direction', () => {
  const { container } = render(<KeySequence leader={[{ label: 'عرض X' }]} keys={[{ label: 'K' }]} />);
  const text = spanOf(container, 'عرض X').firstChild!;
  const at = (i: number) => {
    const range = document.createRange();
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    return range.getBoundingClientRect().left;
  };
  expect(at(4)).toBeLessThan(at(0));
});

test('a key is as wide as its style says, below its kind\'s own padding', () => {
  const { container } = render(<><KeyCap label="Tab" style={{ width: 16 }} /><KeyCap label="⌘" style={{ width: 16 }} /></>);
  expect([...container.querySelectorAll('kbd')].map((k) => k.offsetWidth)).toEqual([16, 16]);
});

test('a separator stays on the line of the key after it, and a leader\'s arrow on the line of its label', () => {
  for (let width = 20; width <= 160; width += 10) {
    const { container, unmount } = render(
      <div style={{ width }}><KeySequence leader={[{ label: 'View' }]} keys={[{ label: 'Ctrl' }, { label: 'Z' }]} /></div>,
    );
    const [, z] = container.querySelectorAll('kbd');
    expect([width, sameLine(spanOf(container, '+'), z!)]).toEqual([width, true]);
    expect([width, sameLine(spanOf(container, 'View'), spanOf(container, '▸'))]).toEqual([width, true]);
    unmount();
  }
});

test('an inline shortcut rests its separators on the baseline of its keys', () => {
  const { container } = render(<p>Press <KeySequence inline leader={[{ label: 'View' }]} keys={[{ label: 'Ctrl' }, { label: 'Z' }]} /> now</p>);
  const [ctrl, z] = container.querySelectorAll('kbd');
  expect(box(z!).top).toBeCloseTo(box(ctrl!).top, 0);
});

test.each(['none', 'key'] as const)('inline wrapped keys align at the bottom with joins=%s', (joins) => {
  const { container } = render(<KeySequence inline joins={joins} keys={[{ label: 'K' }, { label: 'Pg\nUp' }]} />);
  const [single, wrapped] = container.querySelectorAll('kbd');
  expect(box(wrapped!).bottom).toBeCloseTo(box(single!).bottom, 0);
});

test('a crowded flex row preserves key widths unless explicitly allowed to shrink', () => {
  const { container } = render(
    <div style={{ display: 'flex', width: 20 }}>
      <KeyCap label="Space" style={{ width: 80 }} />
      <KeyCap label="K" />
      <KeyCap label="X" style={{ width: 80, flex: '0 1 auto' }} />
    </div>,
  );
  const [space, square, flexible] = container.querySelectorAll('kbd');
  expect(space!.offsetWidth).toBe(80);
  expect(square!.offsetWidth).toBeCloseTo(square!.offsetHeight, 0);
  expect(flexible!.offsetWidth).toBeLessThan(80);
});
