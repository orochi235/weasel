import { describe, expect, it } from 'vitest';
import { bezierPoints, generatedAmounts, inferTokenType, isShadow, refitScale, shownAlike, splitUnit, standingAmounts, tokenCategory, type TokenScale } from './tokenTypes';

describe('tokenCategory', () => {
  it('files each DTCG type under its section', () => {
    const at = (type: string, group = 'x') => tokenCategory({ name: '--x', type, group, value: '' });
    expect(at('color')).toBe('color');
    expect(at('fontFamily')).toBe('type');
    expect(at('fontWeight')).toBe('type');
    expect(at('duration')).toBe('motion');
    expect(at('cubicBezier')).toBe('motion');
    expect(at('shadow')).toBe('depth');
    expect(at('gradient')).toBe('depth');
    expect(at('dimension', 'space')).toBe('size');
    expect(at('string')).toBe('other');
  });

  it('puts type-scale dimensions and numbers under Type, and a z scale under Depth', () => {
    const at = (type: string, group: string) => tokenCategory({ name: '--x', type, group, value: '' });
    expect(at('dimension', 'font')).toBe('type');
    expect(at('dimension', 'tracking')).toBe('type');
    expect(at('number', 'leading')).toBe('type');
    expect(at('number', 'z')).toBe('depth');
  });
});

describe('inferTokenType', () => {
  it('reads a type from the shape of a value', () => {
    expect(inferTokenType('#fff')).toBe('color');
    expect(inferTokenType('rgba(14, 15, 18, 0.1)')).toBe('color');
    expect(inferTokenType('oklch(0.7 0.1 250)')).toBe('color');
    expect(inferTokenType('12px')).toBe('dimension');
    expect(inferTokenType('-0.5rem')).toBe('dimension');
    for (const unit of ['dvw', 'svw', 'lvw', 'dvh', 'vi', 'vb', 'dvmin', 'cqi', 'cqb', 'cqmin', 'cqmax', 'cap', 'rch']) {
      expect(inferTokenType(`50${unit}`)).toBe('dimension');
    }
    expect(inferTokenType('150ms')).toBe('duration');
    expect(inferTokenType('0.2s')).toBe('duration');
    expect(inferTokenType('200MS')).toBe('duration');
    expect(inferTokenType('0.2S')).toBe('duration');
    expect(inferTokenType('cubic-bezier(0.33, 1, 0.68, 1)')).toBe('cubicBezier');
    expect(inferTokenType('1.4')).toBe('number');
    expect(inferTokenType('0 1px 3px rgba(0, 0, 0, 0.3)')).toBe('shadow');
    expect(inferTokenType('inset 0 1px 2px red')).toBe('shadow');
    expect(inferTokenType('0 1px 2px red inset')).toBe('shadow');
    expect(inferTokenType('0 1px 2px red INSET, 0 0 1px blue')).toBe('shadow');
    expect(inferTokenType('0 2px 4px color-mix(in srgb, rgb(0 0 0) 20%, transparent)')).toBe('shadow');
    expect(inferTokenType('0 1px 2px rgb(from rgb(0 0 0) r g b / 50%), inset 0 0 1px red')).toBe('shadow');
    expect(inferTokenType('linear-gradient(red, blue)')).toBe('gradient');
  });

  it('calls anything it cannot place a string', () => {
    expect(inferTokenType('auto')).toBe('string');
    expect(inferTokenType('calc(100% - 4px)')).toBe('string');
    expect(inferTokenType('')).toBe('string');
  });

  it('reads a shadow by CSS’s lengths, any unit in any case, and a bare number only as zero', () => {
    expect(inferTokenType('0 1lh 2lh #000')).toBe('shadow');
    expect(inferTokenType('0 1PX 2PX #000')).toBe('shadow');
    expect(inferTokenType('0 1ch 2ch black')).toBe('shadow');
    expect(inferTokenType('0 0 0.5vmin red')).toBe('shadow');
    expect(inferTokenType('1 2 red')).toBe('string');
    expect(inferTokenType('0 1px 50% red')).toBe('string');
  });

  it('reads a shadow with inset anywhere but among its lengths', () => {
    expect(inferTokenType('0 1px 3px inset black')).toBe('shadow');
    expect(inferTokenType('black inset 0 1px 3px')).toBe('shadow');
    expect(inferTokenType('0 inset 1px black')).toBe('string');
    expect(inferTokenType('inset 0 1px inset')).toBe('string');
    expect(inferTokenType('0 1px red 2px')).toBe('string');
  });

  it('reads a shadow whose length a math function computes, and none whose blur is negative', () => {
    expect(inferTokenType('0 2px calc(2px + 2px) black')).toBe('shadow');
    expect(inferTokenType('0 1px -2px black')).toBe('string');
  });

  it('reads a gradient only when its call closes at the end', () => {
    expect(inferTokenType('repeating-linear-gradient(red, rgb(0 0 255) 10%)')).toBe('gradient');
    expect(inferTokenType('linear-gradient(')).toBe('string');
    expect(inferTokenType('linear-gradient(red, blue) extra')).toBe('string');
    expect(inferTokenType('linear-gradient()')).toBe('string');
  });

  it('reads a cubic-bezier() only with its time coordinates from 0 to 1, its outputs free to overshoot', () => {
    expect(inferTokenType('cubic-bezier(0.34, 1.56, 0.64, -0.5)')).toBe('cubicBezier');
    expect(inferTokenType('cubic-bezier(-0.3, 0, 1.2, 1)')).toBe('string');
    expect(bezierPoints('cubic-bezier(-0.3, 0, 1.2, 1)')).toBeNull();
    expect(bezierPoints('cubic-bezier(0, 0, 1.01, 1)')).toBeNull();
  });

  it('reads no number in a decimal point with no digit after it, as CSS reads none', () => {
    expect(inferTokenType('1.px')).toBe('string');
    expect(inferTokenType('1.')).toBe('string');
    expect(splitUnit('1.px')).toBeNull();
    expect(inferTokenType('.5px')).toBe('dimension');
  });
});

