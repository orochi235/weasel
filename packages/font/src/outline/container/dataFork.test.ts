import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { sfntFromCollection } from './sfnt';
import { isDataForkFont, sfntResources } from './dataFork';
import { dataFork, tinyFont } from '../fontFiles.fixture';

const INTER_TTF = resolve(import.meta.dirname, '../../../../../assets/fonts/inter/inter.ttf');


const REGULAR = tinyFont('Face-Regular');
const BOLD = tinyFont('Face-Bold');
const FORK = dataFork([
  { type: 'FOND', data: new Uint8Array([1, 2, 3, 4, 5]) },
  { type: 'sfnt', data: REGULAR },
  { type: 'sfnt', data: BOLD },
]);
/** Where the `sfnt` type's reference list starts. */
function sfntReferences(view: DataView): number {
  const mapOffset = view.getUint32(4);
  const typeList = mapOffset + view.getUint16(mapOffset + 24);
  for (let t = 0; t <= view.getUint16(typeList); t++) {
    const entry = typeList + 2 + t * 8;
    if (String.fromCharCode(...new Uint8Array(view.buffer, entry, 4)) === 'sfnt') return typeList + view.getUint16(entry + 6);
  }
  throw new Error('no sfnt type');
}
const asArray = (b: ArrayBuffer): number[] => Array.from(new Uint8Array(b));

describe('a .dfont\'s sfnt resources', () => {
  it('reads each one out whole, past resources of other types', () => {
    expect(sfntResources(FORK).map(asArray)).toEqual([Array.from(REGULAR), Array.from(BOLD)]);
  });

  it('reads a type whose reference count is stored as 0xffff as holding none, as an empty type list does', () => {
    const fork = FORK.slice(0);
    const view = new DataView(fork);
    const mapOffset = view.getUint32(4);
    const typeList = mapOffset + view.getUint16(mapOffset + 24);
    for (let t = 0; t <= view.getUint16(typeList); t++) {
      const entry = typeList + 2 + t * 8;
      if (String.fromCharCode(...new Uint8Array(fork, entry, 4)) === 'sfnt') view.setUint16(entry + 4, 0xffff);
    }
    expect(sfntResources(fork)).toEqual([]);
  });

  it('reads two resources built from the same payload', () => {
    const resource = { type: 'sfnt', data: REGULAR };
    expect(sfntResources(dataFork([resource, resource])).map(asArray))
      .toEqual([Array.from(REGULAR), Array.from(REGULAR)]);
  });

  it('reads a collection with padding before its resource map', () => {
    const map = new DataView(FORK).getUint32(4);
    const padding = 8;
    const padded = new Uint8Array(FORK.byteLength + padding);
    padded.set(new Uint8Array(FORK, 0, map));
    padded.set(new Uint8Array(FORK, map), map + padding);
    new DataView(padded.buffer).setUint32(4, map + padding);
    expect(sfntFromCollection(padded.buffer, 'Face-Bold').bytes).toEqual(BOLD.slice().buffer);
  });

  it('hands back the first when no face is named', () => {
    const { bytes, matched } = sfntFromCollection(FORK);
    expect(asArray(bytes!)).toEqual(Array.from(REGULAR));
    expect(matched).toBe(true);
  });

  it('selects the one whose PostScript name matches', () => {
    const { bytes, matched } = sfntFromCollection(FORK, 'Face-Bold');
    expect(asArray(bytes!)).toEqual(Array.from(BOLD));
    expect(matched).toBe(true);
  });

  it('cuts out no member, and says so, when none matches', () => {
    const { bytes, matched } = sfntFromCollection(FORK, 'Face-Italic');
    expect(bytes).toBeNull();
    expect(matched).toBe(false);
  });

  it('refuses a fork with no sfnt resource, by name', () => {
    const fork = dataFork([{ type: 'FOND', data: new Uint8Array(4) }]);
    expect(() => sfntFromCollection(fork)).toThrow(/\.dfont.*no sfnt/);
  });

  it('refuses a resource that runs past its data segment', () => {
    const fork = dataFork([{ type: 'sfnt', data: REGULAR }]);
    new DataView(fork).setUint32(256, REGULAR.length + 4096);
    expect(() => sfntFromCollection(fork)).toThrow(/\.dfont.*truncated/);
  });

  it.each([['its type-list pointer', 24], ['its type list', 28]])('refuses a map cut short of %s, rather than reading it as holding none', (_what, length) => {
    const fork = FORK.slice(0, new DataView(FORK).getUint32(4) + length);
    new DataView(fork).setUint32(12, length);
    expect(isDataForkFont(fork)).toBe(true);
    expect(() => sfntFromCollection(fork)).toThrow(/\.dfont.*truncated/);
  });

  it('reads a map whose type list is empty as holding none', () => {
    const fork = FORK.slice(0);
    const view = new DataView(fork);
    view.setUint16(view.getUint32(4) + 28, 0xffff);
    expect(sfntResources(fork)).toEqual([]);
  });

  it('refuses two references to one resource, rather than copying it once for each', () => {
    const fork = FORK.slice(0);
    const view = new DataView(fork);
    const refs = sfntReferences(view);
    view.setUint32(refs + 12 + 4, view.getUint32(refs + 4));
    expect(() => sfntResources(fork)).toThrow(/\.dfont.*damaged.*overlap/);
  });

  it('refuses a resource whose length word overlaps another resource', () => {
    const fork = FORK.slice(0);
    const view = new DataView(fork);
    const refs = sfntReferences(view);
    const second = view.getUint32(refs + 16) & 0xffffff;
    view.setUint32(refs + 16, second - 4);
    view.setUint32(view.getUint32(0) + second - 4, BOLD.length);
    expect(() => sfntResources(fork)).toThrow(/overlap/);
  });

  it('refuses a type list that names the sfnt references twice', () => {
    const fork = FORK.slice(0);
    const view = new DataView(fork);
    const mapOffset = view.getUint32(4);
    const typeList = mapOffset + view.getUint16(mapOffset + 24);
    // FORK's types are FOND, then sfnt: point the FOND entry at sfnt's references, under sfnt's tag.
    view.setUint32(typeList + 2, view.getUint32(typeList + 2 + 8));
    view.setUint32(typeList + 2 + 4, view.getUint32(typeList + 2 + 8 + 4));
    expect(() => sfntResources(fork)).toThrow(/\.dfont.*damaged.*overlap/);
  });

  it.skipIf(!existsSync(INTER_TTF))('returns a real font byte for byte', () => {
    const inter = new Uint8Array(readFileSync(INTER_TTF));
    const { bytes, matched } = sfntFromCollection(dataFork([{ type: 'sfnt', data: inter }]), 'Inter-Regular');
    expect(matched).toBe(true);
    expect(new Uint8Array(bytes!)).toEqual(inter);
  });
});
