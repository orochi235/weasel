import { describe, expect, it } from 'vitest';
import { parseUrlRef } from './color';
import { parseSvg } from '../read/parse';
import { isDeclarationHonored, isDeclarationInvalid, readProperty, READ_PROPERTIES } from './properties';
import { longhandsOf } from '../cascade/shorthands';
import type { SvgNode, SvgPathNode } from '../types';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const leafOf = (n: SvgNode): SvgNode => (n.kind === 'group' ? leafOf(n.children[0]) : n);

describe('a length with a unit CSS does not have', () => {
  it('is dropped, so a lower-ranked stroke-width stands', () => {
    const { nodes } = parse('<path d="M0 0L9 9" stroke="#000" stroke-width="4" style="stroke-width: 20xp"/>');
    expect((leafOf(nodes[0]) as SvgPathNode).stroke).toMatchObject({ width: 4 });
  });

  it('is invalid for every length reader, where a real unit it does not convert is not', () => {
    for (const prop of ['stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'font-size', 'letter-spacing', 'baseline-shift']) {
      expect(isDeclarationInvalid(prop, '20xp'), prop).toBe(true);
      expect(readProperty(prop as 'stroke-width', '20xp'), prop).toBeUndefined();
      expect(isDeclarationInvalid(prop, '20cqw'), prop).toBe(false);
    }
    expect(isDeclarationHonored('stroke-width', '20xp')).toBe(false);
  });
});

describe('a dash list with an empty entry', () => {
  it.each(['8,,3', ',8 3', '8 3,', '8, ,3'])('is invalid as %s, so a lower-ranked dash list stands', (v) => {
    expect(isDeclarationInvalid('stroke-dasharray', v)).toBe(true);
    expect(isDeclarationHonored('stroke-dasharray', v)).toBe(false);
    const { nodes } = parse(`<path d="M0 0L9 9" stroke="#000" stroke-dasharray="4 2" style="stroke-dasharray: ${v}"/>`);
    expect((leafOf(nodes[0]) as SvgPathNode).stroke).toMatchObject({ dash: [4, 2] });
  });

  it('still reads commas and spaces mixed between entries', () => {
    expect(readProperty('stroke-dasharray', '8 , 3,2 1')).toEqual([8, 3, 2, 1]);
  });
});

describe('a text-decoration line CSS rejects', () => {
  it.each(['none underline', 'underline none', 'underline underline', 'none none'])('is invalid as %s', (v) => {
    expect(isDeclarationInvalid('text-decoration-line', v)).toBe(true);
    expect(isDeclarationHonored('text-decoration-line', v)).toBe(false);
    expect(readProperty('text-decoration-line', v)).toBeUndefined();
    expect(longhandsOf('text-decoration', v)).toBeNull();
  });

  it('lets a lower-ranked line-through stand under none underline', () => {
    const { nodes } = parse('<text text-decoration="line-through" style="text-decoration: none underline">a</text>');
    const text = leafOf(nodes[0]) as SvgNode & { style?: Record<string, unknown> };
    expect(text.style).toMatchObject({ strikethrough: true });
    expect(text.style?.underline).toBeUndefined();
  });

  it('still takes none beside a color', () => {
    expect(longhandsOf('text-decoration', 'none red')).toContainEqual(['text-decoration-color', 'red']);
  });

  it('is invalid with a word that is no line, style, thickness, or color, so a lower-ranked underline stands', () => {
    expect(longhandsOf('text-decoration', 'underlin')).toBeNull();
    expect(longhandsOf('text-decoration', 'underline wavy dotted')).toBeNull();
    expect(longhandsOf('text-decoration', 'underline wavy rgb(255, 0, 0) 2px')).toEqual([
      ['text-decoration-line', 'underline'], ['text-decoration-style', 'wavy'], ['text-decoration-color', 'rgb(255, 0, 0)'], ['text-decoration-thickness', '2px'],
    ]);
    const { nodes } = parse('<text text-decoration="underline" style="text-decoration: underlin">a</text>');
    const text = leafOf(nodes[0]) as SvgNode & { style?: Record<string, unknown> };
    expect(text.style).toMatchObject({ underline: true });
  });

  it.each(['text-decoration-line: red', 'text-decoration-style: red', 'text-decoration-color: wavy', 'text-decoration-thickness: red'])(
    'passes over %s, no value of that longhand', (css) => {
      const { nodes, warnings } = parse(`<text style="text-decoration: underline; ${css}">a</text>`);
      expect((leafOf(nodes[0]) as SvgNode & { style?: Record<string, unknown> }).style).toMatchObject({ underline: true });
      expect(warnings).toEqual([expect.stringContaining('is not a valid text-decoration-')]);
    });
});

describe('a font-variant shorthand CSS rejects', () => {
  it.each(['small-caps normal', 'normal small-caps', 'none small-caps', 'small-caps small-caps', 'small-caps unicase', 'small-cap',
    'common-ligatures no-common-ligatures', 'lining-nums swash(a) swash(b)', 'styleset()',
    'styleset(a,)', 'character-variant(a b)', 'stylistic(a,b)', 'swash(inherit)', 'blur(2px)'])(
    'is invalid as %s', (v) => {
      expect(isDeclarationInvalid('font-variant', v)).toBe(true);
      expect(readProperty('font-variant', v)).toBeUndefined();
    });

  it('lets a lower-ranked small-caps stand', () => {
    const { nodes } = parse('<text font-variant="small-caps" style="font-variant: small-caps normal">a</text>');
    const text = leafOf(nodes[0]) as SvgNode & { style?: Record<string, unknown> };
    expect(text.style).toMatchObject({ fontVariantCaps: 'small-caps' });
  });

  const inSmallCaps = (style: string) => {
    const { nodes, warnings } = parse(`<text font-variant="small-caps">a<tspan style="${style}">b</tspan></text>`);
    const text = leafOf(nodes[0]) as SvgNode & { runs?: { fontVariantCaps?: string }[] };
    return { caps: text.runs?.[1]?.fontVariantCaps, warnings: warnings.length };
  };

  it('resets small caps by any valid value naming no caps', () => {
    expect(inSmallCaps('font-variant:none')).toEqual({ caps: 'normal', warnings: 1 });
    expect(inSmallCaps('font-variant:common-ligatures')).toEqual({ caps: 'normal', warnings: 1 });
    expect(inSmallCaps('font-variant:STYLISTIC(a) ruby')).toMatchObject({ caps: 'normal' });
  });

  it('keeps inherited small caps under a word the property does not have', () => {
    expect(inSmallCaps('font-variant:small-cap').caps).toBeUndefined();
    expect(inSmallCaps('font-variant-caps:none').caps).toBeUndefined();
    expect(inSmallCaps('font-variant-caps:ruby').caps).toBeUndefined();
  });
});

describe('a math function in a numeric property', () => {
  it.each(['opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity', 'stroke-miterlimit', 'font-weight'])(
    'keeps its place in the cascade for %s', (prop) => {
      expect(isDeclarationInvalid(prop, 'calc(0.5 + 1)')).toBe(false);
      expect(isDeclarationInvalid(prop, 'bogus')).toBe(true);
    },
  );

  it('outranks a presentation attribute it cannot be read in place of', () => {
    const { nodes } = parse('<style>path { fill-opacity: calc(0.5) }</style><path d="M0 0h9v9z" fill="#f00" fill-opacity="0.2"/>');
    expect((leafOf(nodes[0]) as SvgPathNode).fill).not.toMatchObject({ opacity: 0.2 });
  });
});

describe('font-style', () => {
  it('drops a misspelled style, so a lower-ranked italic stands', () => {
    expect(isDeclarationInvalid('font-style', 'itallic')).toBe(true);
    const { nodes } = parse('<text font-style="italic" style="font-style: itallic">a</text>');
    expect((leafOf(nodes[0]) as SvgNode & { style?: Record<string, unknown> }).style).toMatchObject({ fontStyle: 'italic' });
  });

  it('reads an oblique with an angle as italic, and keeps it valid', () => {
    expect(isDeclarationInvalid('font-style', 'oblique 10deg')).toBe(false);
    expect(isDeclarationInvalid('font-style', 'oblique bogus')).toBe(true);
    const warnings: string[] = [];
    expect(readProperty('font-style', 'Oblique 10deg', (w) => warnings.push(w))).toBe('italic');
    expect(warnings).toHaveLength(1);
  });
});

describe('text-transform', () => {
  it('drops a misspelled transform, so a lower-ranked uppercase stands', () => {
    expect(isDeclarationInvalid('text-transform', 'upper-case')).toBe(true);
    const { nodes } = parse('<text text-transform="uppercase" style="text-transform: upper-case">a</text>');
    expect((leafOf(nodes[0]) as SvgNode & { style?: Record<string, unknown> }).style).toMatchObject({ textTransform: 'uppercase' });
  });

  it.each(['uppercase lowercase', 'none uppercase', 'full-width full-width', 'math-auto uppercase'])('is invalid as %s', (v) => {
    expect(isDeclarationInvalid('text-transform', v)).toBe(true);
  });

  it('reads the case out of a combination CSS allows, warning of the rest', () => {
    const warnings: string[] = [];
    expect(readProperty('text-transform', 'full-width Uppercase', (w) => warnings.push(w))).toBe('uppercase');
    expect(warnings).toHaveLength(1);
    expect(isDeclarationInvalid('text-transform', 'full-width uppercase')).toBe(false);
  });
});

describe('display', () => {
  it('drops an unknown display, so a lower-ranked none keeps the element hidden', () => {
    expect(isDeclarationInvalid('display', 'bogus')).toBe(true);
    expect(parse('<rect width="5" height="5" display="none" style="display: bogus"/>').nodes).toEqual([]);
  });

  it.each(['block', 'inline-block', 'block flow', 'inline flow-root list-item', 'contents', 'table-cell'])(
    'keeps %s, which CSS has', (v) => {
      expect(isDeclarationInvalid('display', v)).toBe(false);
    },
  );

  it.each(['none block', 'block block', 'table-cell block', 'block inline'])('is invalid as %s', (v) => {
    expect(isDeclarationInvalid('display', v)).toBe(true);
  });
});

describe('a blank attribute', () => {
  it('is no value of any property, so what is inherited stands', () => {
    for (const prop of Object.keys(READ_PROPERTIES)) {
      expect(isDeclarationHonored(prop, ''), prop).toBe(false);
      if (prop !== 'font-family') expect(isDeclarationInvalid(prop, ''), prop).toBe(true);
    }
    const { nodes } = parse('<g stroke="black" stroke-dasharray="8 3"><path d="M0 0h9" stroke-dasharray=""/></g>');
    expect((leafOf(nodes[0]) as SvgPathNode).stroke?.dash).toEqual([8, 3]);
  });
});

describe('a paint-server reference with a fallback', () => {
  it('is invalid when the fallback is not a color or none', () => {
    for (const prop of ['fill', 'stroke']) {
      expect(isDeclarationInvalid(prop, 'url(#missing) bogus'), prop).toBe(true);
      expect(isDeclarationHonored(prop, 'url(#missing) bogus'), prop).toBe(false);
      expect(isDeclarationInvalid(prop, 'url(#a) url(#b)'), prop).toBe(true);
    }
    const { nodes } = parse('<path d="M0 0h9v9z" fill="#00ff00" style="fill: url(#missing) bogus"/>');
    expect((leafOf(nodes[0]) as SvgPathNode).fill).toMatchObject({ color: '#00ff00' });
  });

  it('keeps the reference under a fallback function it cannot read, but does not honor it', () => {
    expect(isDeclarationInvalid('fill', 'url(#a) color(display-p3 9 9 9 / bad)')).toBe(true);
    expect(isDeclarationInvalid('fill', 'url(#a) rgb(from red r g b)')).toBe(false);
    expect(isDeclarationHonored('fill', 'url(#a) rgb(from red r g b)')).toBe(false);
    expect(isDeclarationHonored('fill', 'url(#a) color(display-p3 0.2 0.3 0.4)')).toBe(true);
    expect(isDeclarationHonored('fill', 'url(#a) red')).toBe(true);
    expect(isDeclarationHonored('fill', 'url(#a) none')).toBe(true);
  });
});

it('reports external marker references on every marker longhand', () => {
  for (const prop of ['marker-start', 'marker-mid', 'marker-end'] as const) {
    const warnings: string[] = [];
    expect(readProperty(prop, 'url(other.svg#arrow)', (warning) => warnings.push(warning))).toBeUndefined();
    expect(warnings).toEqual([expect.stringContaining('outside this document')]);
  }
});

it('reports that font-variant none cannot suppress ligatures', () => {
  expect(isDeclarationHonored('font-variant', 'none')).toBe(false);
  expect(isDeclarationHonored('font-variant', 'normal')).toBe(true);
});

describe('escaped paint URLs', () => {
  it.each([
    String.raw`url("#my\2d gradient")`,
    String.raw`url(#my\2d gradient)`,
    String.raw`url("\23 my-gradient")`,
  ])('decodes the fragment in %s and keeps the fallback source', (url) => {
    expect(parseUrlRef(`${url} currentColor`)).toEqual({ id: 'my-gradient', rest: 'currentColor' });
  });

  it('keeps external URLs external and rejects malformed unquoted URLs', () => {
    expect(parseUrlRef(String.raw`url(other\2e svg#id)`)).toEqual({ id: null, rest: '' });
    expect(parseUrlRef('url(#missing close)')).toBeNull();
    expect(parseUrlRef(String.raw`url(#escaped\)`)).toBeNull();
  });
});

it.each(['oblique 120deg', 'oblique -101grad', 'oblique 2rad', 'oblique .3turn'])(
  'rejects an out-of-range font angle %s', (value) => {
    expect(isDeclarationInvalid('font-style', value)).toBe(true);
  },
);

it.each(['0%', '0turn', '-1', '-2em'])('rejects an invalid tab size %s', (value) => {
  expect(isDeclarationInvalid('tab-size', value)).toBe(true);
});

it.each(['0em', 'calc(0px)', 'calc(-1px)'])('reads zero tab size %s without warning', (value) => {
  const warnings: string[] = [];
  expect(readProperty('tab-size', value, (warning) => warnings.push(warning))).toBe(0);
  expect(warnings).toEqual([]);
});

it('silently accepts zero word spacing written with an exponent', () => {
  expect(parse('<text word-spacing="0e0px">a</text>').warnings).toEqual([]);
});

it.each(['rgb(bogus)', 'url(#g) blur(2px)'])('keeps a lower-ranked fill under %s', (value) => {
  const { nodes } = parse(`<path d="M0 0h9v9z" fill="blue" style="fill: ${value}"/>`);
  expect((leafOf(nodes[0]) as SvgPathNode).fill).toMatchObject({ color: '#0000ff' });
});

it('rejects filter functions in decoration and numeric properties', () => {
  expect(longhandsOf('text-decoration', 'underline blur(2px)')).toBeNull();
  expect(isDeclarationInvalid('stroke-width', 'blur(2px)')).toBe(true);
  expect(isDeclarationInvalid('stop-color', 'rgb(bogus)')).toBe(true);
});