describe('isShadow', () => {
  const both = [['the parser', null], ['the browser', undefined]] as const;

  it.each(both)('reads a length a closed calc(), min(), max() or clamp() computes, by %s', (_, supports) => {
    expect(isShadow('0 2px calc(2px + 2px) black', supports)).toBe(true);
    expect(isShadow('2px 2px min(1px, 3px) red', supports)).toBe(true);
    expect(isShadow('inset 0 0 clamp(1px, 2vw, 4px) 1px red', supports)).toBe(true);
    expect(isShadow('0 2px calc(2px + 2px black', supports)).toBe(false);
  });

  it.each(both)('refuses a negative blur, the third length, but takes a negative offset or spread, by %s', (_, supports) => {
    expect(isShadow('0 1px -2px black', supports)).toBe(false);
    expect(isShadow('-1px -1px 2px -1px black', supports)).toBe(true);
    expect(isShadow('0 1px -0px black', supports)).toBe(true);
  });

  it('refuses none, a CSS-wide keyword and a var(), whatever the browser says', () => {
    const yes = () => true;
    for (const v of ['none', 'NONE', 'inherit', 'revert-layer', 'var(--s)', '0 1px var(--blur) red']) expect(isShadow(v, yes)).toBe(false);
  });

  it('asks the browser for box-shadow where it has CSS.supports', () => {
    const asked: [string, string][] = [];
    expect(isShadow(' 0 1px 2px red ', (property, value) => (asked.push([property, value]), false))).toBe(false);
    expect(asked).toEqual([['box-shadow', '0 1px 2px red']]);
  });
});

