import { describe, it, expect } from 'vitest';
import { evaluateMediaQuery, mediaEnvironmentFor, DEFAULT_MEDIA_ENVIRONMENT, type SvgMediaEnvironment } from './media';
import { parseSvg } from '../read/parse';
import type { SvgPathNode } from '../types';

const env: SvgMediaEnvironment = { ...DEFAULT_MEDIA_ENVIRONMENT, width: 800, height: 600 };
const q = (query: string, over: Partial<SvgMediaEnvironment> = {}): boolean =>
  evaluateMediaQuery(query, { ...env, ...over });

function root(svg: string): Element {
  return new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
}

describe('evaluateMediaQuery: media types', () => {
  it('matches an empty list, all, and the environment type', () => {
    expect(q('')).toBe(true);
    expect(q('all')).toBe(true);
    expect(q('screen')).toBe(true);
    expect(q('SCREEN')).toBe(true);
    expect(q('print')).toBe(false);
    expect(q('print', { type: 'print' })).toBe(true);
    expect(q('print', { type: 'PRINT' })).toBe(true);
  });
  it('matches no deprecated or unknown type', () => {
    expect(q('tv')).toBe(false);
    expect(q('handheld')).toBe(false);
    expect(q('nonsense')).toBe(false);
  });
  it('honors only and not', () => {
    expect(q('only screen')).toBe(true);
    expect(q('not print')).toBe(true);
    expect(q('not screen')).toBe(false);
    expect(q('not all')).toBe(false);
  });
  it('is true when any query in a comma list matches', () => {
    expect(q('print, screen')).toBe(true);
    expect(q('print, tv')).toBe(false);
    expect(q('print, (min-width: 100px)')).toBe(true);
  });
  it('reads a comment anywhere in the list as whitespace', () => {
    expect(q('screen and /* print override */ (min-width: 200px)')).toBe(true);
    expect(q('/* lead */screen/* between */and (min-width:200px)')).toBe(true);
    expect(q('print, /* , */ screen')).toBe(true);
    expect(q('/* only a comment */')).toBe(true);
    expect(evaluateMediaQuery('screen and /* x */ (min-width: 200px)', DEFAULT_MEDIA_ENVIRONMENT)).toBe(true);
  });
  it('treats a malformed query as not all without spoiling its neighbors', () => {
    expect(q('screen and')).toBe(false);
    expect(q('screen and, all')).toBe(true);
    expect(q('only (width)')).toBe(false);
    expect(q('screen or (width)')).toBe(false);
    expect(q('and')).toBe(false);
    expect(q('print, , screen')).toBe(true);
    expect(q(',')).toBe(false);
  });
});

describe('evaluateMediaQuery: conditions', () => {
  it('combines a type with and-ed features', () => {
    expect(q('screen and (min-width: 500px)')).toBe(true);
    expect(q('screen and (min-width: 900px)')).toBe(false);
    expect(q('screen and (min-width: 500px) and (max-height: 700px)')).toBe(true);
    expect(q('not screen and (min-width: 900px)')).toBe(true);
    expect(q('print and (min-width: 500px)')).toBe(false);
  });
  it('rejects or directly after a media type', () => {
    expect(q('screen and (width) or (height)')).toBe(false);
    expect(q('screen and ((width) or (height))')).toBe(true);
  });
  it('evaluates and / or / not conditions with nesting', () => {
    expect(q('(min-width: 900px) or (orientation: landscape)')).toBe(true);
    expect(q('(min-width: 900px) and (orientation: landscape)')).toBe(false);
    expect(q('not (min-width: 900px)')).toBe(true);
    expect(q('not ((min-width: 900px) or (max-width: 100px))')).toBe(true);
    expect(q('(not (hover)) and (width > 0)')).toBe(true);
  });
  it('rejects mixing and with or at one level', () => {
    expect(q('(width) and (height) or (color)')).toBe(false);
  });
  it('evaluates unknown features false, including under not', () => {
    expect(q('(frobnicate)')).toBe(false);
    expect(q('(frobnicate: 1)')).toBe(false);
    expect(q('not (frobnicate)')).toBe(false);
    expect(q('(frobnicate) or (width)')).toBe(true);
    expect(q('(width) and (frobnicate)')).toBe(false);
    expect(q('screen and (frobnicate)')).toBe(false);
    expect(q('foo(bar)')).toBe(false);
  });
  it('evaluates an invalid value for a known feature false', () => {
    expect(q('(orientation: sideways)')).toBe(false);
    expect(q('(min-width: red)')).toBe(false);
    expect(q('(min-orientation: portrait)')).toBe(false);
  });
});

