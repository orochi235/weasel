import { describe, expect, it, vi } from 'vitest';
import { createHistory } from '@weasel-js/history';
import { createSetCurveOp, type SetCurveAdapter } from './setCurveOp';
import type { ControlPoint } from './CurveEditor';

const FROM: ControlPoint[] = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
const TO: ControlPoint[] = [{ x: 0, y: 0 }, { x: 0.5, y: 0.7 }, { x: 1, y: 1 }];

describe('createSetCurveOp', () => {
  it('apply calls adapter.setValue with `to`', () => {
    const setValue = vi.fn();
    const adapter: SetCurveAdapter = { setValue };
    const op = createSetCurveOp({ id: 'c1', from: FROM, to: TO });
    op.apply(adapter);
    expect(setValue).toHaveBeenCalledTimes(1);
    expect(setValue).toHaveBeenCalledWith('c1', TO);
  });

  it('invert produces a mirror op with from/to swapped', () => {
    const setValue = vi.fn();
    const adapter: SetCurveAdapter = { setValue };
    const op = createSetCurveOp({ id: 'c1', from: FROM, to: TO });
    op.invert().apply(adapter);
    expect(setValue).toHaveBeenCalledWith('c1', FROM);
  });

  it('label round-trips through invert', () => {
    const op = createSetCurveOp({ id: 'c1', from: FROM, to: TO, label: 'Edit curve' });
    expect(op.label).toBe('Edit curve');
    expect(op.invert().label).toBe('Edit curve');
  });

  it('coalesceKey round-trips through invert', () => {
    const op = createSetCurveOp({ id: 'c1', from: FROM, to: TO, coalesceKey: 'drag' });
    expect(op.invert().coalesceKey).toBe(op.coalesceKey);
    expect(op.invert().invert().coalesceKey).toBe(op.coalesceKey);
    expect(op.args).toMatchObject({ coalesceKey: 'drag' });
  });

  it('never coalesces edits of two curves sharing a key', () => {
    const a = createSetCurveOp({ id: 'a', from: FROM, to: TO, coalesceKey: 'drag' });
    const b = createSetCurveOp({ id: 'b', from: FROM, to: TO, coalesceKey: 'drag' });
    expect(a.coalesceKey).not.toBe(b.coalesceKey);
    expect(createSetCurveOp({ id: 'a', from: TO, to: FROM, coalesceKey: 'drag' }).coalesceKey).toBe(a.coalesceKey);
  });

  it('has no coalesceKey without one', () => {
    expect(createSetCurveOp({ id: 'a', from: FROM, to: TO }).coalesceKey).toBeUndefined();
  });

  it('keeps edits of two curves apart in a coalescing history', () => {
    const values = new Map<string, readonly ControlPoint[]>([['a', FROM], ['b', FROM]]);
    const adapter: SetCurveAdapter = { setValue: (id, next) => values.set(id, next) };
    const h = createHistory(adapter, { coalesceWindowMs: 10_000, now: () => 0 });
    h.applyOps([createSetCurveOp({ id: 'a', from: FROM, to: TO, coalesceKey: 'drag' })], 'a');
    h.applyOps([createSetCurveOp({ id: 'b', from: FROM, to: TO, coalesceKey: 'drag' })], 'b');
    h.undo();
    expect(values.get('b')).toBe(FROM);
    h.undo();
    expect(values.get('a')).toBe(FROM);
  });

  it('applies an edit that only locks a point', () => {
    const setValue = vi.fn();
    const to: ControlPoint[] = [{ x: 0, y: 0, locked: true }, { x: 1, y: 1 }];
    expect(createSetCurveOp({ id: 'c1', from: FROM, to }).apply({ setValue })).toBeUndefined();
    expect(setValue).toHaveBeenCalledWith('c1', to);
  });

  it('applies an edit that only names a point', () => {
    const setValue = vi.fn();
    const to: ControlPoint[] = [{ x: 0, y: 0, id: 'start' }, { x: 1, y: 1 }];
    expect(createSetCurveOp({ id: 'c1', from: FROM, to }).apply({ setValue })).toBeUndefined();
    expect(setValue).toHaveBeenCalledWith('c1', to);
  });

  it('treats an absent lock and `locked: false` as the same point', () => {
    const setValue = vi.fn();
    const to: ControlPoint[] = [{ x: 0, y: 0, locked: false }, { x: 1, y: 1 }];
    expect(createSetCurveOp({ id: 'c1', from: FROM, to }).apply({ setValue })).toBe(false);
  });

  it('does NOT call adapter.setValue on no-op', () => {
    const setValue = vi.fn();
    const adapter: SetCurveAdapter = { setValue };
    const same: ControlPoint[] = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
    const op = createSetCurveOp({ id: 'c1', from: same, to: same.map((p) => ({ ...p })) });
    const result = op.apply(adapter);
    expect(result).toBe(false);
    expect(setValue).not.toHaveBeenCalled();
  });
});
