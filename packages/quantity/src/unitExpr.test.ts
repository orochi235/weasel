import { describe, expect, it } from 'vitest';
import { parseUnitExpr, resolveUnitExpr, type UnitExpr } from './unitExpr';
import { IMPERIAL_INCHES, type UnitSystem } from './units';
import { parseNumber } from './localized';

const TEMPERATURE: UnitSystem = { base: 'K', units: { K: 1, degC: { factor: 1, offset: 273.15 } } };

describe('resolveUnitExpr', () => {
  it('sums terms in different units into base units', () => {
    expect(resolveUnitExpr('2ft + 3in', { unitSystem: IMPERIAL_INCHES })).toBe(27);
    expect(resolveUnitExpr('1yd − 2 ft', { unitSystem: IMPERIAL_INCHES })).toBe(12);
  });

  it('resolves a percentage against the context', () => {
    expect(resolveUnitExpr('50% + 2ft', { unitSystem: IMPERIAL_INCHES, percentOf: 100 })).toBe(74);
    expect(resolveUnitExpr('100% - 1in', { unitSystem: IMPERIAL_INCHES, percentOf: 40 })).toBe(39);
  });

  it('throws on a percentage with nothing to resolve it against', () => {
    expect(() => resolveUnitExpr('50% + 2ft', { unitSystem: IMPERIAL_INCHES })).toThrow(/percentOf/);
  });

  it('reads a bare number as base units, and as a scalar beside * and /', () => {
    expect(resolveUnitExpr('1ft + 3', { unitSystem: IMPERIAL_INCHES })).toBe(15);
    expect(resolveUnitExpr('2 * 3ft', { unitSystem: IMPERIAL_INCHES })).toBe(72);
    expect(resolveUnitExpr('(1ft + 6in) / 3', { unitSystem: IMPERIAL_INCHES })).toBe(6);
    expect(resolveUnitExpr('3ft / 1ft * 2in', { unitSystem: IMPERIAL_INCHES })).toBe(6);
    expect(resolveUnitExpr('7')).toBe(7);
  });

  it('binds * and / tighter than + and -, and honors parentheses', () => {
    expect(resolveUnitExpr('1in + 2 * 3in', { unitSystem: IMPERIAL_INCHES })).toBe(7);
    expect(resolveUnitExpr('(1in + 2in) × 3', { unitSystem: IMPERIAL_INCHES })).toBe(9);
    expect(resolveUnitExpr('-(1ft - 2in)', { unitSystem: IMPERIAL_INCHES })).toBe(-10);
  });

  it('reads adjacent terms as one compound value, sign carried across', () => {
    expect(resolveUnitExpr(`5' 3"`, { unitSystem: IMPERIAL_INCHES })).toBe(63);
    expect(resolveUnitExpr('-5ft 3in + 100%', { unitSystem: IMPERIAL_INCHES, percentOf: 3 })).toBe(-60);
  });

  it('refuses a product or quotient that is not a measure', () => {
    expect(() => resolveUnitExpr('2ft * 3ft', { unitSystem: IMPERIAL_INCHES })).toThrow(/two measures/);
    expect(() => resolveUnitExpr('2 / 3ft', { unitSystem: IMPERIAL_INCHES })).toThrow(/divide by a measure/);
  });

  it('resolves an offset unit alone, and refuses it inside arithmetic', () => {
    expect(resolveUnitExpr('-10degC', { unitSystem: TEMPERATURE })).toBeCloseTo(263.15);
    expect(() => resolveUnitExpr('1K + 2degC', { unitSystem: TEMPERATURE })).toThrow(/offset/);
  });

  it('throws on a step past the range of a number, even where a later division brings it back', () => {
    expect(() => resolveUnitExpr('1e308 / (1e308 * 10)')).toThrow(/past the range of a number/);
  });

  it('names an unknown unit and a malformed expression', () => {
    expect(() => resolveUnitExpr('2furlong', { unitSystem: IMPERIAL_INCHES })).toThrow(/unknown unit 'furlong'/);
    expect(() => resolveUnitExpr('2ft +', { unitSystem: IMPERIAL_INCHES })).toThrow(/unitExpr/);
    expect(() => resolveUnitExpr('(2ft', { unitSystem: IMPERIAL_INCHES })).toThrow(/unitExpr/);
    expect(() => resolveUnitExpr('', { unitSystem: IMPERIAL_INCHES })).toThrow(/unitExpr/);
  });
});

