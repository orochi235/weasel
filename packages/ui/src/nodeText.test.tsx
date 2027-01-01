import { expect, it } from 'vitest';
import { nodeRuns, nodeText, opaqueElementIn, reusableNode } from './nodeText';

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

it('reads a generator once, wherever it is read first, and a re-iterable collection afresh', () => {
  function* label() { yield 'Sa'; yield 've'; }
  const gen = label();
  expect(nodeText(reusableNode(gen))).toBe('Save');
  expect(reusableNode(gen)).toBe(reusableNode(gen));
  expect(nodeText(reusableNode(<i>{gen}</i>))).toBe('Save');
  const set = new Set(['a']);
  expect(reusableNode(set)).not.toBe(reusableNode(set));
  set.add('b');
  expect(nodeText(reusableNode(set))).toBe('ab');
});

it('reads no text from a host element its props hide, and still reads aria-hidden text', () => {
  expect(nodeText(<>Save<span hidden> as draft</span></>)).toBe('Save');
  expect(nodeText(<>Save<span style={{ display: 'none' }}> as draft</span></>)).toBe('Save');
  expect(nodeText(<>Save<span aria-hidden> now</span></>)).toBe('Save now');
});

it('finds no component inside a hidden host element, which renders nothing', () => {
  function Label() { return 'Save'; }
  expect(opaqueElementIn(<>Go<span hidden><Label /></span></>)).toBeUndefined();
  expect(opaqueElementIn(<>Go<span><Label /></span></>)).toBe('Label');
});

it('splits a label into the runs a change of font marks, and none where its font never changes', () => {
  expect(nodeRuns(<>Save <b>all</b></>)).toEqual([{ text: 'Save ' }, { text: 'all', weight: ['bolder'] }]);
  expect(nodeRuns(<strong>A<em>b</em></strong>)).toEqual([{ text: 'A', weight: ['bolder'] }, { text: 'b', weight: ['bolder'], italic: true }]);
  expect(nodeRuns(<span style={{ fontWeight: 300 }}>x<b>y</b></span>)).toEqual([{ text: 'x', weight: [300] }, { text: 'y', weight: [300, 'bolder'] }]);
  expect(nodeRuns(<b style={{ fontWeight: 'normal' }}>x</b>)).toEqual([{ text: 'x', weight: [400] }]);
  expect(nodeRuns(<i style={{ fontStyle: 'normal' }}>x</i>)).toBeUndefined();
  expect(nodeRuns(<>Save <span>all</span>{' '}{3}</>)).toBeUndefined();
  expect(nodeRuns(<>Save<b hidden> all</b></>)).toBeUndefined();
});

it.each(['inherit', 'UNSET'] as const)('uses the enclosing font for %s', (keyword) => {
  expect(nodeRuns(<strong style={{ fontWeight: keyword }}><em style={{ fontStyle: keyword }}>Save</em></strong>)).toBeUndefined();
});

it('resets inline font properties to their initial values', () => {
  expect(nodeRuns(<strong><em><span style={{ fontWeight: 'initial', fontStyle: 'initial' }}>Save</span></em></strong>))
    .toEqual([{ text: 'Save', weight: [400] }]);
});
