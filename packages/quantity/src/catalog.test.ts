import { describe, expect, it } from 'vitest';
import { catalogUnit, catalogUnits, registerUnit, unitRegistry, unitSpellings, unitSymbol } from './catalog';
import { CSS_LENGTH_UNITS } from './cssUnits';
import { speakUnit, unit } from './kinds/measure';
import { parseNumber } from './localized';
import { parseAs, present } from './present';

describe('unit catalog lookup', () => {
  it('finds a unit by its name, its symbol, its compact form, or an alias', () => {
    for (const text of ['inch', 'in', '″', '"', '”']) expect(catalogUnit(text)?.name).toBe('inch');
    expect(catalogUnit('deg')?.name).toBe('degree');
    expect(catalogUnit('°')?.name).toBe('degree');
  });

  it('names the CSS unit of every absolute length CSS has', () => {
    for (const text of Object.keys(CSS_LENGTH_UNITS)) expect(catalogUnit(text)?.css?.toLowerCase(), text).toBe(text);
  });

  it('tells case apart', () => {
    expect(catalogUnit('m')?.name).toBe('meter');
    expect(catalogUnit('M')).toBeUndefined();
  });

  it('knows nothing of text no unit is written as', () => {
    expect(catalogUnit('furlong')).toBeUndefined();
    expect(catalogUnit('constructor')).toBeUndefined();
  });
});

describe('unitSymbol', () => {
  it('writes a name or a symbol alias as the symbol', () => {
    expect(unitSymbol('inch').text).toBe('in');
    expect(unitSymbol('deg').text).toBe('°');
  });

  it('gives the compact form when asked, and the symbol for a unit with none', () => {
    expect(unitSymbol('in', { compact: true }).text).toBe('″');
    expect(unitSymbol('ft', { compact: true }).text).toBe('′');
    expect(unitSymbol('mm', { compact: true }).text).toBe('mm');
  });

  it('keeps the compact form for its own text and its aliases', () => {
    expect(unitSymbol('″').text).toBe('″');
    expect(unitSymbol('"').text).toBe('″');
    expect(unitSymbol("'").text).toBe('′');
  });

  it('says which forms attach to the number', () => {
    expect(unitSymbol('°').attaches).toBe(true);
    expect(unitSymbol('%').attaches).toBe(true);
    expect(unitSymbol('in', { compact: true }).attaches).toBe(true);
    expect(unitSymbol('in').attaches).toBe(false);
    expect(unitSymbol('px').attaches).toBe(false);
  });

  it('raises only a glyph that sits on the baseline', () => {
    expect(unitSymbol('%').raised).toBe(true);
    expect(unitSymbol('deg').raised).toBe(false);
    expect(unitSymbol('in', { compact: true }).raised).toBe(false);
  });

  it('writes unknown text as given, unattached', () => {
    expect(unitSymbol('nodes')).toEqual({ text: 'nodes', attaches: false, raised: false, aliases: [] });
  });
});

describe('spellings', () => {
  it('lists every form and alias, the name aside', () => {
    expect(unitSpellings('in')).toEqual(['in', '″', '"', '”']);
    expect(unitSpellings('nodes')).toEqual(['nodes']);
  });

  it('reads any spelling where a table accepts one', () => {
    expect(parseNumber('3°', { deg: 1 })).toBe(3);
    expect(parseNumber('2″', { in: 1, ft: 12 })).toBe(2);
    expect(parseNumber('5’ 3”', { in: 1, ft: 12 })).toBe(63);
  });
});

describe('speech', () => {
  it('speaks through Intl where the unit has an Intl name', () => {
    expect(speakUnit(2, '″', 'en-US')).toBe('2 inches');
    expect(speakUnit(1, 'deg', 'en-US')).toBe('1 degree');
  });

  it('speaks its own names where Intl has none, and its symbol where it has neither', () => {
    expect(speakUnit(1, 'px', 'en-US')).toBe('1 pixel');
    expect(speakUnit(2, 'rad', 'en-US')).toBe('2 radians');
    expect(speakUnit(2, 'em', 'en-US')).toBe('2 em');
  });

  it('picks the plural by the number as it reads', () => {
    expect(speakUnit(1.001, 'px', 'en-US')).toBe('1 pixel');
  });
});

