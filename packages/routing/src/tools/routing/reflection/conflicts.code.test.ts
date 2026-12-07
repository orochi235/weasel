import { describe, it, expect } from 'vitest';
import { findConflicts } from './conflicts';
import type { Tool } from '../../types';

const tool = (id: string, spec: object) => ({ id, bindings: [{ spec, actionId: id }] }) as unknown as Tool;

describe('findConflicts: a physical key code', () => {
  it('flags a code spec against a key spec typed by that key', () => {
    const c = findConflicts([tool('a', { kind: 'key', key: 'y', code: 'KeyZ' }), tool('b', { kind: 'key', key: 'z' })]);
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b']]);
  });

  it('does not flag a code spec against a key on another physical key', () => {
    expect(findConflicts([tool('a', { kind: 'key', key: 'y', code: 'KeyZ' }), tool('b', { kind: 'key', key: 'x' })])).toEqual([]);
  });

  it('flags Shift and a punctuation code against the shifted character it types', () => {
    const c = findConflicts([
      tool('a', { kind: 'key', key: 'x', code: 'BracketRight', mods: { shift: true } }),
      tool('b', { kind: 'key', key: '}', mods: { shift: true } }),
    ]);
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b']]);
  });

  it('flags a bare punctuation code against the unshifted character it types', () => {
    const c = findConflicts([tool('a', { kind: 'key', key: 'x', code: 'BracketRight' }), tool('b', { kind: 'key', key: ']' })]);
    expect(c.map((x) => x.ownerIds)).toEqual([['a', 'b']]);
  });

  it('does not meet the shifted character without Shift, nor the unshifted one with it', () => {
    expect(findConflicts([tool('a', { kind: 'key', key: 'x', code: 'BracketRight' }), tool('b', { kind: 'key', key: '}' })])).toEqual([]);
    expect(findConflicts([
      tool('a', { kind: 'key', key: 'x', code: 'BracketRight', mods: { shift: true } }),
      tool('b', { kind: 'key', key: ']', mods: { shift: true } }),
    ])).toEqual([]);
  });
});
