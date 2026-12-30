import { describe, expect, it } from 'vitest';
import { axesIn, liftPadding, logicalPaddingOf, paddingStyle, varReference } from './paddingSides';

const sides = (padding: number | string) => {
  const style = paddingStyle(padding) as Record<string, string>;
  return ['top', 'right', 'bottom', 'left'].map((side) => style[`--badge-pad-${side}`]);
};

describe('paddingStyle', () => {
  it('sets nothing without a padding', () => {
    expect(paddingStyle(undefined)).toEqual({});
  });

  it('expands a shorthand the way CSS does', () => {
    expect(sides(4)).toEqual(['4px', '4px', '4px', '4px']);
    expect(sides('1px 2px')).toEqual(['1px', '2px', '1px', '2px']);
    expect(sides('1px 2px 3px')).toEqual(['1px', '2px', '3px', '2px']);
    expect(sides('1px 2px 3px 4px')).toEqual(['1px', '2px', '3px', '4px']);
  });

  it('gives a bare zero a unit, so the stylesheet can add an inset to it', () => {
    expect(sides('0 12px')).toEqual(['0px', '12px', '0px', '12px']);
    expect(liftPadding({ paddingLeft: '0' })).toEqual({ '--badge-pad-left': '0px' });
  });

  it('keeps a function with spaces in it as one side', () => {
    expect(sides('calc(1px + 2px) var(--x, 3px)')).toEqual(['calc(1px + 2px)', 'var(--x, 3px)', 'calc(1px + 2px)', 'var(--x, 3px)']);
  });

  it('passes on what is not a shorthand of one to four parts', () => {
    expect(paddingStyle('1px 2px 3px 4px 5px')).toEqual({ padding: '1px 2px 3px 4px 5px' });
    expect(paddingStyle('')).toEqual({ padding: '' });
  });
});

describe('liftPadding', () => {
  it('leaves a style with no padding as it is', () => {
    expect(liftPadding(undefined)).toEqual({});
    expect(liftPadding({ marginLeft: 4 })).toEqual({ marginLeft: 4 });
  });

  it('moves a padding shorthand onto the per-side properties', () => {
    expect(liftPadding({ padding: '1px 2px', color: 'red' })).toEqual({
      color: 'red',
      '--badge-pad-top': '1px', '--badge-pad-right': '2px', '--badge-pad-bottom': '1px', '--badge-pad-left': '2px',
    });
  });

  it('moves one side, as a number or a length, and leaves the others unset', () => {
    expect(liftPadding({ paddingLeft: 12, paddingTop: '0.5em' })).toEqual({ '--badge-pad-left': '12px', '--badge-pad-top': '0.5em' });
  });

  it('lets a side override the shorthand beside it', () => {
    expect(liftPadding({ padding: 4, paddingRight: 9 })).toMatchObject({ '--badge-pad-left': '4px', '--badge-pad-right': '9px' });
  });

  it('moves the block pair and the inline pair', () => {
    expect(liftPadding({ paddingBlock: '1px 2px', paddingInline: 3 })).toEqual({
      '--badge-pad-top': '1px', '--badge-pad-bottom': '2px', '--badge-pad-left': '3px', '--badge-pad-right': '3px',
    });
    expect(liftPadding({ paddingInline: '1px 2px' })).toEqual({ '--badge-pad-left': '1px', '--badge-pad-right': '2px' });
  });

  it('puts a two-part inline padding on the sides the text direction starts and ends on', () => {
    expect(liftPadding({ paddingInline: '24px 32px' }, undefined, 'horizontal-tb', 'rtl')).toEqual({
      '--badge-pad-right': '24px', '--badge-pad-left': '32px',
    });
    expect(liftPadding({ paddingInline: '1px 2px' }, undefined, 'vertical-rl', 'rtl')).toEqual({
      '--badge-pad-bottom': '1px', '--badge-pad-top': '2px',
    });
    expect(liftPadding({ paddingInline: '1px 2px' }, undefined, 'sideways-lr')).toEqual({
      '--badge-pad-bottom': '1px', '--badge-pad-top': '2px',
    });
  });

  it('pads the sides each logical axis runs along in a vertical writing mode', () => {
    expect(liftPadding({ paddingBlock: '1px 2px', paddingInline: 3 }, undefined, 'vertical-rl')).toEqual({
      '--badge-pad-right': '1px', '--badge-pad-left': '2px', '--badge-pad-top': '3px', '--badge-pad-bottom': '3px',
    });
    expect(liftPadding({ paddingBlock: '1px 2px' }, undefined, 'vertical-lr')).toEqual({
      '--badge-pad-left': '1px', '--badge-pad-right': '2px',
    });
    expect(liftPadding({ paddingInline: '1px 2px', paddingTop: 4, paddingLeft: 5 }, undefined, 'vertical-rl')).toEqual({
      '--badge-pad-top': '4px', '--badge-pad-bottom': '2px', '--badge-pad-left': '5px',
    });
  });

  it('passes on an inline padding of more than two parts', () => {
    expect(liftPadding({ paddingInline: '1px 2px 3px' })).toEqual({ paddingInline: '1px 2px 3px' });
  });

  it('passes on a padding that is not a shorthand of one to four parts', () => {
    expect(liftPadding({ padding: '' })).toEqual({ padding: '' });
  });

  it('passes on a shorthand that is one var(), which may hold several parts', () => {
    expect(paddingStyle('var(--chip-pad)')).toEqual({ padding: 'var(--chip-pad)' });
    expect(liftPadding({ padding: 'var(--chip-pad, 2px 8px)' })).toEqual({ padding: 'var(--chip-pad, 2px 8px)' });
    expect(liftPadding({ paddingBlock: 'var(--b)', paddingInline: 'var(--i)' })).toEqual({ paddingBlock: 'var(--b)', paddingInline: 'var(--i)' });
  });

  it("sets a side as plain padding where a plain shorthand beside it would outrank the badge's own", () => {
    expect(liftPadding({ padding: 'var(--p)', paddingLeft: 2 })).toEqual({ padding: 'var(--p)', paddingLeft: '2px' });
    expect(liftPadding({ paddingTop: 0 }, 'var(--p)')).toEqual({ padding: 'var(--p)', paddingTop: '0px' });
    expect(liftPadding({ paddingBlock: 'var(--b)', paddingTop: 1, paddingLeft: 2 })).toEqual({
      paddingBlock: 'var(--b)', paddingTop: '1px', '--badge-pad-left': '2px',
    });
  });

  it("lets a style's padding shorthand replace the padding prop", () => {
    expect(liftPadding({ padding: 4 }, 'var(--p)')).toEqual({
      '--badge-pad-top': '4px', '--badge-pad-right': '4px', '--badge-pad-bottom': '4px', '--badge-pad-left': '4px',
    });
  });
});

