import { describe, expect, it } from 'vitest';
import { collectionNamesOf, isDataForkFont, isFontCollection, sfntFromCollection } from '../index';
import { collectionOf, dataFork, tinyFont } from './fontFiles.fixture';

describe('collectionNamesOf', () => {
  it('names each member of a collection in file order', () => {
    const ttc = collectionOf([tinyFont('Probe-Regular'), tinyFont('Probe-Bold')]);
    expect(isFontCollection(ttc)).toBe(true);
    expect(collectionNamesOf(ttc)).toEqual(['Probe-Regular', 'Probe-Bold']);
  });

  it('names each sfnt resource of a .dfont', () => {
    const dfont = dataFork([
      { type: 'sfnt', data: tinyFont('Probe-Regular') },
      { type: 'sfnt', data: tinyFont('Probe-Italic') },
    ]);
    expect(isDataForkFont(dfont)).toBe(true);
    expect(collectionNamesOf(dfont)).toEqual(['Probe-Regular', 'Probe-Italic']);
  });

  it('keeps an unnamed member\'s place, so a name\'s index is its member\'s', () => {
    const unnamed = tinyFont('Probe-Regular');
    new DataView(unnamed.buffer).setUint16(28 + 6 + 6, 4); // nameID 4, the full name, not 6
    const ttc = collectionOf([unnamed, tinyFont('Probe-Bold')]);
    expect(collectionNamesOf(ttc)).toEqual([null, 'Probe-Bold']);
    expect(sfntFromCollection(ttc, 'Probe-Bold').bytes).not.toBeNull();
  });

  it('is empty for a single font', () => {
    expect(collectionNamesOf(tinyFont('Probe-Regular').buffer as ArrayBuffer)).toEqual([]);
  });

  it('cuts the member it names out of a real collection', () => {
    const ttc = collectionOf([tinyFont('Probe-Regular'), tinyFont('Probe-Bold')]);
    const { bytes, matched } = sfntFromCollection(ttc, 'Probe-Bold');
    expect(matched).toBe(true);
    expect(collectionNamesOf(bytes!)).toEqual([]);
    // Past the header, whose binary-search hint is recomputed, the member is the font it was built from.
    expect(Array.from(new Uint8Array(bytes!, 12))).toEqual(Array.from(tinyFont('Probe-Bold').subarray(12)));
  });
});
