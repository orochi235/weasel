import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { KeyCap, KeySequence } from '@weasel-js/ui/components/Keycaps';

afterEach(cleanup);

const spanOf = (root: Element, text: string) => [...root.querySelectorAll('span')].find((e) => e.textContent === text && !e.children.length)!;
const box = (el: Element) => el.getBoundingClientRect();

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
