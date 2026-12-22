import { expect, it } from 'vitest';
import { nodeText, opaqueElementIn, reusableNode } from './nodeText';

it('reads a bigint child as its digits, as React renders it', () => {
  expect(nodeText(<>{10n} items</>)).toBe('10 items');
});

it('walks any iterable of children, not only an array', () => {
  expect(nodeText(new Set(['a', 'b']))).toBe('ab');
  expect(nodeText(<b>{['x', <i key="y">y</i>]}</b>)).toBe('xy');
});

it('reads nothing from booleans, null, and undefined', () => {
  expect(nodeText([true, false, null, undefined, 'z'])).toBe('z');
});

it('finds a component inside a fragment’s iterable children', () => {
  function Label() { return 'Save'; }
  expect(opaqueElementIn(reusableNode(<>{new Set([<Label key="save" />])}</>))).toBe('Label');
});

it('preserves nested single-use children for repeated reads', () => {
  function* label() { yield 'Save'; }
  const children = reusableNode(<b>{label()}</b>);
  expect(nodeText(children)).toBe('Save');
  expect(nodeText(children)).toBe('Save');
});
