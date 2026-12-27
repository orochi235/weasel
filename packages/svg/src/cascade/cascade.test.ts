import { describe, it, expect } from 'vitest';
import { boundsOfPath } from '@weasel-js/core';
import type { SvgGroupNode, SvgPathNode, SvgTextNode } from '../types';
import {
  bindStylesheets, declaredOf, deriveStyle, EMPTY_STYLE, ownProp, parseDeclarations, parseStylesheet, resolveCurrentColor, specificity,
} from './cascade';
import { DEFAULT_MEDIA_ENVIRONMENT } from '../stylesheets/media';
import { parseSvg } from '../read/parse';

/** Parse an SVG string and return a lookup by element id. */
function els(svg: string): (id: string) => Element {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  return (id) => {
    const found = doc.getElementById(id);
    if (!found) throw new Error(`no #${id}`);
    return found;
  };
}

describe('deriveStyle', () => {
  it('folds an element own fill onto the parent cascade', () => {
    const get = els('<svg><rect id="r" fill="#ff0000"/></svg>');
    const style = deriveStyle(EMPTY_STYLE, get('r'));
    expect(style['fill']).toBe('#ff0000');
  });

  it('own value overrides an inherited value', () => {
    const get = els('<svg id="s" fill="#000000"><rect id="r" fill="#ff0000"/></svg>');
    const parent = deriveStyle(EMPTY_STYLE, get('s'));
    const style = deriveStyle(parent, get('r'));
    expect(style['fill']).toBe('#ff0000');
  });

  it('absent property keeps the parent value (and returns the same object)', () => {
    const get = els('<svg id="s" fill="#00ff00"><g id="g"/></svg>');
    const parent = deriveStyle(EMPTY_STYLE, get('s'));
    const style = deriveStyle(parent, get('g'));
    expect(style['fill']).toBe('#00ff00');
    expect(style).toBe(parent); // no own inheritable attrs → no clone
  });

  it('the `inherit` keyword keeps the parent value', () => {
    const get = els('<svg id="s" fill="#00ff00"><rect id="r" fill="inherit"/></svg>');
    const parent = deriveStyle(EMPTY_STYLE, get('s'));
    const style = deriveStyle(parent, get('r'));
    expect(style['fill']).toBe('#00ff00');
  });

  it('resolves to the nearest ancestor across multiple levels', () => {
    const get = els('<svg id="s" fill="#111111"><g id="g" fill="#222222"><rect id="r"/></g></svg>');
    const a = deriveStyle(EMPTY_STYLE, get('s'));
    const b = deriveStyle(a, get('g'));
    const c = deriveStyle(b, get('r'));
    expect(c['fill']).toBe('#222222');
  });

  it('style="" beats the presentation attribute on the same element', () => {
    const get = els('<svg><rect id="r" fill="#111111" style="fill:#999999"/></svg>');
    const style = deriveStyle(EMPTY_STYLE, get('r'));
    expect(style['fill']).toBe('#999999');
  });

  it('inherits letter-spacing from an ancestor <g> into a <text>', () => {
    const get = els('<svg><g id="g" letter-spacing="3"><text id="t">hi</text></g></svg>');
    const parent = deriveStyle(EMPTY_STYLE, get('g'));
    const style = deriveStyle(parent, get('t'));
    expect(style['letter-spacing']).toBe('3');
  });

  it('inherits text-decoration from an ancestor <g> into a <text>', () => {
    const get = els('<svg><g id="g" text-decoration="underline"><text id="t">hi</text></g></svg>');
    const parent = deriveStyle(EMPTY_STYLE, get('g'));
    const style = deriveStyle(parent, get('t'));
    expect(style['text-decoration-line']).toBe('underline');
  });
});