describe('evaluateMediaQuery: range features', () => {
  it('compares width and height with min-/max- prefixes', () => {
    expect(q('(width: 800px)')).toBe(true);
    expect(q('(min-width: 800px)')).toBe(true);
    expect(q('(max-width: 799px)')).toBe(false);
    expect(q('(min-height: 600px)')).toBe(true);
    expect(q('(max-height: 599.5px)')).toBe(false);
  });
  it('converts length units', () => {
    expect(q('(min-width: 50em)')).toBe(true);
    expect(q('(min-width: 51em)')).toBe(false);
    expect(q('(width: 50rem)')).toBe(true);
    expect(q('(width: 8.333333in)')).toBe(false);
    expect(q('(min-width: 8in)')).toBe(true);
    expect(q('(width: 600pt)')).toBe(true);
    expect(q('(min-width: 21cm)')).toBe(true);
    expect(q('(min-width: 0)')).toBe(true);
    expect(q('(min-width: 500)')).toBe(false);
  });
  it('evaluates level-4 range syntax', () => {
    expect(q('(width > 799px)')).toBe(true);
    expect(q('(width > 800px)')).toBe(false);
    expect(q('(width >= 800px)')).toBe(true);
    expect(q('(width < 801px)')).toBe(true);
    expect(q('(width <= 799px)')).toBe(false);
    expect(q('(width = 800px)')).toBe(true);
    expect(q('(900px > width)')).toBe(true);
    expect(q('(800px <= width)')).toBe(true);
    expect(q('(400px < width < 1000px)')).toBe(true);
    expect(q('(400px < width <= 800px)')).toBe(true);
    expect(q('(400px < width < 800px)')).toBe(false);
    expect(q('(1000px > width > 400px)')).toBe(true);
    expect(q('(400px < width > 1000px)')).toBe(false);
    expect(q('(400px = width = 800px)')).toBe(false);
  });
  it('compares aspect-ratio as a ratio or a number', () => {
    expect(q('(aspect-ratio: 4/3)')).toBe(true);
    expect(q('(aspect-ratio: 4 / 3)')).toBe(true);
    expect(q('(min-aspect-ratio: 16/9)')).toBe(false);
    expect(q('(max-aspect-ratio: 16/9)')).toBe(true);
    expect(q('(aspect-ratio > 1)')).toBe(true);
    expect(q('(1/1 < aspect-ratio < 2/1)')).toBe(true);
  });
  it('reads a zero-height viewport\'s aspect ratio as above every finite ratio', () => {
    const flat = { width: 200, height: 0 };
    expect(q('(aspect-ratio: 1/1)', flat)).toBe(false);
    expect(q('(max-aspect-ratio: 1/1)', flat)).toBe(false);
    expect(q('(min-aspect-ratio: 1000000/1)', flat)).toBe(true);
    expect(q('(aspect-ratio > 1)', flat)).toBe(true);
  });
  it('reads orientation from the viewport', () => {
    expect(q('(orientation: landscape)')).toBe(true);
    expect(q('(orientation: portrait)')).toBe(false);
    expect(q('(orientation: portrait)', { width: 100, height: 100 })).toBe(true);
  });
  it('treats device-width and device-height as the viewport', () => {
    expect(q('(min-device-width: 800px)')).toBe(true);
    expect(q('(device-aspect-ratio: 4/3)')).toBe(true);
  });
  it('compares resolution, color and monochrome', () => {
    expect(q('(resolution: 1dppx)')).toBe(true);
    expect(q('(resolution: 96dpi)')).toBe(true);
    expect(q('(min-resolution: 2x)')).toBe(false);
    expect(q('(min-resolution: 2x)', { resolution: 2 })).toBe(true);
    expect(q('(color)')).toBe(true);
    expect(q('(min-color: 8)')).toBe(true);
    expect(q('(monochrome)')).toBe(false);
    expect(q('(monochrome: 0)')).toBe(true);
  });
  it('is true in a boolean context for a nonzero value', () => {
    expect(q('(width)')).toBe(true);
    expect(q('(width)', { width: 0 })).toBe(false);
    expect(q('(aspect-ratio)')).toBe(true);
  });
});