describe('logical padding longhands', () => {
  it('land on the physical side each starts or ends on, in every writing mode and direction', () => {
    const longhands = { paddingBlockStart: '1px', paddingBlockEnd: '2px', paddingInlineStart: '3px', paddingInlineEnd: '4px' };
    const at = (mode: string, dir?: string) => liftPadding(longhands, undefined, mode, dir);
    expect(at('horizontal-tb')).toEqual({ '--badge-pad-top': '1px', '--badge-pad-bottom': '2px', '--badge-pad-left': '3px', '--badge-pad-right': '4px' });
    expect(at('horizontal-tb', 'rtl')).toEqual({ '--badge-pad-top': '1px', '--badge-pad-bottom': '2px', '--badge-pad-right': '3px', '--badge-pad-left': '4px' });
    expect(at('vertical-rl')).toEqual({ '--badge-pad-right': '1px', '--badge-pad-left': '2px', '--badge-pad-top': '3px', '--badge-pad-bottom': '4px' });
    expect(at('sideways-lr')).toEqual({ '--badge-pad-left': '1px', '--badge-pad-right': '2px', '--badge-pad-bottom': '3px', '--badge-pad-top': '4px' });
  });

  it('override their shorthand, and give way to a physical longhand', () => {
    expect(liftPadding({ paddingInline: '5px', paddingInlineStart: 0 })).toEqual({ '--badge-pad-left': '0px', '--badge-pad-right': '5px' });
    expect(liftPadding({ paddingInlineStart: 2, paddingLeft: 7 })).toEqual({ '--badge-pad-left': '7px' });
  });

  it('carry a var() through the side, as one value', () => {
    expect(liftPadding({ paddingInlineEnd: 'var(--e)' })).toEqual({ '--badge-pad-right': 'var(--e)' });
  });

  it('are named by side in each writing mode and direction', () => {
    expect(logicalPaddingOf('left', 'horizontal-tb')).toEqual(['padding-inline', 'padding-inline-start']);
    expect(logicalPaddingOf('left', 'horizontal-tb', 'rtl')).toEqual(['padding-inline', 'padding-inline-end']);
    expect(logicalPaddingOf('top', 'vertical-rl')).toEqual(['padding-inline', 'padding-inline-start']);
    expect(logicalPaddingOf('right', 'vertical-rl')).toEqual(['padding-block', 'padding-block-start']);
    expect(logicalPaddingOf('top', 'sideways-lr')).toEqual(['padding-inline', 'padding-inline-end']);
  });
});