describe('parseDeclarations', () => {
  it('extracts declarations, trimmed, with property names lowercased', () => {
    expect(parseDeclarations('fill: #abcabc ; STROKE:#000')).toEqual([
      { prop: 'fill', value: '#abcabc', important: false },
      { prop: 'stroke', value: '#000', important: false },
    ]);
  });
  it('reads !important, with or without inner whitespace', () => {
    expect(parseDeclarations('fill:red !important;stroke:blue! IMPORTANT')).toEqual([
      { prop: 'fill', value: 'red', important: true },
      { prop: 'stroke', value: 'blue', important: true },
    ]);
  });
  it('does not split inside parentheses or quotes', () => {
    expect(parseDeclarations(`fill:url("a;b");font-family:'x;y', serif`)).toEqual([
      { prop: 'fill', value: 'url("a;b")', important: false },
      { prop: 'font-family', value: "'x;y', serif", important: false },
    ]);
  });
  it('drops declarations with no colon or an empty value, and strips comments', () => {
    expect(parseDeclarations('garbage; fill:; /* c */ stroke: /* d */ red')).toEqual([
      { prop: 'stroke', value: 'red', important: false },
    ]);
  });
});

describe('specificity', () => {
  it('counts ids, classes/attributes/pseudo-classes, and types', () => {
    expect(specificity('rect')).toEqual([0, 0, 1]);
    expect(specificity('.a')).toEqual([0, 1, 0]);
    expect(specificity('#x')).toEqual([1, 0, 0]);
    expect(specificity('svg|rect')).toEqual([0, 0, 1]);
    expect(specificity('*|rect')).toEqual([0, 0, 1]);
    expect(specificity('|rect.a')).toEqual([0, 1, 1]);
    expect(specificity('rect[xlink|href]')).toEqual([0, 1, 1]);
    expect(specificity('g > rect.a[fill="#f00"]:first-child')).toEqual([0, 3, 2]);
    expect(specificity('*')).toEqual([0, 0, 0]);
    expect(specificity('g#x .a .b rect')).toEqual([1, 2, 2]);
  });
  it('does not count characters inside attribute values', () => {
    expect(specificity('[data-k="#a.b c"]')).toEqual([0, 1, 0]);
  });
  it('takes :not / :is from their most specific argument and :where as zero', () => {
    expect(specificity(':not(#a, .b)')).toEqual([1, 0, 0]);
    expect(specificity('rect:is(.a, g .b .c)')).toEqual([0, 2, 2]);
    expect(specificity(':where(#a) rect')).toEqual([0, 0, 1]);
  });
  it('adds the most specific selector of an :nth-child(… of S) to its own pseudo-class', () => {
    expect(specificity(':nth-child(2n of #a, .b)')).toEqual([1, 1, 0]);
    expect(specificity('rect:nth-last-child(odd of .a)')).toEqual([0, 2, 1]);
    expect(specificity(':nth-child(2n+1)')).toEqual([0, 1, 0]);
  });
});

describe('parseStylesheet', () => {
  it('splits comma lists into one rule per selector, in source order', () => {
    const rules = parseStylesheet('.a, #b { fill: red } rect{stroke:blue}');
    expect(rules.map((r) => r.selector)).toEqual(['.a', '#b', 'rect']);
    expect(rules[0].declarations).toEqual([{ prop: 'fill', value: 'red', important: false }]);
    expect(rules[0].order).toBeLessThan(rules[2].order);
  });
  it('skips comments, CDATA / HTML comment markers, and at-rules', () => {
    const rules = parseStylesheet(`<![CDATA[ <!--
      @charset "utf-8";
      @import url(x.css);
      /* .gone { fill: red } */
      @media print { .p { fill: red } }
      @font-face { font-family: X; src: url(x.woff) }
      .kept { fill: #00f }
    --> ]]>`);
    expect(rules.map((r) => r.selector)).toEqual(['.kept']);
  });
  it('ignores a nested block inside a rule body', () => {
    const rules = parseStylesheet('.a { fill: red; &:hover { fill: blue } stroke: green }');
    expect(rules[0].declarations.map((d) => d.prop)).toEqual(['fill', 'stroke']);
  });
});