describe('evaluateMediaQuery: discrete features', () => {
  it('reads prefers-color-scheme', () => {
    expect(q('(prefers-color-scheme: light)')).toBe(true);
    expect(q('(prefers-color-scheme: dark)')).toBe(false);
    expect(q('(prefers-color-scheme: dark)', { prefersColorScheme: 'dark' })).toBe(true);
    expect(q('(prefers-color-scheme)')).toBe(true);
  });
  it('has no hover and no pointer by default', () => {
    expect(q('(hover)')).toBe(false);
    expect(q('(hover: none)')).toBe(true);
    expect(q('(any-hover: hover)')).toBe(false);
    expect(q('(hover: hover)', { hover: 'hover' })).toBe(true);
    expect(q('(pointer: none)')).toBe(true);
    expect(q('(any-pointer: fine)', { pointer: 'fine' })).toBe(true);
    expect(q('(pointer)')).toBe(false);
  });
  it('reads prefers-reduced-motion and update', () => {
    expect(q('(prefers-reduced-motion: no-preference)')).toBe(true);
    expect(q('(prefers-reduced-motion)')).toBe(false);
    expect(q('(update: none)')).toBe(true);
    expect(q('(update)')).toBe(false);
  });
  it('answers Media Queries 5 features from a default with no forced colors, no contrast preference, and no scripting', () => {
    expect(q('(forced-colors: none)')).toBe(true);
    expect(q('not (prefers-contrast: more)')).toBe(true);
    expect(q('(prefers-contrast)')).toBe(false);
    expect(q('(prefers-contrast: more)', { prefersContrast: 'more' })).toBe(true);
    expect(q('(forced-colors)', { forcedColors: 'active' })).toBe(true);
    expect(q('(scripting: none)')).toBe(true);
    expect(q('(scripting)')).toBe(false);
    expect(q('(inverted-colors: none)')).toBe(true);
    expect(q('(prefers-reduced-transparency: no-preference)')).toBe(true);
  });
  it('matches a gamut or dynamic range the device covers at least', () => {
    expect(q('(color-gamut: srgb)')).toBe(true);
    expect(q('(color-gamut: p3)')).toBe(false);
    expect(q('(color-gamut: srgb) and (color-gamut: p3)', { colorGamut: 'rec2020' })).toBe(true);
    expect(q('(dynamic-range: standard)')).toBe(true);
    expect(q('(video-dynamic-range: high)', { dynamicRange: 'high' })).toBe(true);
  });
  it('rejects a range comparison on a discrete feature', () => {
    expect(q('(hover > none)')).toBe(false);
  });
});

