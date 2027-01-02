import { expect, test } from 'vitest';
import { paintSelection, selectedIn } from './runTextSelection';

test('preserves the unselected text between disjoint ranges, across lines', () => {
  const node = document.createTextNode('one two three');
  const ranges = [[0, 3], [8, 13]].map(([start, end]) => {
    const range = document.createRange();
    range.setStart(node, start!);
    range.setEnd(node, end!);
    return range;
  });
  const selection = { rangeCount: 2, isCollapsed: false, getRangeAt: (i: number) => ranges[i]! } as Selection;
  const selected = selectedIn(node, selection);
  const lines = ['one two three', 'one two ', 'three'].map((data, i) => ({
    along: document.createElementNS('http://www.w3.org/2000/svg', 'textPath'),
    data, kept: data.length, from: i === 2 ? 8 : 0,
  }));
  paintSelection(lines, selected, 'red');
  expect(lines.map(({ along }) => [...along.children].map((span) => span.textContent))).toEqual([['one', 'three'], ['one'], ['three']]);
  expect(lines.map(({ along }) => along.textContent)).toEqual(lines.map(({ data }) => data));
});