describe('parseUnitExpr', () => {
  it('yields plain data that resolves again under another context', () => {
    const expr = JSON.parse(JSON.stringify(parseUnitExpr('50% + 2ft')));
    expect(resolveUnitExpr(expr, { unitSystem: IMPERIAL_INCHES, percentOf: 100 })).toBe(74);
    expect(resolveUnitExpr(expr, { unitSystem: IMPERIAL_INCHES, percentOf: 200 })).toBe(124);
  });
});

describe('resolveUnitExpr on a long run of terms', () => {
  const inches = { unitSystem: IMPERIAL_INCHES };

  it('resolves a sum of many terms without overflowing the stack', () => {
    expect(resolveUnitExpr(`${'1+'.repeat(30_000)}1`)).toBe(30_001);
    expect(resolveUnitExpr(Array(50_000).fill('1in').join('+'), inches)).toBe(50_000);
    expect(resolveUnitExpr(`${'1*'.repeat(30_000)}1`)).toBe(1);
  });

  it('resolves a compound value of many terms', () => {
    expect(resolveUnitExpr('1in '.repeat(50_000).trim(), inches)).toBe(50_000);
  });

  it('keeps the order of a mixed chain', () => {
    expect(resolveUnitExpr('10-2-3')).toBe(5);
    expect(resolveUnitExpr('2*3+4*5-6/2')).toBe(23);
    expect(resolveUnitExpr('1ft 2in*2', inches)).toBe(28);
  });
});

describe('a unit name the default lexing would split', () => {
  const SPEED: UnitSystem = { base: 'm/s', units: { 'm/s': 1, 'km/h': 1 / 3.6, m2: 2 } };

  it('reads as one unit when the unit system names it', () => {
    expect(resolveUnitExpr('5km/h', { unitSystem: SPEED })).toBeCloseTo(5 / 3.6);
    expect(resolveUnitExpr('2m/s + 36km/h', { unitSystem: SPEED })).toBeCloseTo(12);
    expect(resolveUnitExpr('5m2', { unitSystem: SPEED })).toBe(10);
    expect(parseUnitExpr('5km/h', SPEED)).toEqual({ op: 'value', value: 5, unit: 'km/h' });
  });

  it('gives a digit-ended name\'s digits to the next term where the name without them is a unit, as parseNumber does', () => {
    const AREA: UnitSystem = { base: 'cm', units: { cm: 1, m: 100, m2: 10_000, cm2: 1 } };
    expect(resolveUnitExpr('3m20cm', { unitSystem: AREA })).toBe(320);
    expect(parseNumber('3m20cm', AREA.units, 'en-US')).toBe(320);
    const SQUARES: UnitSystem = { base: 'cm2', units: { cm2: 1, m2: 10_000 } };
    expect(resolveUnitExpr('2m23cm2', { unitSystem: SQUARES })).toBe(20_003);
    expect(parseNumber('2m23cm2', SQUARES.units, 'en-US')).toBe(20_003);
  });

  it('still reads a slash as division where no unit is named for it', () => {
    expect(parseUnitExpr('6ft/2')).toEqual({ op: 'div', left: { op: 'value', value: 6, unit: 'ft' }, right: { op: 'value', value: 2 } });
  });
});

describe('a fraction written onto its unit', () => {
  const inches = { unitSystem: IMPERIAL_INCHES };

  it('reads as one measure, and after a whole number as a mixed one', () => {
    expect(resolveUnitExpr('3/4in', inches)).toBe(0.75);
    expect(resolveUnitExpr('5 1/2in', inches)).toBe(5.5);
    expect(resolveUnitExpr('5ft 1/2in', inches)).toBe(60.5);
    expect(resolveUnitExpr('-5 1/2in', inches)).toBe(-5.5);
    expect(resolveUnitExpr('2 * 3/4in', inches)).toBe(1.5);
    expect(parseUnitExpr('3/4in')).toEqual({ op: 'value', value: 0.75, unit: 'in' });
  });

  it('still divides with spaces around the slash, or with no unit after it', () => {
    expect(() => resolveUnitExpr('3 / 4in', inches)).toThrow(/cannot divide by a measure/);
    expect(resolveUnitExpr('6ft/2', inches)).toBe(36);
    expect(resolveUnitExpr('6/2')).toBe(3);
  });

  it('reads one written onto a unit the system names, an operator in its name included', () => {
    const RATE: UnitSystem = { base: 'Hz', units: { Hz: 1, '/min': 1 / 60 } };
    expect(resolveUnitExpr('2/min', { unitSystem: RATE })).toBeCloseTo(2 / 60);
    expect(resolveUnitExpr('1/2/min', { unitSystem: RATE })).toBeCloseTo(1 / 120);
  });

  it('divides by a divisor written in exponent notation', () => {
    expect(resolveUnitExpr('4/2e3')).toBeCloseTo(0.002);
    expect(resolveUnitExpr('4/2E-1')).toBeCloseTo(20);
    expect(resolveUnitExpr('3/4em', { unitSystem: { base: 'em', units: { em: 1 } } })).toBe(0.75);
  });

  it('throws on a denominator past the range of a number, rather than reading zero', () => {
    expect(() => resolveUnitExpr(`1/1${'0'.repeat(309)}in`, inches)).toThrow(/past the range of a number/);
  });

  it('throws on a zero denominator', () => {
    expect(() => resolveUnitExpr('3/0in', inches)).toThrow(/^unitExpr: cannot divide by zero/);
  });
});

