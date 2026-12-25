import { describe, expect, it } from 'vitest';
import { firstStop, rovingKey, rowKey, stepStop } from './list';

type Item = { label: string; rule?: boolean };
const items: Item[] = [{ label: 'a', rule: true }, { label: 'b' }, { label: 'c', rule: true }, { label: 'd' }];
const shape = { canStop: (i: Item) => !i.rule };

describe('firstStop', () => {
  it('skips items the highlight cannot land on', () => {
    expect(firstStop(items, shape)).toBe(1);
  });
  it('lands on the first item when every item is a stop', () => {
    expect(firstStop(items)).toBe(0);
  });
  it('is null for a list with no stops', () => {
    expect(firstStop([{ label: 'x', rule: true }], shape)).toBeNull();
    expect(firstStop([])).toBeNull();
  });
});

describe('stepStop', () => {
  it('skips non-stops and wraps by default', () => {
    expect(stepStop(items, 1, 1, shape)).toBe(3);
    expect(stepStop(items, 3, 1, shape)).toBe(1);
    expect(stepStop(items, 1, -1, shape)).toBe(3);
  });
  it('starts from the first or last stop from nothing', () => {
    expect(stepStop(items, null, 1, shape)).toBe(1);
    expect(stepStop(items, null, -1, shape)).toBe(3);
  });
  it('holds at an end without wrap', () => {
    const still = { ...shape, wrap: false };
    expect(stepStop(items, 3, 1, still)).toBe(3);
    expect(stepStop(items, 1, -1, still)).toBe(1);
    expect(stepStop(items, 1, 1, still)).toBe(3);
  });
});

describe('rovingKey', () => {
  it('moves on the vertical arrows, Home and End', () => {
    expect(rovingKey(items, 1, 'ArrowDown', shape)).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 3, 'ArrowUp', shape)).toEqual({ handled: true, at: 1 });
    expect(rovingKey(items, 3, 'Home', shape)).toEqual({ handled: true, at: 1 });
    expect(rovingKey(items, 1, 'End', shape)).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 1, 'ArrowRight', shape)).toEqual({ handled: false });
  });
  it('moves on the horizontal arrows for a horizontal list', () => {
    const row = { ...shape, orientation: 'horizontal' as const };
    expect(rovingKey(items, 1, 'ArrowRight', row)).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 1, 'ArrowLeft', row)).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 1, 'ArrowDown', row)).toEqual({ handled: false });
  });
  it('moves on all four arrows for a list laid out both ways', () => {
    const both = { ...shape, orientation: 'both' as const };
    expect(rovingKey(items, 1, 'ArrowRight', both)).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 1, 'ArrowDown', both)).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 3, 'ArrowLeft', both)).toEqual({ handled: true, at: 1 });
    expect(rovingKey(items, 3, 'ArrowUp', both)).toEqual({ handled: true, at: 1 });
  });
  it('swaps Left and Right right to left, and leaves Up and Down alone', () => {
    const rtl = { orientation: 'both' as const, dir: 'rtl' as const };
    expect(rovingKey(items, 1, 'ArrowLeft', rtl)).toEqual({ handled: true, at: 2 });
    expect(rovingKey(items, 1, 'ArrowRight', rtl)).toEqual({ handled: true, at: 0 });
    expect(rovingKey(items, 1, 'ArrowDown', rtl)).toEqual({ handled: true, at: 2 });
    expect(rovingKey(items, 1, 'ArrowUp', { dir: 'rtl' })).toEqual({ handled: true, at: 0 });
  });
  it('holds at an end without wrap', () => {
    expect(rovingKey(items, 3, 'ArrowDown', { wrap: false })).toEqual({ handled: true, at: 3 });
    expect(rovingKey(items, 0, 'ArrowUp', { wrap: false })).toEqual({ handled: true, at: 0 });
  });
});

describe('rowKey', () => {
  it('types an astral character, one character however many UTF-16 units it takes', () => {
    const fruit = [{ label: '🍎' }, { label: '🍌' }];
    expect(rowKey(fruit, 0, { key: '🍌' }, { typeahead: true })).toEqual({ kind: 'type', held: false });
  });
  it('takes Mod+A on a non-Latin layout, read by the letter its key bears', () => {
    const rows = [{ label: 'a' }, { label: 'b' }];
    expect(rowKey(rows, 0, { key: 'ф', code: 'KeyA', ctrlKey: true }, { selectAll: true })).toEqual({ kind: 'selectAll' });
    expect(rowKey(rows, 0, { key: 'ф', code: 'KeyA', metaKey: true }, { selectAll: true }, false, true)).toEqual({ kind: 'selectAll' });
  });
});

describe('rowKey typing', () => {
  const rows = ['@team', 'alpha', 'new file'];
  const shape = { typeahead: true, activate: true };
  const altGr = (key: string, code: string) => ({ key, code, ctrlKey: true, altKey: true, getModifierState: (m: string) => m === 'AltGraph' });

  it('leaves a modified space mid-search to the chord, as outside a search', () => {
    expect(rowKey(rows, 0, { key: ' ', ctrlKey: true }, shape, true)).toEqual({ kind: 'activate' });
    expect(rowKey(rows, 0, { key: ' ', metaKey: true }, shape, true)).toEqual({ kind: 'activate' });
    expect(rowKey(rows, 0, { key: ' ' }, shape, true)).toEqual({ kind: 'type', held: true });
  });

  it('types a character AltGr makes, and not a plain Ctrl+Alt chord', () => {
    expect(rowKey(rows, 1, altGr('@', 'KeyQ'), shape)).toEqual({ kind: 'type', held: false });
    expect(rowKey(rows, 1, { key: '@', code: 'KeyQ', ctrlKey: true, altKey: true }, shape)).toBeNull();
    // Firefox on Windows reports AltGraph for a plain Ctrl+Alt letter too.
    expect(rowKey(rows, 1, altGr('q', 'KeyQ'), shape)).toBeNull();
  });
});