describe('refitScale', () => {
  const scale: TokenScale = { tokens: ['--a', '--b', '--c'], base: 2, rule: { kind: 'step', step: 1 } };

  it('fits a ratio of 1 when the steps do not grow by any positive ratio', () => {
    expect(refitScale(scale, 'ratio', [2, 3, -4]).rule).toEqual({ kind: 'ratio', ratio: 1 });
    expect(refitScale(scale, 'ratio', [2, 3, 0]).rule).toEqual({ kind: 'ratio', ratio: 1 });
  });

  it('fits a positive ratio to steps that are all negative', () => {
    expect(refitScale(scale, 'ratio', [-16, -8, -4])).toEqual({ ...scale, base: -16, rule: { kind: 'ratio', ratio: 0.5 } });
  });

  it('fits a ratio and factors that regenerate the steps they were fitted to', () => {
    const amounts = [16, 21.33, 28.43, 37.9, 50.52];
    const steps = { ...scale, tokens: ['--a', '--b', '--c', '--d', '--e'], base: 16 };
    const ratio = refitScale(steps, 'ratio', amounts).rule;
    expect(ratio.kind === 'ratio' && Math.abs(16 * ratio.ratio ** 4 - 50.52)).toBeLessThan(0.05);
    const factors = refitScale(steps, 'factors', amounts).rule;
    const regenerated = factors.kind === 'factors' ? factors.factors.map((f) => 16 * f) : [];
    expect(regenerated).toHaveLength(5);
    regenerated.forEach((amount, i) => expect(Math.abs(amount - amounts[i]!)).toBeLessThan(0.005));
  });

  it('fits factors that keep each step, where rounding them as a field shows them would not', () => {
    const fine = { ...scale, tokens: ['--a', '--b'], base: 100 };
    const fitted = refitScale(fine, 'factors', [0.00001, 0.00101]).rule;
    const regenerated = fitted.kind === 'factors' ? fitted.factors.map((f) => 100 * f) : [];
    expect(regenerated[0]).toBeCloseTo(0.00001, 12);
    expect(regenerated[1]).toBeCloseTo(0.00101, 12);
    expect(refitScale({ ...fine, base: 1000 }, 'factors', [1.23456, 2000]).rule).toEqual({ kind: 'factors', factors: [0.00123456, 2] });
  });

  it('fits factors from the first positive step when the base is not positive', () => {
    const fours = { ...scale, tokens: ['--a', '--b', '--c', '--d'], base: 0, rule: { kind: 'step' as const, step: 4 } };
    expect(refitScale(fours, 'factors', [0, 4, 8, 12])).toEqual({ ...fours, base: 4, rule: { kind: 'factors', factors: [0, 1, 2, 3] } });
    expect(refitScale({ ...fours, base: -2 }, 'factors', [-1, 0, 0, 0])).toEqual({ ...fours, base: 1, rule: { kind: 'factors', factors: [-1, 0, 0, 0] } });
    expect(refitScale({ ...fours, base: -2 }, 'factors', [0, 0, 0, 0])).toEqual({ ...fours, base: 1, rule: { kind: 'factors', factors: [0, 0, 0, 0] } });
  });

  it('keeps the amounts of a scale with no positive step, fitting signed factors to the size of its first step', () => {
    const tracking: TokenScale = { tokens: ['--a', '--b', '--c'], base: -0.03, rule: { kind: 'step', step: 0.01 } };
    const amounts = generatedAmounts(tracking) as number[];
    const fitted = refitScale(tracking, 'factors', amounts);
    expect(fitted.base).toBe(0.03);
    generatedAmounts(fitted).forEach((amount, i) => expect(shownAlike(amount!, amounts[i]!)).toBe(true));
    expect(generatedAmounts(fitted).map((a) => Number(a!.toFixed(4)))).toEqual([-0.03, -0.02, -0.01]);
  });
});