describe('a comma between digits', () => {
  it('throws saying to write a decimal point, not that the unit is unknown', () => {
    expect(() => resolveUnitExpr('1,5cm')).toThrow(/comma between digits; write a decimal point as '\.'/);
    expect(() => resolveUnitExpr('1,500mm')).toThrow(/comma between digits/);
  });
});

describe('a number written as parseNumber reads one', () => {
  const inches = { unitSystem: IMPERIAL_INCHES };

  it('reads a trailing decimal point', () => {
    expect(resolveUnitExpr('5.')).toBe(5);
    expect(resolveUnitExpr('5.ft + 1in', inches)).toBe(61);
  });

  it('reads exponent notation, a unit after it included', () => {
    expect(resolveUnitExpr('1e3')).toBe(1000);
    expect(resolveUnitExpr('2.5e-1ft', inches)).toBe(3);
    expect(resolveUnitExpr('1E1in − 1e−1in', inches)).toBeCloseTo(9.9);
    expect(parseUnitExpr('1em')).toEqual({ op: 'value', value: 1, unit: 'em' });
  });
});

describe('a stored expression nested past the parser\'s limit', () => {
  it('throws the depth error rather than overflowing the stack', () => {
    let neg: UnitExpr = { op: 'value', value: 1 };
    for (let i = 0; i < 20_000; i++) neg = { op: 'neg', of: neg };
    expect(() => resolveUnitExpr(neg)).toThrow(/nests more than 1000 levels deep/);
    let sum: UnitExpr = { op: 'value', value: 1 };
    for (let i = 0; i < 20_000; i++) sum = { op: 'add', left: { op: 'value', value: 1 }, right: sum };
    expect(() => resolveUnitExpr(sum)).toThrow(/nests more than 1000 levels deep/);
  });

  it('throws on one that contains itself down its left side', () => {
    const node = { op: 'add', left: { op: 'value', value: 1 }, right: { op: 'value', value: 2 } } as { op: 'add'; left: UnitExpr; right: UnitExpr };
    node.left = node;
    expect(() => resolveUnitExpr(node)).toThrow(/contains itself/);
  });

  it('resolves one as deep as the parser takes', () => {
    expect(resolveUnitExpr(`${'-('.repeat(500)}1${')'.repeat(500)}`)).toBe(1);
  });

  it('resolves a sum of products nested as deep as the parser takes', () => {
    const text = `${'1+1*('.repeat(600)}1${')'.repeat(600)}`;
    expect(() => parseUnitExpr(text)).not.toThrow();
    expect(resolveUnitExpr(text)).toBe(601);
  });
});

describe('a unit name spelled like an exponent', () => {
  const SYSTEM: UnitSystem = { base: 'u', units: { u: 1, E3: 2 } };

  it('reads as the unit the system names, written onto the number or apart', () => {
    expect(resolveUnitExpr('1 E3', { unitSystem: SYSTEM })).toBe(2);
    expect(resolveUnitExpr('1E3', { unitSystem: SYSTEM })).toBe(2);
    expect(resolveUnitExpr('1.5E3 + 1e3', { unitSystem: SYSTEM })).toBe(1003);
  });
});

describe('a sum of decimal measures', () => {
  it('stores the number the same compound text parses to, without binary noise', () => {
    const ctx = { unitSystem: IMPERIAL_INCHES };
    expect(resolveUnitExpr('0.1in 0.2in', ctx)).toBe(0.3);
    expect(resolveUnitExpr('0.1in + 0.2in', ctx)).toBe(0.3);
    expect(resolveUnitExpr('0.3in - 0.1in', ctx)).toBe(0.2);
  });
});

describe('a percentage of an ordinary value', () => {
  it('resolves without binary noise', () => {
    expect(resolveUnitExpr('7%', { percentOf: 100 })).toBe(7);
    expect(resolveUnitExpr('55%', { percentOf: 200 })).toBe(110);
    expect(resolveUnitExpr('50%', { percentOf: 1e308 })).toBe(5e307);
  });
});