describe('mediaEnvironmentFor', () => {
  it('defaults to a light, hoverless screen', () => {
    const e = mediaEnvironmentFor(root('<svg width="10" height="20"/>'));
    expect(e).toMatchObject({ type: 'screen', prefersColorScheme: 'light', hover: 'none', width: 10, height: 20 });
  });
  it('takes the viewport from width and height, converting absolute units', () => {
    expect(mediaEnvironmentFor(root('<svg width="1in" height="72pt" viewBox="0 0 5 5"/>')))
      .toMatchObject({ width: 96, height: 96 });
  });
  it('falls back to the viewBox, keeping its aspect ratio for a missing side', () => {
    expect(mediaEnvironmentFor(root('<svg viewBox="0 0 400 200"/>'))).toMatchObject({ width: 400, height: 200 });
    expect(mediaEnvironmentFor(root('<svg width="100" viewBox="0 0 400 200"/>'))).toMatchObject({ width: 100, height: 50 });
    expect(mediaEnvironmentFor(root('<svg width="50%" viewBox="0 0 400 200"/>'))).toMatchObject({ width: 400, height: 200 });
  });
  it('falls back to the replaced-element default of 300 by 150', () => {
    expect(mediaEnvironmentFor(root('<svg/>'))).toMatchObject({ width: 300, height: 150 });
    expect(mediaEnvironmentFor(root('<svg width="400"/>'))).toMatchObject({ width: 400, height: 150 });
  });

  it('takes the viewport from a width and height in the style attribute over the attributes', () => {
    expect(mediaEnvironmentFor(root('<svg width="10" height="10" style="width:200px;height:100px"/>'))).toMatchObject({ width: 200, height: 100 });
    // A declaration wins over the attribute, and `auto` leaves the side unsized.
    expect(mediaEnvironmentFor(root('<svg width="10" style="width:auto"/>'))).toMatchObject({ width: 300, height: 150 });
    expect(mediaEnvironmentFor(root('<svg width="600" height="100" viewBox="0 0 200 100" style="width:auto"/>'))).toMatchObject({ width: 200, height: 100 });
    for (const word of ['initial', 'unset', 'inherit', 'revert']) {
      expect(mediaEnvironmentFor(root(`<svg width="600" height="100" viewBox="0 0 200 100" style="width:${word}"/>`)).width).toBe(200);
    }
  });

  it('sizes an em root as its percentages read it', () => {
    expect(mediaEnvironmentFor(root('<svg width="10em" height="5em" font-size="20"/>'))).toMatchObject({ width: 200, height: 100 });
  });

  it('sizes an em root by a font-size in its style attribute over the attribute', () => {
    expect(mediaEnvironmentFor(root('<svg width="20em" height="10em" font-size="10" style="font-size:20px"/>')))
      .toMatchObject({ width: 400, height: 200 });
    expect(mediaEnvironmentFor(root('<svg width="10em" height="5em" style="font-size: 30px !important; font-size: 20px"/>')))
      .toMatchObject({ width: 300, height: 150 });
  });
  it.each([
    ['width:120px;width:bogus;height:60px', { width: 120, height: 60 }],
    ['width:240px;width:revert-layer', { width: 100 }],
    ['font:30px sans-serif;width:10em', { width: 300 }],
  ])('cascades the root\'s own style %s as any element\'s', (style, size) => {
    expect(mediaEnvironmentFor(root(`<svg width="100" style="${style}"/>`))).toMatchObject(size);
  });
  it('answers media queries for a root whose font shorthand sizes it', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" width="10em" style="font: 30px sans-serif">'
      + '<style>@media (min-width: 200px) { svg { font-size: 40px !important } }</style><rect width="100%" height="10"/></svg>');
    expect((nodes[0] as SvgPathNode).path).toMatchObject({ width: 400 });
  });
  it('lets overrides win over everything derived', () => {
    expect(mediaEnvironmentFor(root('<svg width="10" height="20"/>'), { width: 1200, prefersColorScheme: 'dark' }))
      .toMatchObject({ width: 1200, height: 20, prefersColorScheme: 'dark' });
  });
  it('keeps the default for an override given as undefined', () => {
    expect(mediaEnvironmentFor(root('<svg width="10" height="20"/>'), { width: undefined, prefersColorScheme: undefined }))
      .toMatchObject({ width: 10, height: 20, prefersColorScheme: 'light' });
  });
});

describe('evaluateMediaQuery: features read as CSS tokens', () => {
  it('decodes escapes in a feature name, a unit, and a value', () => {
    expect(q('(min-\\77 idth: 600px)')).toBe(true);
    expect(q('(min-\\57 idth: 600P\\58 )')).toBe(true);
    expect(q('(min-width: 600p\\78 )')).toBe(true);
    expect(q('(orientation: l\\61ndscape)')).toBe(true);
  });
  it('decodes escapes in a media type and the keywords around it', () => {
    expect(q('scr\\65 en an\\64  (width > 1px)')).toBe(true);
    expect(q('n\\6ft print')).toBe(true);
    expect(q('(height > 1px) an\\64  (width > 1px)')).toBe(true);
    expect(q('screen and(width > 1px)')).toBe(false);
  });
  it('rejects a number CSS does not tokenize as one dimension', () => {
    expect(q('(min-width: 300.px)')).toBe(false);
    expect(q('(min-width: 300.5px)')).toBe(true);
    expect(q('(width > = 1px)')).toBe(false);
  });
  it('takes only a number written as an integer for an integer feature', () => {
    expect(q('(color: 8)')).toBe(true);
    expect(q('(color: +8)')).toBe(true);
    expect(q('(color: 8.0)')).toBe(false);
    expect(q('(color: 8e0)')).toBe(false);
  });
});

