import { describe, expect, it } from 'vitest';
import { keyStep } from './keys';
import type { MenuEntry } from './entries';

const run = () => {};
const root: MenuEntry[] = [
  { kind: 'item', key: 'cut', label: 'Cut', run },
  { kind: 'separator', key: 's1' },
  { kind: 'item', key: 'copy', label: 'Copy', run, disabled: true },
  { kind: 'submenu', key: 'arr', label: 'Arrange', entries: [
    { kind: 'item', key: 'fwd', label: 'Forward', run },
    { kind: 'item', key: 'back', label: 'Backward', run },
  ] },
];

describe('keyStep', () => {
  it('ArrowDown from nothing lands on the first row', () => {
    expect(keyStep(root, [null], 'ArrowDown').stack).toEqual([0]);
  });
  it('ArrowDown skips separators but not disabled rows', () => {
    expect(keyStep(root, [0], 'ArrowDown').stack).toEqual([2]);
  });
  it('ArrowDown wraps', () => {
    expect(keyStep(root, [3], 'ArrowDown').stack).toEqual([0]);
  });
  it('ArrowUp from nothing lands on the last row', () => {
    expect(keyStep(root, [null], 'ArrowUp').stack).toEqual([3]);
  });
  it('hands back the same stack when the highlight does not move', () => {
    const stack = [0];
    expect(keyStep(root, stack, 'Home').stack).toBe(stack);
  });
  it('Home and End', () => {
    expect(keyStep(root, [2], 'Home').stack).toEqual([0]);
    expect(keyStep(root, [0], 'End').stack).toEqual([3]);
  });
  it('ArrowRight on a submenu opens it on its first row', () => {
    expect(keyStep(root, [3], 'ArrowRight').stack).toEqual([3, 0]);
  });
  it('ArrowRight on an item is an edge to the right and changes nothing', () => {
    const r = keyStep(root, [0], 'ArrowRight');
    expect(r).toMatchObject({ stack: [0], handled: true, effect: { kind: 'edge', dir: 1 } });
  });
  it('ArrowLeft at the first level is an edge to the left and changes nothing', () => {
    const r = keyStep(root, [0], 'ArrowLeft');
    expect(r).toMatchObject({ stack: [0], handled: true, effect: { kind: 'edge', dir: -1 } });
  });
  it('ArrowRight on a submenu opens it and is no edge', () => {
    expect(keyStep(root, [3], 'ArrowRight').effect).toEqual({ kind: 'none' });
  });
  it('ArrowLeft at a deeper level closes the level and is no edge', () => {
    expect(keyStep(root, [3, 0], 'ArrowLeft').effect).toEqual({ kind: 'none' });
  });
  it('under rtl, ArrowLeft opens a submenu and ArrowRight closes it', () => {
    expect(keyStep(root, [3], 'ArrowLeft', 'rtl').stack).toEqual([3, 0]);
    expect(keyStep(root, [3, 1], 'ArrowRight', 'rtl').stack).toEqual([3]);
  });
  it('under rtl, the edges run forward on ArrowLeft and back on ArrowRight', () => {
    expect(keyStep(root, [0], 'ArrowLeft', 'rtl').effect).toEqual({ kind: 'edge', dir: 1 });
    expect(keyStep(root, [0], 'ArrowRight', 'rtl').effect).toEqual({ kind: 'edge', dir: -1 });
  });
  it('ArrowLeft closes a submenu level and not the root', () => {
    expect(keyStep(root, [3, 1], 'ArrowLeft').stack).toEqual([3]);
    expect(keyStep(root, [3], 'ArrowLeft').stack).toEqual([3]);
  });
  it('Enter on an enabled item chooses it', () => {
    expect(keyStep(root, [3, 1], 'Enter').effect).toEqual({ kind: 'choose', level: 1, index: 1 });
  });
  it('Enter on a disabled item does nothing', () => {
    expect(keyStep(root, [2], 'Enter').effect).toEqual({ kind: 'none' });
  });
  it('Space on a submenu opens it', () => {
    expect(keyStep(root, [3], ' ').stack).toEqual([3, 0]);
  });
  it('Escape closes one level, then the menu', () => {
    expect(keyStep(root, [3, 0], 'Escape').stack).toEqual([3]);
    expect(keyStep(root, [3], 'Escape').effect).toEqual({ kind: 'close' });
  });
  it('Tab closes the menu', () => {
    expect(keyStep(root, [0], 'Tab').effect).toEqual({ kind: 'close' });
  });
  it('leaves other keys unhandled', () => {
    expect(keyStep(root, [0], 'x').handled).toBe(false);
  });
});

describe('keyStep on a value row', () => {
  const values: MenuEntry[] = [
    { kind: 'number', key: 'zoom', label: 'Zoom', value: 8, set: () => {} },
    { kind: 'text', key: 'name', label: 'Name', value: 'a', set: () => {} },
    { kind: 'color', key: 'fill', label: 'Fill', value: '#336699', set: () => {} },
    { kind: 'text', key: 'off', label: 'Off', value: 'a', disabled: true, set: () => {} },
    { kind: 'color', key: 'ro', label: 'Read-only', value: '#336699' },
  ];
  it('Enter or Space on an enabled number or text row, or a color row with a set, asks the host to edit it', () => {
    for (const index of [0, 1, 2]) {
      for (const key of ['Enter', ' ']) expect(keyStep(values, [index], key).effect).toEqual({ kind: 'edit', level: 0, index });
    }
  });
  it('Enter on a disabled one, or a read-only color row, does nothing', () => {
    expect(keyStep(values, [3], 'Enter')).toMatchObject({ effect: { kind: 'none' }, handled: true });
    expect(keyStep(values, [4], ' ')).toMatchObject({ effect: { kind: 'none' }, handled: true });
  });
});