describe('stylesheet cascade', () => {
  const svg = (style: string, body: string): string =>
    `<svg xmlns="http://www.w3.org/2000/svg"><style>${style}</style>${body}</svg>`;

  it('applies a class rule', () => {
    const get = els(svg('.cls-1{fill:#f00}', '<rect id="r" class="cls-1"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });

  it('a stylesheet rule beats the presentation attribute', () => {
    const get = els(svg('rect{fill:#f00}', '<rect id="r" fill="#0f0"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });

  it('inline style beats any stylesheet rule', () => {
    const get = els(svg('#r{fill:#f00}', '<rect id="r" style="fill:#00f"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#00f');
  });

  it('higher specificity wins regardless of source order', () => {
    const get = els(svg('#r{fill:#f00} .a{fill:#0f0} rect{fill:#00f}', '<rect id="r" class="a"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });

  it('equal specificity resolves by source order, across <style> elements', () => {
    const get = els(
      '<svg xmlns="http://www.w3.org/2000/svg"><style>.a{fill:#f00}</style>'
        + '<rect id="r" class="a b"/><style>.b{fill:#0f0}</style></svg>',
    );
    expect(ownProp(get('r'), 'fill')).toBe('#0f0');
  });

  it('!important in a rule beats normal inline style', () => {
    const get = els(svg('.a{fill:#f00 !important}', '<rect id="r" class="a" style="fill:#00f"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });

  it('!important inline beats !important in a rule', () => {
    const get = els(svg('#r{fill:#f00 !important}', '<rect id="r" style="fill:#00f !important"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#00f');
  });

  it('an !important rule of lower specificity beats a normal one of higher', () => {
    const get = els(svg('rect{fill:#f00 !important} #r{fill:#0f0}', '<rect id="r"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });

  it('within one declaration block the later declaration wins', () => {
    const get = els(svg('', '<rect id="r" style="fill:#f00; fill:#0f0"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#0f0');
  });

  it('matches descendant, child, attribute, and type selectors', () => {
    const get = els(svg(
      'g.outer rect{fill:#111} g > circle{fill:#222} [data-k="v"]{stroke:#333}',
      '<g class="outer"><g><rect id="r"/><circle id="c"/></g></g><circle id="c2" data-k="v"/>',
    ));
    expect(ownProp(get('r'), 'fill')).toBe('#111');
    expect(ownProp(get('c'), 'fill')).toBe('#222');
    expect(ownProp(get('c2'), 'fill')).toBeNull();
    expect(ownProp(get('c2'), 'stroke')).toBe('#333');
  });

  it('skips a selector the engine cannot match without dropping the rest of the list', () => {
    const get = els(svg('rect::before, .a{fill:#f00} :bogus(1){fill:#0f0}', '<rect id="r" class="a"/>'));
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });

  it('a class-matched fill inherits through a group', () => {
    const get = els(svg('.g{fill:#f00}', '<g id="g" class="g"><rect id="r"/></g>'));
    const parent = deriveStyle(EMPTY_STYLE, get('g'));
    expect(deriveStyle(parent, get('r'))['fill']).toBe('#f00');
  });

  it('reads a <style> of SVG, of XHTML, or of no namespace, and of no other', () => {
    const fill = (style: string, root = 'xmlns="http://www.w3.org/2000/svg"') => ownProp(els(`<svg ${root}>${style}<rect id="r"/></svg>`)('r'), 'fill');
    expect(fill('<s:style xmlns:s="http://www.w3.org/2000/svg">rect{fill:red}</s:style>')).toBe('red');
    expect(fill('<h:style xmlns:h="http://www.w3.org/1999/xhtml">rect{fill:red}</h:style>')).toBe('red');
    expect(fill('<style>rect{fill:red}</style>', '')).toBe('red');
    expect(fill('<app:style xmlns:app="urn:app">rect{fill:red}</app:style>')).toBeNull();
  });
  it('ignores a <style> whose type is not CSS', () => {
    const get = els(
      '<svg xmlns="http://www.w3.org/2000/svg"><style type="text/less">.a{fill:#f00}</style>'
        + '<rect id="r" class="a"/></svg>',
    );
    expect(ownProp(get('r'), 'fill')).toBeNull();
  });
});

describe('setsOwn', () => {
  it('takes color: currentColor for the parent\'s color, so a run under it keeps the text\'s fill', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><text y="9" color="red" fill="currentColor">a<tspan color="currentColor" font-weight="bold">b</tspan></text></svg>');
    expect((nodes[0] as SvgTextNode).runs?.find((r) => r.text === 'b')).toEqual({ text: 'b', bold: true });
  });
});

describe('bindStylesheets', () => {
  it('reads an element already read under the rules bound since', () => {
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"><style>rect { fill: red } @media (min-width: 500px) { rect { fill: blue } }</style><rect/></svg>', 'image/svg+xml');
    const rect = doc.querySelector('rect')!;
    const fills = [100, 600].map((width) => {
      bindStylesheets(doc, { width });
      return ownProp(rect, 'fill');
    });
    expect(fills).toEqual(['red', 'blue']);
  });
});

describe('ownProp', () => {
  it('prefers style="" over the attribute', () => {
    const get = els('<svg><rect id="r" fill="#111111" style="fill:#999999"/></svg>');
    expect(ownProp(get('r'), 'fill')).toBe('#999999');
  });
  it('falls back to the attribute', () => {
    const get = els('<svg><rect id="r" fill="#111111"/></svg>');
    expect(ownProp(get('r'), 'fill')).toBe('#111111');
  });
});

describe('a CSS-wide keyword on a property that does not inherit', () => {
  const leafOf = (body: string): SvgPathNode =>
    (parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0] as SvgGroupNode).children[0] as SvgPathNode;

  it('takes the parent’s value for `inherit`', () => {
    expect(leafOf('<g opacity="0.5"><rect width="1" height="1" opacity="inherit"/></g>').opacity).toBe(0.5);
    expect(leafOf('<g style="opacity:0.25"><rect width="1" height="1" style="opacity:inherit"/></g>').opacity).toBe(0.25);
  });

  it('takes the initial value for the others', () => {
    expect(leafOf('<g opacity="0.5"><rect width="1" height="1" opacity="initial"/></g>').opacity).toBeUndefined();
    expect(leafOf('<g opacity="0.5"><rect width="1" height="1" opacity="unset"/></g>').opacity).toBeUndefined();
  });

  it('reads a stop’s `stop-color: inherit` as its gradient’s', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g" stop-color="#ff0000">'
      + '<stop offset="0" stop-color="inherit"/><stop offset="1" stop-color="#0000ff"/></linearGradient>'
      + '<rect width="1" height="1" fill="url(#g)"/></svg>';
    const { nodes, warnings } = parseSvg(svg);
    expect((nodes[0] as SvgPathNode).fill).toMatchObject({ paint: { stops: [{ color: '#ff0000' }, { color: '#0000ff' }] } });
    expect(warnings).toEqual([]);
  });
});

describe('resolveCurrentColor', () => {
  it('resolves currentColor to the cascade color', () => {
    expect(resolveCurrentColor('currentColor', { color: '#00ff00' })).toBe('#00ff00');
  });
  it('is case-insensitive and trims', () => {
    expect(resolveCurrentColor('  CURRENTCOLOR ', { color: '#00ff00' })).toBe('#00ff00');
  });
  it('defaults to black when color is unset', () => {
    expect(resolveCurrentColor('currentColor', EMPTY_STYLE)).toBe('#000000');
  });
  it('resolves a currentColor fallback after a url() reference', () => {
    expect(resolveCurrentColor('url(#missing) currentColor', { color: '#ff0000' })).toBe('url(#missing) #ff0000');
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><g color="red"><rect width="1" height="1" fill="url(#missing) currentColor"/></g></svg>');
    expect(((nodes[0] as SvgGroupNode).children[0] as SvgPathNode).fill).toEqual({ kind: 'solid', color: '#ff0000' });
  });
  it('passes other values through unchanged', () => {
    expect(resolveCurrentColor('#123456', { color: '#00ff00' })).toBe('#123456');
  });
  it('returns null for null input', () => {
    expect(resolveCurrentColor(null, EMPTY_STYLE)).toBeNull();
  });
});

describe('parseStylesheet conditional at-rules', () => {
  it('evaluates @media against the context environment', () => {
    const css = '@media (prefers-color-scheme: dark) { .d { fill: red } } .x { fill: blue }';
    expect(parseStylesheet(css).map((r) => r.selector)).toEqual(['.x']);
    const dark = parseStylesheet(css, 0, { media: { ...DEFAULT_MEDIA_ENVIRONMENT, prefersColorScheme: 'dark' } });
    expect(dark.map((r) => r.selector)).toEqual(['.d', '.x']);
    expect(dark.map((r) => r.order)).toEqual([0, 1]);
  });
  it('reports a leading @import and ignores one after a rule, as CSS does', () => {
    const warnings: string[] = [];
    parseStylesheet('@charset "utf-8"; @import "a.css"; .x { fill: red } @import "b.css";', 0, {
      onWarn: (m) => warnings.push(m),
    });
    expect(warnings).toEqual(['@import "a.css" is not fetched; its rules do not apply']);
  });
  it('answers @supports selector() only through the context', () => {
    const css = '@supports selector(a > b) { .s { fill: red } }';
    expect(parseStylesheet(css)).toEqual([]);
    expect(parseStylesheet(css, 0, { selector: () => true }).map((r) => r.selector)).toEqual(['.s']);
  });
});

describe('cascade layers', () => {
  const fill = (css: string, attrs = ''): string | null => {
    const get = els(`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style><rect id="r" ${attrs}/></svg>`);
    return ownProp(get('r'), 'fill');
  };

  it('applies the rules inside a layer', () => {
    expect(fill('@layer base { rect { fill: #f00 } }')).toBe('#f00');
  });
  it('ranks unlayered rules above layered ones, whatever their specificity', () => {
    expect(fill('#r { fill: #f00 } rect { fill: #0f0 }')).toBe('#f00');
    expect(fill('@layer a { #r { fill: #f00 } } rect { fill: #0f0 }')).toBe('#0f0');
    expect(fill('rect { fill: #0f0 } @layer a { #r { fill: #f00 } }')).toBe('#0f0');
  });
  it('rolls revert-layer back to the layer below, and revert past every author rule', () => {
    expect(fill('@layer a { rect { fill: #f00 } } @layer b { rect { fill: revert-layer } }')).toBe('#f00');
    expect(fill('@layer a { rect { fill: #f00 } } rect { fill: revert-layer }', 'fill="#00f"')).toBe('#f00');
    expect(fill('rect { fill: revert-layer }', 'fill="#00f"')).toBe('#00f');
    expect(fill('rect { fill: #f00 }', 'fill="#00f" style="fill: revert-layer"')).toBe('#f00');
    expect(fill('@layer a { rect { fill: #f00 } } rect { fill: revert }', 'fill="#00f"')).toBeNull();
  });
  it('rolls an !important revert-layer back past both importances of its own layer', () => {
    expect(fill('@layer a { rect { fill: #f00; fill: revert-layer !important } }', 'fill="#00f"')).toBe('#00f');
    expect(fill('@layer a { rect { fill: #0f0 } } @layer b { rect { fill: #f00; fill: revert-layer !important } }')).toBe('#0f0');
    expect(fill('@layer a { rect { fill: revert-layer !important } } rect { fill: #f00 }', 'fill="#00f"')).toBe('#00f');
    expect(fill('@layer a { rect { fill: #0f0 !important } } @layer b { rect { fill: revert-layer !important } }')).toBe('#0f0');
  });
  it('rolls an !important revert-layer in a style attribute back to the rules', () => {
    const inline = 'fill="#00f" style="fill: #f00; fill: #ff0 !important; fill: revert-layer !important"';
    expect(fill('', inline)).toBe('#00f');
    expect(fill('rect { fill: #0f0 }', inline)).toBe('#0f0');
    expect(fill('rect { fill: #0f0 !important }', inline)).toBe('#0f0');
  });
  it('lets a revert child take its parent paint', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><g fill="#ff0000"><rect width="5" height="5" style="fill: revert"/></g></svg>');
    expect(((nodes[0] as SvgGroupNode).children[0] as SvgPathNode).fill).toMatchObject({ kind: 'solid', color: '#ff0000' });
  });
  it('ranks a later layer above an earlier one', () => {
    expect(fill('@layer a { #r { fill: #f00 } } @layer b { rect { fill: #0f0 } }')).toBe('#0f0');
  });
  it('orders layers by the @layer statement', () => {
    expect(fill('@layer b, a; @layer a { rect { fill: #f00 } } @layer b { #r { fill: #0f0 } }')).toBe('#f00');
  });
  it('keeps a reopened layer at its first position', () => {
    expect(fill('@layer a { rect { fill: #f00 } } @layer b { rect { fill: #0f0 } } @layer a { #r { fill: #00f } }'))
      .toBe('#0f0');
  });
  it('ranks a layer\'s own rules above its sublayers, and sublayers in their own order', () => {
    expect(fill('@layer a { rect { fill: #0f0 } @layer x { #r { fill: #f00 } } }')).toBe('#0f0');
    expect(fill('@layer a { @layer x { #r { fill: #f00 } } @layer y { rect { fill: #0f0 } } }')).toBe('#0f0');
    expect(fill('@layer a.y, a.x; @layer a { @layer x { rect { fill: #f00 } } @layer y { #r { fill: #0f0 } } }'))
      .toBe('#f00');
  });
  it('reopens a nested layer by its dotted name', () => {
    expect(fill('@layer a { @layer x { #r { fill: #f00 } } } @layer b { rect { fill: #0f0 } } @layer a.x { #r { fill: #00f } }'))
      .toBe('#0f0');
    expect(fill('@layer a { @layer x { rect { fill: #f00 } } } @layer a.x { #r { fill: #00f } }')).toBe('#00f');
  });
  it('gives every anonymous layer its own place', () => {
    expect(fill('@layer { #r { fill: #f00 } } @layer { rect { fill: #0f0 } }')).toBe('#0f0');
    expect(fill('@layer { #r { fill: #f00 } } rect { fill: #0f0 }')).toBe('#0f0');
  });
  it('reverses layer order for !important', () => {
    expect(fill('@layer a { rect { fill: #f00 !important } } @layer b { rect { fill: #0f0 !important } }')).toBe('#f00');
    expect(fill('@layer a { rect { fill: #f00 !important } } #r { fill: #0f0 !important }')).toBe('#f00');
    expect(fill('@layer a { @layer x { rect { fill: #f00 !important } } #r { fill: #0f0 !important } }')).toBe('#f00');
    expect(fill('@layer a { rect { fill: #f00 !important } }', 'style="fill: #00f"')).toBe('#f00');
  });
  it('keeps specificity and source order inside a layer for !important', () => {
    expect(fill('@layer a { #r { fill: #f00 !important } rect { fill: #0f0 !important } }')).toBe('#f00');
    expect(fill('@layer a { rect { fill: #f00 !important } rect { fill: #0f0 !important } }')).toBe('#0f0');
  });
  it('ranks inline style above every layer', () => {
    expect(fill('@layer a { #r { fill: #f00 } }', 'style="fill: #00f"')).toBe('#00f');
    expect(fill('@layer a { #r { fill: #f00 !important } }', 'style="fill: #00f !important"')).toBe('#00f');
  });
  it('shares one layer order across <style> elements', () => {
    const get = els('<svg xmlns="http://www.w3.org/2000/svg"><style>@layer b, a;</style><rect id="r"/>'
      + '<style>@layer a { rect { fill: #f00 } } @layer b { #r { fill: #0f0 } }</style></svg>');
    expect(ownProp(get('r'), 'fill')).toBe('#f00');
  });
  it('declares no layer from a condition that does not hold', () => {
    expect(fill('@media print { @layer a; } @layer b { rect { fill: #f00 } } @layer a { rect { fill: #0f0 } }')).toBe('#0f0');
    expect(fill('@media screen { @layer a; } @layer b { rect { fill: #f00 } } @layer a { rect { fill: #0f0 } }')).toBe('#f00');
  });
  it('skips a block @layer naming more than one layer', () => {
    expect(fill('@layer a, b { rect { fill: #f00 } }')).toBeNull();
  });
  it('still allows @import after a @layer statement', () => {
    const warnings: string[] = [];
    parseStylesheet('@layer a; @import "a.css"; .x { fill: red }', 0, { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['@import "a.css" is not fetched; its rules do not apply']);
  });
});

describe('declarations CSS rejects', () => {
  const fillOf = (svg: string) => {
    const { nodes, warnings } = parseSvg(svg);
    return { fill: (nodes[0] as { fill?: unknown }).fill, warnings };
  };
  const NS = 'xmlns="http://www.w3.org/2000/svg"';

  it('an invalid style="" value leaves the presentation attribute standing', () => {
    const { fill, warnings } = fillOf(`<svg ${NS}><rect width="1" height="1" fill="red" style="fill: bogus"/></svg>`);
    expect(fill).toEqual({ kind: 'solid', color: '#ff0000' });
    expect(warnings).toEqual(['fill: bogus is not a valid fill; it is ignored, as CSS ignores it']);
  });

  it('an invalid value in a more specific rule leaves the less specific one standing', () => {
    const { fill } = fillOf(`<svg ${NS}><style>rect { fill: #00f } rect.a { fill: 12px }</style><rect class="a" width="1" height="1"/></svg>`);
    expect(fill).toEqual({ kind: 'solid', color: '#0000ff' });
  });

  it('an invalid presentation attribute inherits instead', () => {
    const { fill } = fillOf(`<svg ${NS} fill="lime"><rect width="1" height="1" fill="nonsense"/></svg>`);
    expect(fill).toEqual({ kind: 'solid', color: '#00ff00' });
  });

  it('a length, dash, or url() CSS rejects leaves the presentation attribute standing', () => {
    const { nodes } = parseSvg(`<svg ${NS}><path d="M0 0H10" stroke="#000" stroke-width="5" stroke-dasharray="2 1"`
      + ` stroke-dashoffset="1" marker-end="url(#arrow)" style="stroke-width: thick; stroke-dasharray: -1 2;`
      + ` stroke-dashoffset: far; marker-end: arrow-head"/>`
      + `<text font-size="20" letter-spacing="2" style="font-size: big; letter-spacing: wide">t</text></svg>`);
    const stroke = (nodes[0] as { stroke?: Record<string, unknown> }).stroke;
    expect(stroke).toMatchObject({ width: 5, dash: [2, 1], dashOffset: 1, markerEnd: 'arrow' });
    const text = nodes[1] as { style?: { fontSize?: unknown; letterSpacing?: unknown } };
    expect(text.style).toMatchObject({ fontSize: 20, letterSpacing: 2 });
  });

  it('a value this parser only cannot read still wins the cascade', () => {
    const get = els('<svg><rect id="r" display="none" style="display: block"/></svg>');
    expect(declaredOf(get('r'), 'display')).toBe('block');
  });

  it('unset inherits an inherited property, and initial resets it', () => {
    expect(fillOf(`<svg ${NS} fill="red"><rect width="1" height="1" style="fill: unset"/></svg>`).fill)
      .toEqual({ kind: 'solid', color: '#ff0000' });
    const initial = fillOf(`<svg ${NS} fill="red"><rect width="1" height="1" style="fill: initial"/></svg>`);
    expect(initial.fill).toEqual({ kind: 'solid', color: '#000000' });
    expect(initial.warnings).toEqual([]);
  });
});

describe('the all shorthand', () => {
  const rect = (css: string, attrs = '') => {
    const { nodes, warnings } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="red">'
      + `<style>${css}</style><rect width="10" height="10" transform="translate(20)" ${attrs}/></svg>`);
    const node = nodes[0] as SvgPathNode | undefined;
    return { fill: (node?.fill as { color?: string } | undefined)?.color, x: node && boundsOfPath(node.path).x, warnings };
  };
  const SIZED = 'width: 10px; height: 10px';

  it('resets every property, geometry and transform among them, and what it follows stands', () => {
    expect(rect('', `opacity="0.5" style="all: initial; ${SIZED}"`)).toEqual({ fill: '#000000', x: 0, warnings: [] });
    expect(rect('', `fill="blue" style="all: unset; ${SIZED}"`)).toEqual({ fill: '#ff0000', x: 0, warnings: [] });
    expect(rect('', `style="all: initial; ${SIZED}; fill: lime"`).fill).toBe('#00ff00');
    expect(rect('', `style="fill: lime; all: initial; ${SIZED}"`).fill).toBe('#000000');
    expect(rect('', `style="fill: lime !important; all: initial; ${SIZED}"`).fill).toBe('#00ff00');
    expect(parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect width="9" height="9" style="all: initial"/></svg>').nodes).toEqual([]);
  });

  it('rolls back with revert and revert-layer', () => {
    expect(rect(`rect { all: revert; ${SIZED} }`, 'fill="blue"')).toEqual({ fill: '#ff0000', x: 0, warnings: [] });
    expect(rect('@layer a { rect { fill: lime } } @layer b { rect { fill: blue; all: revert-layer } }')).toEqual({ fill: '#00ff00', x: 20, warnings: [] });
  });

  it('leaves direction alone, and takes a CSS-wide keyword only', () => {
    const get = els('<svg><text id="t" direction="rtl" style="all: initial">a</text></svg>');
    expect(ownProp(get('t'), 'direction')).toBe('rtl');
    expect(rect('', 'style="all: none"')).toEqual({ fill: '#ff0000', x: 20, warnings: ['all: none is not a valid all; it is ignored, as CSS ignores it'] });
  });
});

describe('a paint function the reader cannot read', () => {
  it('reads as unset, so the element takes its parent paint rather than black', () => {
    const { nodes, warnings } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><g fill="red" stroke="blue">'
      + '<rect width="1" height="1" fill="rgb(255,0" stroke="color(foo 1 2)"/></g>'
      + '<rect width="1" height="1" style="stroke: var(--accent)"/></svg>');
    const inGroup = (nodes[0] as SvgGroupNode).children[0] as SvgPathNode;
    expect(inGroup.fill).toEqual({ kind: 'solid', color: '#ff0000' });
    expect(inGroup.stroke?.paint).toEqual({ kind: 'solid', color: '#0000ff' });
    expect((nodes[1] as SvgPathNode).stroke).toBeUndefined();
    expect(warnings).toEqual([
      'fill: rgb(255,0 is not a color this reader can read; it is read as unset',
      'stroke: color(foo 1 2) is not a color this reader can read; it is read as unset',
      'stroke: var(--accent) is not a color this reader can read; it is read as unset',
    ]);
  });
});