describe('refitScale to a ratio or a step', () => {
  const four = (base: number): TokenScale => ({ tokens: ['--a', '--b', '--c', '--d'], base, rule: { kind: 'factors', factors: [1, 1, 1, 1] } });
  const shown = (scale: TokenScale) => generatedAmounts(scale).map((a) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(a!));

  it('keeps an exact ratio where rounding it would move a step it regenerates', () => {
    const scale = { ...four(1), tokens: ['--a', '--b', '--c'] };
    const fitted = refitScale(scale, 'ratio', [1, 1.11111, 1.2345654321]);
    expect(shown(fitted)).toEqual(['1', '1.1111', '1.2346']);
  });

  it('keeps an exact step where rounding it would collapse the steps', () => {
    const fitted = refitScale(four(0.02), 'step', [0.02, 0.02004, 0.02008, 0.02012]);
    expect(shown(fitted)).toEqual(['0.02', '0.02', '0.0201', '0.0201']);
  });

  it('rounds a ratio or step as a field shows it where that moves no step', () => {
    expect(refitScale(four(1), 'step', [1, 1.1, 1.2, 1.30000003]).rule).toEqual({ kind: 'step', step: 0.1 });
    expect(refitScale(four(1), 'ratio', [1, 2, 4, 8.0000001]).rule).toEqual({ kind: 'ratio', ratio: 2 });
  });
});

describe('shownAlike and refitScale', () => {
  it('round as a number field shows a value, not as its binary value rounds', () => {
    expect(shownAlike(0.00015, 0.0001)).toBe(false);
    expect(shownAlike(0.00015, 0.0002)).toBe(true);
    const scale: TokenScale = { tokens: ['--a'], base: 1, rule: { kind: 'step', step: 1 } };
    expect(refitScale(scale, 'factors', [0.00015]).rule).toEqual({ kind: 'factors', factors: [0.0002] });
  });
});

describe('standingAmounts', () => {
  const scale: TokenScale = { tokens: ['--s-0', '--s-1', '--s-2'], base: 8, rule: { kind: 'factors', factors: [1, 2, 4] } };
  const amounts = (...values: string[]) =>
    standingAmounts(scale, values.map((value, i) => ({ name: `--s-${i}`, type: 'dimension', group: 's', value })));

  it('stands a step in another unit where the rule puts it, so a refit fits amounts in one unit', () => {
    const held = amounts('8px', '1rem', '32px');
    expect(held).toEqual([8, 16, 32]);
    expect(refitScale(scale, 'ratio', held)).toMatchObject({ base: 8, rule: { kind: 'ratio', ratio: 2 } });
    expect(refitScale(scale, 'step', held)).toMatchObject({ base: 8, rule: { kind: 'step', step: 12 } });
  });

  it("takes the unit of a step standing where the rule puts it over an earlier one's", () => {
    expect(amounts('1rem', '16px', '40px')).toEqual([8, 16, 40]);
  });

  it('takes the first unit where no step stands where the rule puts it', () => {
    expect(amounts('10px', '1rem', '40px')).toEqual([10, 16, 40]);
  });

  it('reads units whatever their case, and a bare zero in any of them', () => {
    expect(amounts('0', '20PX', '40px')).toEqual([0, 20, 40]);
  });

  it('gives a step missing or with no amount what the rule does', () => {
    expect(amounts('10px', 'auto')).toEqual([10, 16, 32]);
  });
});

describe('generatedAmounts', () => {
  it('gives each step what its rule makes of the base, and nothing for a step with no factor', () => {
    const tokens = ['--a', '--b', '--c'];
    expect(generatedAmounts({ tokens, base: 10, rule: { kind: 'factors', factors: [1, 1.5] } })).toEqual([10, 15, undefined]);
    expect(generatedAmounts({ tokens, base: 10, rule: { kind: 'ratio', ratio: 2 } })).toEqual([10, 20, 40]);
    expect(generatedAmounts({ tokens, base: 10, rule: { kind: 'step', step: 4 } })).toEqual([10, 14, 18]);
  });
});
