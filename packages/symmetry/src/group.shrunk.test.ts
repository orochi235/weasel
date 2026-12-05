import { describe, expect, it } from 'vitest';
import { DEFAULT_SYMMETRY, symmetryTransforms } from './kinds';
import { symmetryGroupSpec, symmetrySpecOf } from './group';

const c = { x: 0, y: 0 };
const fromFile = (text: string) => symmetrySpecOf(JSON.parse(text));

describe("a group's data, shrunk", () => {
  it('reads a kind named for an Object.prototype member as the default, where drawing it threw a TypeError', () => {
    expect(fromFile('{"symmetry":{"kind":"toString"}}').kind).toBe(DEFAULT_SYMMETRY.kind);
    expect(fromFile('{"symmetry":{"kind":"__proto__"}}').kind).toBe(DEFAULT_SYMMETRY.kind);
    expect(() => symmetryTransforms(fromFile('{"symmetry":{"kind":"toString"}}'), c)).not.toThrow();
  });

  it("reads a cell that is not a wallpaper cell as none, where `wallpaper` recursed until the stack ran out", () => {
    for (const cell of ['wallpaper', 'repeat', 'toString', null]) {
      const s = symmetrySpecOf({ symmetry: { kind: 'wallpaper', cell } });
      expect(s.cell).toBe('none');
      expect(() => symmetryTransforms(s, c)).not.toThrow();
    }
  });

  it('reads an extent of null as the default box, where the lattice threw on it', () => {
    expect(symmetrySpecOf({ symmetry: { kind: 'wallpaper', extent: null } }).extent).toEqual(DEFAULT_SYMMETRY.extent);
  });

  it('reads a field of the wrong type as its default', () => {
    const s = symmetrySpecOf({ symmetry: { count: '6', glide: 1, spacing: null, glideRows: 'yes' } });
    expect(s).toEqual(DEFAULT_SYMMETRY);
  });
});

describe('the default spec', () => {
  it('hands each read spec and each new group an extent of its own, and cannot itself be changed', () => {
    const read = symmetrySpecOf({});
    expect(read.extent).not.toBe(DEFAULT_SYMMETRY.extent);
    read.extent.width = 900;
    const made = symmetryGroupSpec({ layer: 'main', center: { x: 0, y: 0 } }).data.symmetry;
    expect(made.extent).not.toBe(DEFAULT_SYMMETRY.extent);
    expect(symmetrySpecOf({ symmetry: { kind: 'repeat' } }).extent).not.toBe(DEFAULT_SYMMETRY.extent);
    expect(DEFAULT_SYMMETRY.extent.width).toBe(720);
    expect(Object.isFrozen(DEFAULT_SYMMETRY.extent)).toBe(true);
  });
});
