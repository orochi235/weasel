import { compact } from '@weasel-js/quantity';
import { describe, expect, it } from 'vitest';
import { f } from './builder';
import { fieldSweep } from './fieldSweep';

const walk = <V>(s: { walk(): Iterable<V> }): V[] => [...s.walk()];

describe('fieldSweep', () => {
  it('walks a number over its range by its step, labeled with its suffix', () => {
    const s = fieldSweep(f.number(4).range(0, 8).step(2).suffix('px'));
    expect(walk(s)).toEqual([0, 2, 4, 6, 8]);
    expect(s.label(6)).toBe('6 px');
  });

  it('labels a number through its display, as its control reads it', () => {
    const s = fieldSweep(
      f
        .number(0)
        .range(0, 4e6)
        .step(2e6)
        .display(compact({ places: 2 })),
    );
    expect(s.label(2e6)).toBe('2.00M');
  });

  it('walks a number’s stops where it has them', () => {
    expect(walk(fieldSweep(f.number(1).range(0, 100).stops([1, 10, 100])))).toEqual([1, 10, 100]);
  });

  it('keeps a number’s own stops or step over the step or count given here', () => {
    const stops = f.number(1).range(0, 100).stops([1, 10, 100]);
    expect(walk(fieldSweep(stops, { count: 3 }))).toEqual([1, 10, 100]);
    expect(walk(fieldSweep(f.number(0).range(0, 100).step(20), { count: 3 }))).toEqual([
      0, 20, 40, 60, 80, 100,
    ]);
  });

  it('walks only the stops its slider reaches, and its step where none is in range', () => {
    expect(walk(fieldSweep(f.number(0).range(0, 10).stops([0, 5, 20])))).toEqual([0, 5]);
    expect(walk(fieldSweep(f.number(0).range(0, 10).step(5).stops([])))).toEqual([0, 5, 10]);
  });

  it('walks the infinity its slider stops at past an endless end, under its word', () => {
    const s = fieldSweep(f.number(0).range(0, 10).step(5).endless('never'));
    expect(walk(s)).toEqual([0, 5, 10, Infinity]);
    expect(s.label(Infinity)).toBe('never');
    expect(walk(fieldSweep(f.number(0).range(0, 2).step(1).endless(undefined, 'both')))).toEqual([
      -Infinity,
      0,
      1,
      2,
      Infinity,
    ]);
    expect(walk(fieldSweep(f.number(1).range(0, 100).stops([1, 10]).endless('off', 'min')))).toEqual([
      -Infinity,
      1,
      10,
    ]);
  });

  it('takes a step or count for a number that declares neither', () => {
    const node = f.number(0).range(0, 1);
    expect(walk(fieldSweep(node, { count: 3 }))).toEqual([0, 0.5, 1]);
    expect(() => fieldSweep(node)).toThrow(RangeError);
    expect(() => fieldSweep(f.number(0).step(1))).toThrow(RangeError);
  });

  it('walks an enum’s options under their labels, and a boolean off then on', () => {
    const e = fieldSweep(
      f.enum('a', [
        { value: 'a', label: 'Alpha' },
        { value: 'b', label: 'Beta' },
      ]),
    );
    expect(walk(e)).toEqual(['a', 'b']);
    expect(e.label('b')).toBe('Beta');
    expect(walk(fieldSweep(f.boolean(true)))).toEqual([false, true]);
  });

  it('skips an enum’s disabled options, which its control never offers', () => {
    const e = fieldSweep(
      f.enum('a', [
        { value: 'a', label: 'A' },
        { value: 'x', label: 'X', disabled: true },
        { value: 'b', label: 'B' },
      ]),
    );
    expect(walk(e)).toEqual(['a', 'b']);
  });

  it('refuses a kind with no values to walk', () => {
    expect(() => fieldSweep(f.string('x'))).toThrow(TypeError);
  });
});