describe('registerUnit', () => {
  it('reflects the catalog by every spelling, reporting the built-in a registered unit shadows', () => {
    expect(unitRegistry.get('°')?.name).toBe('degree');
    expect(unitRegistry.entries().find((e) => e.key === 'inch')?.source).toBe('kit');
    const release = registerUnit({ name: 'degree', symbol: { text: 'deg', aliases: ['°'] } });
    try {
      const entry = unitRegistry.entries().find((e) => e.key === '°')!;
      expect(entry.source).toBeUndefined();
      expect(entry.shadowed.map((s) => [s.value.name, s.source])).toEqual([['degree', 'kit']]);
    } finally {
      release();
    }
    expect(unitRegistry.entries().find((e) => e.key === '°')?.shadowed).toEqual([]);
  });

  it('adds a unit every display and table reads, and takes it back out', () => {
    const release = registerUnit({ name: 'furlong', symbol: 'fur', compact: { text: 'ƒ', attaches: true }, spoken: ['furlong', 'furlongs'] });
    try {
      expect(catalogUnit('furlong')?.symbol.text).toBe('fur');
      expect(present(2, unit('furlong', { compact: true })).text).toBe('2ƒ');
      expect(present(2, unit('fur')).spoken).toBe('2 furlongs');
      expect(parseNumber('3ƒ', { fur: 1 })).toBe(3);
      expect(catalogUnits().some((u) => u.name === 'furlong')).toBe(true);
    } finally {
      release();
    }
    expect(catalogUnit('furlong')).toBeUndefined();
  });

  it('shadows a built-in at the keys it shares until released', () => {
    const release = registerUnit({ name: 'degree', symbol: { text: 'deg', aliases: ['°'] }, intl: 'degree' });
    try {
      expect(unitSymbol('°').text).toBe('deg');
      expect(catalogUnits().filter((u) => u.name === 'degree')).toHaveLength(1);
    } finally {
      release();
    }
    expect(unitSymbol('deg').text).toBe('°');
  });

  it('lists units in the order their names were first registered, whatever their aliases', () => {
    const releases = [
      registerUnit({ name: 'alpha', symbol: { text: 'al', aliases: ['gamma'] } }),
      registerUnit({ name: 'beta', symbol: 'be' }),
      registerUnit({ name: 'gamma', symbol: 'ga' }),
    ];
    try {
      expect(catalogUnits().map((u) => u.name).filter((name) => ['alpha', 'beta', 'gamma'].includes(name))).toEqual(['alpha', 'beta', 'gamma']);
    } finally {
      for (const release of releases) release();
    }
  });

  it('writes a unit only as text that still finds it, and as before once the text is released', () => {
    const written = (compact = false) => {
      const display = unit('foot', { compact });
      const { text } = present(5, display, { locale: 'en-US' });
      expect(parseAs(text, display, { locale: 'en-US' }), text).toBe(5);
      return text;
    };
    const releases = [registerUnit({ name: 'survey-foot', symbol: 'ft' })];
    try {
      expect(written()).toBe('5′');
      expect(unitSpellings('foot')).toEqual(['′', "'", '’']);
      expect(present(5, unit('ft')).text).toBe('5ft');
      releases.push(registerUnit({ name: 'arcminute', symbol: '′' }));
      expect(written()).toBe('5foot');
      expect(unitSpellings('foot')).toEqual(['foot', "'", '’']);
      expect(unitSymbol('foot')).toEqual({ text: 'foot', attaches: false, raised: false, aliases: [] });
      releases.push(registerUnit({ name: 'pace', symbol: { text: 'pace', aliases: ['foot'] } }));
      expect(unitSymbol("'").text).toBe("'");
      releases.shift()!();
      expect(unitSymbol("'", { compact: true }).text).toBe('ft');
    } finally {
      for (const release of releases) release();
    }
    expect(written()).toBe('5ft');
    expect(written(true)).toBe('5′');
  });

  it('keeps a name its place while any registration of it is live, and lists it last once all were released', () => {
    const custom = () => catalogUnits().map((u) => u.name).filter((name) => ['alpha', 'beta'].includes(name));
    const first = registerUnit({ name: 'alpha', symbol: 'al' });
    const beta = registerUnit({ name: 'beta', symbol: 'be' });
    const second = registerUnit({ name: 'alpha', symbol: 'alp' });
    first();
    first();
    expect(custom()).toEqual(['alpha', 'beta']);
    second();
    const again = registerUnit({ name: 'alpha', symbol: 'al' });
    try {
      expect(custom()).toEqual(['beta', 'alpha']);
    } finally {
      again();
      beta();
    }
  });

  it('lists a name last when a listener registers it again as its last registration is released', () => {
    const alpha = registerUnit({ name: 'alpha', symbol: 'al' });
    const releases = [registerUnit({ name: 'beta', symbol: 'be' })];
    const unsubscribe = unitRegistry.subscribe(() => {
      if (catalogUnit('alpha') === undefined) releases.push(registerUnit({ name: 'alpha', symbol: 'al' }));
    });
    try {
      alpha();
      expect(catalogUnits().slice(-2).map((u) => u.name)).toEqual(['beta', 'alpha']);
    } finally {
      unsubscribe();
      for (const release of releases) release();
    }
  });

  it('keeps the spellings it was registered with when the caller changes its alias array', () => {
    const aliases = ['fl'];
    const release = registerUnit({ name: 'furlong', symbol: { text: 'fur', aliases } });
    try {
      aliases.push('furl');
      expect(unitSpellings('fur')).toEqual(['fur', 'fl']);
      expect(catalogUnit('furl')).toBeUndefined();
    } finally {
      release();
    }
  });
});

it('advertises only aliases that still read as the displayed unit', () => {
  const options = { compact: true };
  const original = unitSymbol('foot', options);
  expect(original.aliases).toContain("'");
  const release = registerUnit({ name: 'survey-foot', symbol: 'sft', compact: "'" });
  try {
    const form = unitSymbol('foot', options);
    expect(form.aliases).toEqual(original.aliases.filter((alias) => alias !== "'"));
    expect(unitSymbol('foot', options)).toBe(form);
  } finally {
    release();
  }
  expect(unitSymbol('foot', options)).toBe(original);
});
