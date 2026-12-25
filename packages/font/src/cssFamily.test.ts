import { describe, expect, it } from 'vitest';
import { caselessFamily, cssFamilyName, familyNamesOf, fontFamilies, isGenericFamily } from './cssFamily';

describe('cssFamilyName', () => {
  it('leaves generic keywords bare, in any case', () => {
    expect(cssFamilyName('sans-serif')).toBe('sans-serif');
    expect(cssFamilyName('ui-monospace')).toBe('ui-monospace');
    expect(cssFamilyName('Serif')).toBe('Serif');
  });

  it('quotes a named family', () => {
    expect(cssFamilyName('Inter')).toBe('"Inter"');
    expect(cssFamilyName('Font 3D')).toBe('"Font 3D"');
  });

  it('quotes a name holding a quote that does not open it', () => {
    expect(cssFamilyName("Hoefler's Text")).toBe('"Hoefler\'s Text"');
    expect(cssFamilyName('a "quoted" face')).toBe('"a \\"quoted\\" face"');
  });

  it('passes a family list or an already-quoted name through', () => {
    expect(cssFamilyName('system-ui, sans-serif')).toBe('system-ui, sans-serif');
    expect(cssFamilyName('"Comic Sans MS"')).toBe('"Comic Sans MS"');
  });
});

describe('caselessFamily', () => {
  it.each([['Arial', 'ARIAL'], ['Straße', 'STRASSE'], ['STRAẞE', 'strasse'], ['Λόγος', 'ΛΌΓΟΣ'], ['Λόγοσ', 'Λόγος']])(
    'folds %s and %s alike', (a, b) => { expect(caselessFamily(a)).toBe(caselessFamily(b)); });

  it('keeps the dotless ı apart from i', () => {
    expect(caselessFamily('Işık')).not.toBe(caselessFamily('Işik'));
  });
});

describe('isGenericFamily', () => {
  it('answers for a generic keyword in any case and spacing, and no named family', () => {
    expect(['sans-serif', ' System-UI ', 'ui-sans-serif'].map(isGenericFamily)).toEqual([true, true, true]);
    expect(['Inter', 'sans serif', '"sans-serif"'].map(isGenericFamily)).toEqual([false, false, false]);
  });
});

describe('fontFamilies', () => {
  it('splits a list into its names, unquoted', () => {
    expect(fontFamilies("Oswald, 'Arial Narrow', sans-serif")).toEqual(['Oswald', 'Arial Narrow', 'sans-serif']);
  });

  it('keeps a comma inside quotes, an escape or a function', () => {
    expect(fontFamilies('"A, B", serif')).toEqual(['A, B', 'serif']);
    expect(fontFamilies('A\\, B, serif')).toEqual(['A, B', 'serif']);
    expect(fontFamilies('var(--x, Oswald), serif')).toEqual(['var(--x, Oswald)', 'serif']);
  });

  it('resolves escapes, in quotes and out', () => {
    expect(fontFamilies('"Foo\\"s Sans", \'O\\\'Neil\'')).toEqual(['Foo"s Sans', "O'Neil"]);
    expect(fontFamilies('"\\41 B", Foo\\ Bar')).toEqual(['AB', 'Foo Bar']);
  });

  it('reads an unquoted name\'s whitespace as one space and drops empty entries', () => {
    expect(fontFamilies('  Helvetica   Neue ,, serif ,')).toEqual(['Helvetica Neue', 'serif']);
    expect(fontFamilies('')).toEqual([]);
  });
});

describe('fontFamilies, as CSS tokenizes a list', () => {
  it('drops comments outside strings and keeps them inside', () => {
    expect(fontFamilies('Inter /* primary */, sans-serif')).toEqual(['Inter', 'sans-serif']);
    expect(fontFamilies('"A /* b */", serif')).toEqual(['A /* b */', 'serif']);
  });

  it('keeps an escaped space beside a separating one', () => {
    expect(fontFamilies('Acme\\  Sans')).toEqual(['Acme  Sans']);
  });

  it('lets a hex escape take one space and keeps the next as the separator', () => {
    expect(fontFamilies('A\\26  B, serif')).toEqual(['A& B', 'serif']);
  });

  it('keeps a no-break space inside a name', () => {
    expect(fontFamilies('A\u00a0B, serif')).toEqual(['A\u00a0B', 'serif']);
  });
});

describe('familyNamesOf', () => {
  it('reads a bare string as one name, as written', () => {
    expect(familyNamesOf("Hoefler's Text")).toEqual(["Hoefler's Text"]);
    expect(familyNamesOf('Studio  Sans')).toEqual(['Studio  Sans']);
    expect(familyNamesOf('My\\ Font')).toEqual(['My\\ Font']);
    expect(familyNamesOf(' sans-serif ')).toEqual(['sans-serif']);
  });

  it('reads a list, or a quoted name, as CSS', () => {
    expect(familyNamesOf('"Inter", sans-serif')).toEqual(['Inter', 'sans-serif']);
    expect(familyNamesOf('My\\ Font, serif')).toEqual(['My Font', 'serif']);
    expect(familyNamesOf('"A\\26 B"')).toEqual(['A&B']);
  });

  it('agrees with the name cssFamilyName writes', () => {
    for (const family of ["Hoefler's Text", 'Studio  Sans', 'My\\ Font, serif', '"Inter", sans-serif', 'serif']) {
      expect(fontFamilies(cssFamilyName(family))).toEqual(familyNamesOf(family));
    }
  });
});
