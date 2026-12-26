import { describe, expect, it } from 'vitest';
import type { Paint } from './paint';
import { solid } from './paintDefaults';
import { paintsEqual } from './paintsEqual';

const LINEAR: Paint = {
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
  stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
};

describe('paintsEqual', () => {
  it('reads a solid paint as it draws: kind, opacity, and a color alpha left out or written', () => {
    const same: Paint[] = [
      { color: '#ff0000' }, { kind: 'solid', color: '#ff0000', opacity: 1 }, { color: '#FF0000FF' }, { color: 'red' },
      { color: 'rgb(255 0 0)' }, solid('#ff0000ff'),
    ];
    for (const a of same) for (const b of same) expect(paintsEqual(a, b), `${JSON.stringify(a)} ${JSON.stringify(b)}`).toBe(true);
  });

  it('folds a color alpha into opacity', () => {
    expect(paintsEqual({ color: '#ff000080' }, solid('#ff000080'))).toBe(true);
    expect(paintsEqual({ color: '#ff000080' }, { color: '#ff0000', opacity: 128 / 255 })).toBe(true);
    expect(paintsEqual({ color: '#ff0000', opacity: 0.5 }, { color: '#ff0000' })).toBe(false);
  });

  it('tells colors apart, and a solid from a tile of the same color', () => {
    expect(paintsEqual({ color: '#ff0000' }, { color: '#ff0001' })).toBe(false);
    expect(paintsEqual({ color: '#ff0000' }, { kind: 'hatch', color: '#ff0000' })).toBe(false);
  });

  it('compares a color it cannot read as written', () => {
    expect(paintsEqual({ color: 'var(--a)' }, { kind: 'solid', color: 'var(--a)', opacity: 1 })).toBe(true);
    expect(paintsEqual({ color: 'var(--a)' }, { color: 'var(--b)' })).toBe(false);
  });

  it('compares other kinds field by field, opacity defaulted', () => {
    expect(paintsEqual(LINEAR, { ...LINEAR, opacity: 1 })).toBe(true);
    expect(paintsEqual(LINEAR, { ...LINEAR, opacity: 0.5 })).toBe(false);
    expect(paintsEqual(LINEAR, { ...LINEAR, to: { x: 2, y: 0 } })).toBe(false);
  });

  it('equals no paint only to no paint', () => {
    expect(paintsEqual(null, undefined)).toBe(true);
    expect(paintsEqual(null, { color: '#000' })).toBe(false);
    expect(paintsEqual({ color: '#000' }, undefined)).toBe(false);
  });
});
