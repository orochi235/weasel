import { describe, expect, it } from 'vitest';
import { stateOp } from './stateOp';

/** A value held in one place, read and written as `stateOp` sees it. */
function cell<T>(initial: T): { value: T; read: () => T; write: (v: T) => void } {
  const c = { value: initial, read: () => c.value, write: (v: T) => (c.value = v) };
  return c;
}

describe('stateOp', () => {
  it('undoes to the value as it stood, though the live value it was handed is then changed in place', () => {
    const c = cell<number[]>([1]);
    const op = stateOp(c.read(), c.read, c.write);
    c.value.push(2);
    op.invert().apply(null);
    expect(c.value).toEqual([1]);
  });

  it('redoes a change that left the value undefined', () => {
    const c = cell<number | undefined>(4);
    const op = stateOp(c.read(), c.read, c.write);
    c.value = undefined;
    const undo = op.invert();
    undo.apply(null);
    expect(c.value).toBe(4);
    undo.invert().apply(null);
    expect(c.value).toBeUndefined();
  });
});
