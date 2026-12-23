import { describe, expect, it } from 'vitest';
import { foldText, hasTag, matchQuery } from './match';

describe('matchQuery', () => {
  it('finds an entry by any of its text, ignoring case and surrounding space', () => {
    expect(matchQuery('  FLIP ', { text: ['Flip Horizontal'] })).toEqual({ by: 'text' });
    expect(matchQuery('mirror', { text: ['Flip', undefined, 'mirror the selection'] })).toEqual({ by: 'text' });
  });

  it('finds an entry by a tag the way it finds one by its text', () => {
    expect(matchQuery('Bool', { text: ['Union'], tags: ['boolean', 'pathfinder'] })).toEqual({ by: 'tag', tag: 'boolean' });
  });

  it('names text before a tag when both match', () => {
    expect(matchQuery('union', { text: ['Union'], tags: ['union-like'] })).toEqual({ by: 'text' });
  });

  it('case-folds a letter whose capital is two letters', () => {
    expect(matchQuery('STRASSE', { text: ['Straße'] })).toEqual({ by: 'text' });
    expect(matchQuery('straße', { text: ['STRASSE'] })).toEqual({ by: 'text' });
  });

  it('is null when nothing matches', () => {
    expect(matchQuery('zzz', { text: ['Union'], tags: ['boolean'] })).toBeNull();
  });

  it('matches everything on an empty query', () => {
    expect(matchQuery('   ', { text: [] })).toEqual({ by: 'text' });
  });
});

describe('hasTag', () => {
  it('is an exact match', () => {
    expect(hasTag(['boolean'], 'boolean')).toBe(true);
    expect(hasTag(['boolean'], 'bool')).toBe(false);
    expect(hasTag(['boolean'], 'Boolean')).toBe(false);
    expect(hasTag(undefined, 'boolean')).toBe(false);
  });
});

describe('foldText', () => {
  it('uses the same key for canonical spellings and Unicode case variants', () => {
    const differences: string[] = [];
    let cased = '';
    for (let point = 0; point <= 0x10ffff; point++) {
      const char = String.fromCodePoint(point);
      const decomposed = char.normalize('NFD');
      if (char !== decomposed && foldText(char) !== foldText(decomposed)) {
        differences.push(`U+${point.toString(16)} and its decomposition`);
      }
      if (/\p{Cased}/u.test(char)) cased += char;
    }
    for (const char of cased) {
      const point = char.codePointAt(0)!.toString(16);
      const variants = new RegExp(`\\u{${point}}`, 'giu');
      for (const [variant] of cased.matchAll(variants)) {
        if (char !== variant && foldText(char) !== foldText(variant)) differences.push(`U+${point} and ${variant}`);
      }
    }
    expect(differences).toEqual([]);
  }, 30_000);

  it('folds full case expansions and keeps dotless i distinct', () => {
    expect(foldText('ẞßﬁ')).toBe('ssssfi');
    expect(foldText('Iı')).toBe('iı');
  });
});