describe('a CSS-wide keyword as padding', () => {
  it('pads 0 for initial and unset, which reset a property that does not inherit', () => {
    for (const word of ['initial', 'unset', ' UNSET ']) {
      expect(sides(word), word).toEqual(['0px', '0px', '0px', '0px']);
      expect(liftPadding({ padding: word }), word).toEqual({
        '--badge-pad-top': '0px', '--badge-pad-right': '0px', '--badge-pad-bottom': '0px', '--badge-pad-left': '0px',
      });
      expect(liftPadding({ paddingInline: word }), word).toEqual({ '--badge-pad-left': '0px', '--badge-pad-right': '0px' });
      expect(liftPadding({ paddingBlock: word }), word).toEqual({ '--badge-pad-top': '0px', '--badge-pad-bottom': '0px' });
      expect(liftPadding({ paddingTop: word }), word).toEqual({ '--badge-pad-top': '0px' });
    }
  });

  it('leaves unresolved inherit and revert as native padding', () => {
    for (const word of ['inherit', 'revert']) {
      expect(paddingStyle(word), word).toEqual({ padding: word });
      expect(liftPadding({ padding: word, paddingLeft: '3px' }), word).toEqual({ padding: word, paddingLeft: '3px' });
      expect(liftPadding({ paddingInline: word, paddingLeft: '3px' }), word).toEqual({ paddingInline: word, paddingLeft: '3px' });
      expect(liftPadding({ paddingTop: word }), word).toEqual({ paddingTop: word });
    }
  });
});

describe('varReference', () => {
  it('reads the property and fallback of a padding that is one var()', () => {
    expect(varReference('var(--chip-padding)')).toEqual({ name: '--chip-padding', fallback: '' });
    expect(varReference('var(--p, 2px 8px)')).toEqual({ name: '--p', fallback: '2px 8px' });
  });

  it('answers null for any other padding', () => {
    expect(varReference(4)).toBeNull();
    expect(varReference('var(--a) var(--b)')).toBeNull();
    expect(varReference('calc(var(--a) + 1px)')).toBeNull();
  });
});

describe('axesIn', () => {
  it('answers the physical sides of each logical axis in every writing mode and direction', () => {
    const cases: [string, string, string][] = [
      ['horizontal-tb', 'ltr', 'top bottom left right'],
      ['horizontal-tb', 'rtl', 'top bottom right left'],
      ['vertical-rl', 'ltr', 'right left top bottom'],
      ['vertical-rl', 'rtl', 'right left bottom top'],
      ['vertical-lr', 'ltr', 'left right top bottom'],
      ['sideways-rl', 'ltr', 'right left top bottom'],
      ['sideways-lr', 'ltr', 'left right bottom top'],
      ['sideways-lr', 'rtl', 'left right top bottom'],
    ];
    for (const [mode, dir, want] of cases) {
      const { block, inline } = axesIn(mode, dir);
      expect([...block, ...inline].join(' '), `${mode} ${dir}`).toBe(want);
    }
  });
});

it('applies a badge shorthand over the label’s physical and logical padding', () => {
  expect(liftPadding({ paddingLeft: 20, paddingBlockEnd: 12 }, undefined, 'vertical-rl', 'ltr', { padding: 4 }))
    .toEqual({ '--badge-pad-top': '4px', '--badge-pad-right': '4px', '--badge-pad-bottom': '4px', '--badge-pad-left': '4px' });
});

it('returns reverted padding to the badge’s stylesheet defaults on the affected sides', () => {
  expect(liftPadding({ padding: 'revert-layer' }, 4)).toEqual({});
  expect(liftPadding({ paddingInlineEnd: 'revert-layer' }, 4)).toEqual({
    '--badge-pad-top': '4px', '--badge-pad-bottom': '4px', '--badge-pad-left': '4px',
  });
});