describe('evaluateMediaQuery: calculated values', () => {
  const at = (query: string, over: Partial<SvgMediaEnvironment> = {}): boolean => q(query, { width: 800, height: 400, ...over });
  it('calculates a length in any value position', () => {
    expect(at('(min-width: calc(40em + 100px))')).toBe(true);
    expect(at('(min-width: calc(40em + 161px))')).toBe(false);
    expect(at('(calc(100px * 7) < width <= CALC((1in + 4px) * 2 * (3 + 1)))')).toBe(true);
    expect(at('(width = max(50vw, min(800px, 100em), 1px))')).toBe(true);
    expect(at('(width: clamp(100px, 900px, 10in / 1.2))')).toBe(true);
    expect(at('(width < calc(1px * infinity))')).toBe(true);
  });
  it('calculates by every math function CSS has', () => {
    const px = (value: string) => at(`(width: ${value})`);
    for (const value of [
      'round(790px, 100px)', 'round(up, 701px, 100px)', 'round(down, 899px, 100px)', 'round(to-zero, 899px, 100px)', 'calc(800px + mod(18px, 9px))', 'calc(801px + rem(-7px, 2px))',
      'abs(-800px)', 'hypot(480px, 640px)', 'clamp(none, 800px, none)', 'calc(800px * sin(90deg))', 'calc(-800px * cos(pi))', 'calc(800px * tan(atan2(1px, 1px)))',
      'calc(800px * sin(asin(1)))', 'calc(100px * pow(2, 3))', 'calc(80px * sqrt(100))', 'calc(800px * log(8, 8))', 'calc(800px * exp(0))', 'calc(-800px * sign(-3px))', 'calc(1px * (1600px / 2px))',
    ]) expect([value, px(value)]).toEqual([value, true]);
  });
  it('calculates a ratio, a resolution, and an integer', () => {
    expect(at('(aspect-ratio: calc(1 + 1))')).toBe(true);
    expect(at('(aspect-ratio: calc(8 / 2) / max(1, 2))')).toBe(true);
    expect(at('(resolution: calc(48dpi + 0.5dppx))')).toBe(true);
    expect(at('(color: calc(17 / 2 - 0.6))')).toBe(true);
    expect(at('(color: calc(8.0))')).toBe(true);
  });
  it('is unknown for a calculation CSS rejects, even under not', () => {
    for (const value of [
      '1px + 1', '0 + 1px', '0', '1px * 1px', '1px / 1px', '1px + 1dppx', '1px +1px', '1px+ 1px', '1px/**/+ 1px', '1px, 2px', '', '1px + ', '(1px', '1px 2px',
      'spin(1) * 1px', 'sin(1px) * 1px', 'pow(2) * 1px', 'round(up) * 1px', '1foo',
    ]) {
      expect([value, at(`(min-width: calc(${value}))`), at(`not (min-width: calc(${value}))`)]).toEqual([value, false, false]);
    }
    expect(at('(min-width: clamp(1px, 2px))')).toBe(false);
    expect(at('(min-width: min(1px, 2))')).toBe(false);
  });
});

describe('evaluateMediaQuery: names spelled like Object.prototype members', () => {
  it('reads a feature or unit named constructor or __proto__ as unknown', () => {
    expect(() => q('(constructor)')).not.toThrow();
    expect(q('(constructor)')).toBe(false);
    expect(q('(min-constructor: 1px)')).toBe(false);
    expect(q('(__proto__: 1)')).toBe(false);
    expect(q('(constructor > 1px)')).toBe(false);
    expect(q('(min-resolution: 1constructor)')).toBe(false);
    expect(q('not all and (constructor)')).toBe(q('not all and (unknown-feature)'));
  });
});

describe('the viewport media queries and percentages read', () => {
  const read = (svg: string) => parseSvg(svg).nodes.find((n) => n.kind === 'path') as SvgPathNode;
  const widthOf = (n: SvgPathNode) => (n.path.kind === 'rect' ? n.path.width : NaN);

  it('is one viewport where a stylesheet sets the root font size an em side is of', () => {
    const rect = read('<svg xmlns="http://www.w3.org/2000/svg" width="20em" height="10em"><style>svg { font-size: 20px }'
      + ' @media (min-width: 350px) { rect { fill: #ff0000 } }</style><rect width="50%" height="10"/></svg>');
    // 20em of 20px is 400 wide, for the media query and the percentage alike.
    expect(widthOf(rect)).toBe(200);
    expect(rect.fill).toEqual({ kind: 'solid', color: '#ff0000' });
  });

  it('leaves a width the root\'s style sets to auto to its view box\'s ratio, for media queries too', () => {
    const rect = read('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="100" viewBox="0 0 200 100" style="width:auto">'
      + '<style>@media (min-width: 400px) { rect { fill: #ff0000 } }</style><rect width="10" height="10" fill="#0000ff"/></svg>');
    expect(rect.fill).toEqual({ kind: 'solid', color: '#0000ff' });
  });

  it('keeps an override of the media viewport winning for media queries', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="20em"><style>svg { font-size: 20px }'
      + ' @media (min-width: 350px) { rect { fill: #ff0000 } }</style><rect width="10" height="10" fill="#0000ff"/></svg>';
    const rect = parseSvg(svg, { media: { width: 100 } }).nodes.find((n) => n.kind === 'path') as SvgPathNode;
    expect(rect.fill).toEqual({ kind: 'solid', color: '#0000ff' });
  });
});
