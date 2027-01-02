/// <reference types="vite/client" />
import { describe, it, expect } from 'vitest';
import { evaluateSupports } from './supports';
import { isDeclarationHonored, READ_PROPERTIES, type ReadPropertyName } from '../properties/properties';
import { parseSvg } from '../read/parse';

describe('isDeclarationHonored', () => {
  it.each([
    ['fill', 'red'], ['fill', '#0f0'], ['fill', 'none'], ['fill', 'url(#g)'], ['fill', 'currentColor'],
    ['stroke', 'rgb(0 0 0)'], ['color', 'hsl(10 50% 50%)'], ['stop-color', 'blue'],
    ['fill-opacity', '0.5'], ['opacity', '1'], ['stop-opacity', '.2'], ['stroke-opacity', '0'],
    ['fill-rule', 'evenodd'], ['fill-rule', 'nonzero'],
    ['stroke-width', '2'], ['stroke-width', '2px'], ['stroke-width', '2vw'], ['stroke-width', '2%'], ['font-size', '1vw'],
    ['stroke-linecap', 'round'], ['stroke-linejoin', 'bevel'],
    ['stroke-dasharray', '4 2'], ['stroke-dasharray', 'none'], ['stroke-miterlimit', '4'],
    ['marker-end', 'url(#m)'], ['marker-start', 'none'],
    ['font-size', '12'], ['font-size', '12px'], ['font-family', 'serif'],
    ['font-weight', 'bold'], ['font-weight', '600'], ['font-style', 'italic'],
    ['text-anchor', 'middle'], ['letter-spacing', '1px'], ['letter-spacing', 'normal'],
    ['text-decoration-line', 'underline line-through'], ['direction', 'rtl'], ['text-transform', 'uppercase'],
    ['baseline-shift', 'super'], ['baseline-shift', '20%'], ['baseline-shift', '0.3em'], ['baseline-shift', '1ex'],
    ['stroke-width', '2em'], ['stroke-dasharray', '1em 2ex'], ['letter-spacing', '0.1em'], ['font-size', '1em'], ['font-size', '2ex'],
    ['vector-effect', 'non-scaling-stroke'],
    ['fill', 'inherit'], ['FILL', 'RED'], ['opacity', 'INITIAL'], ['stroke', 'unset'],
    ['opacity', '50%'], ['fill-opacity', '25%'], ['font-size', '150%'], ['fill', 'context-stroke'],
    ['display', 'none'], ['visibility', 'hidden'],
    ['fill', 'initial'], ['fill', 'unset'], ['opacity', 'initial'], ['opacity', 'unset'],
    ['transform', 'rotate(10deg)'], ['transform', 'translateX(calc(50% + 2em))'],
    ['width', '20px'], ['height', 'auto'], ['cx', '20%'], ['r', '2em'], ['d', 'path("M0 0L2 2")'],
    ['transform-box', 'stroke-box'], ['transform-origin', 'left 2em'], ['transform', 'none'], ['white-space', 'pre'], ['tab-size', '4'],
    ['vector-effect', 'inherit'], ['clip-path', 'inherit'], ['stop-color', 'currentColor'], ['dominant-baseline', 'central'],
    ['fill', 'revert'], ['opacity', 'REVERT-LAYER'],
  ])('honors %s: %s', (prop, value) => {
    expect(isDeclarationHonored(prop, value)).toBe(true);
  });

  it.each([
    ['fill', 'bogus'], ['fill', 'url(a.svg#g) red'], ['color', 'url(#g)'], ['stop-color', 'bogus'],
    ['stroke-linejoin', 'arcs'], ['stroke-linecap', 'triangle'], ['fill-rule', 'odd'],
    ['stroke-width', 'thick'], ['stroke-dasharray', '4 -2'], ['stroke-miterlimit', '0.5'],
    ['opacity', '0.5x'], ['font-style', 'oblique'], ['stroke-linejoin', 'miter-clip'], ['letter-spacing', '0.1vw'], ['font-weight', 'heavy'], ['stroke-width', '-2'], ['font-size', '-1em'],
    ['text-anchor', 'left'], ['direction', 'sideways'], ['text-transform', 'full-width'],
    ['marker-end', 'url(other.svg#m)'], ['vector-effect', 'non-scaling-size'],
    ['display', 'grid'], ['visibility', 'invisible'],
    ['transform', 'translateX(2ch)'], ['width', '2ch'], ['width', '-20%'], ['width', 'calc(50% + 1em)'],
    ['transform-origin', '2ch 50%'], ['transform-origin', '0px 0px 2px'], ['transform', 'rotate3d(1, 1, 1, 10deg)'], ['clip-path', 'circle(5px)'], ['--custom', 'x'],
    ['dominant-baseline', 'mathematical'], ['dominant-baseline', 'ideographic'],
  ])('does not honor %s: %s', (prop, value) => {
    expect(isDeclarationHonored(prop, value)).toBe(false);
  });
});

describe('evaluateSupports', () => {
  it('evaluates a declaration test', () => {
    expect(evaluateSupports('(fill: red)')).toBe(true);
    expect(evaluateSupports('( fill : red )')).toBe(true);
    expect(evaluateSupports('(fill: red !important)')).toBe(true);
    expect(evaluateSupports('(display: grid)')).toBe(false);
  });
  it('combines with not, and, or and nesting', () => {
    expect(evaluateSupports('not (display: grid)')).toBe(true);
    expect(evaluateSupports('(fill: red) and (stroke: blue)')).toBe(true);
    expect(evaluateSupports('(fill: red) and (display: grid)')).toBe(false);
    expect(evaluateSupports('(display: grid) or (fill: red)')).toBe(true);
    expect(evaluateSupports('not ((display: grid) or (float: left))')).toBe(true);
    expect(evaluateSupports('((fill: red) and (stroke: red)) or (display: grid)')).toBe(true);
  });
  it('rejects mixing and with or at one level, and anything malformed', () => {
    expect(evaluateSupports('(fill: red) and (stroke: red) or (color: red)')).toBe(false);
    expect(evaluateSupports('fill: red')).toBe(false);
    expect(evaluateSupports('(fill: red) (stroke: red)')).toBe(false);
    expect(evaluateSupports('')).toBe(false);
    expect(evaluateSupports('(fill: red) and')).toBe(false);
    expect(evaluateSupports('not ((fill:red)')).toBe(false);
    expect(evaluateSupports('not ((fill:red) and (stroke:red)')).toBe(false);
  });
  it('applies a reset its declaration test asks about', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><style>@supports (fill: initial) { rect { fill: initial } }</style>'
      + '<g fill="red"><rect width="1" height="1"/></g></svg>');
    expect((nodes[0] as { children: { fill?: unknown }[] }).children[0].fill).toMatchObject({ kind: 'solid', color: '#000000' });
  });
  it('asks of a declaration what the cascade would apply', () => {
    expect(evaluateSupports('(fill /* brand */: /* color */ red) /* c */ and /* c */ (stroke: blue)')).toBe(true);
    expect(evaluateSupports('(font-family: Arial; color: red)')).toBe(false);
    expect(evaluateSupports('(fill: red;)')).toBe(false);
    expect(evaluateSupports('(font-family: "a;b")')).toBe(true);
    expect(evaluateSupports('(marker: url(#dot))')).toBe(true);
    expect(evaluateSupports('(marker: url(other.svg#dot))')).toBe(false);
    expect(evaluateSupports('(font: italic bold 12px serif)')).toBe(true);
    expect(evaluateSupports('(font: inherit)')).toBe(true);
    expect(evaluateSupports('(font: condensed 12px serif)')).toBe(false);
    expect(evaluateSupports('(line-height: normal)')).toBe(false);
    expect(evaluateSupports('(font-stretch: inherit)')).toBe(false);
    expect(evaluateSupports('(font: 12px)')).toBe(false);
    expect(evaluateSupports('(animation: fade 1s linear)')).toBe(true);
    expect(evaluateSupports('(animation: fade 1s, 2s red blue)')).toBe(false);
    expect(evaluateSupports('(container: outer / size)')).toBe(true);
    expect(evaluateSupports('(container: outer / size / garbage)')).toBe(false);
    expect(evaluateSupports('(font-variant-caps: small-caps)')).toBe(true);
    expect(evaluateSupports('(text-decoration-line: underline)')).toBe(true);
    expect(evaluateSupports('(text-decoration-line: red)')).toBe(false);
    expect(evaluateSupports('(text-decoration: underline)')).toBe(true);
    expect(evaluateSupports('(text-decoration: underline wavy)')).toBe(false);
    expect(evaluateSupports('(fill: revert)')).toBe(true);
    expect(evaluateSupports('(fill: revert-layer)')).toBe(true);
  });
  it('applies the rules a shorthand or a rollback declaration test guards', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><style>'
      + '@supports (marker: url(#dot)) { path { marker: url(#dot) } }'
      + '@supports (fill: revert) { path { fill: red } }'
      + '@supports (fill: red; stroke: blue) { path { stroke: blue } }</style>'
      + '<marker id="dot"><circle r="1"/></marker><path d="M0 0L5 5L10 0"/></svg>');
    const path = nodes.find((n) => n.kind === 'path') as { fill?: unknown; stroke?: unknown };
    expect(path.fill).toMatchObject({ kind: 'solid', color: '#ff0000' });
    const stroke = path.stroke as { paint: unknown; markerMid?: unknown };
    expect(stroke.paint).toEqual({ kind: 'none' });
    expect(stroke.markerMid).toBeDefined();
  });
  it('evaluates general-enclosed and unknown functions false, so not of one is true', () => {
    expect(evaluateSupports('(foo bar)')).toBe(false);
    expect(evaluateSupports('not (foo bar)')).toBe(true);
    expect(evaluateSupports('font-tech(color-COLRv1)')).toBe(false);
    expect(evaluateSupports('font-format(woff2)')).toBe(false);
  });
  it('answers selector() through the supplied checker', () => {
    const selector = (s: string): boolean => s.trim() === 'a > b';
    expect(evaluateSupports('selector(a > b)', { selector })).toBe(true);
    expect(evaluateSupports('selector(a >>> b)', { selector })).toBe(false);
    expect(evaluateSupports('selector(a > b)')).toBe(false);
  });
  it('hands selector() its argument as a style rule reads it, a comment no whitespace', () => {
    const selector = (s: string): boolean => s === 'rect.active';
    expect(evaluateSupports('selector(rect./**/active)', { selector })).toBe(true);
    expect(evaluateSupports('not/**/selector( rect/**/.active )', { selector })).toBe(false);
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg">'
      + '<style>@supports selector(rect./**/active) { rect { fill: red } }</style><rect width="1" height="1"/></svg>');
    expect(nodes[0]).toMatchObject({ fill: { kind: 'solid', color: '#ff0000' } });
  });
  it('refuses a selector list in selector(), but not one inside a pseudo-class or a string', () => {
    const selector = (): boolean => true;
    expect(evaluateSupports('selector(rect, circle)', { selector })).toBe(false);
    expect(evaluateSupports('selector(:is(rect, circle))', { selector })).toBe(true);
    expect(evaluateSupports('selector([id="a,b"])', { selector })).toBe(true);
  });
});

describe('READ_PROPERTIES is the parser\'s one pathway', () => {
  const SHAPE = '<path class="t" d="M0 0 L10 0 L10 10 Z"/>';
  const STOP = '<linearGradient id="g"><stop class="t" offset="0"/><stop offset="1" stop-color="white"/></linearGradient>'
    + '<rect width="1" height="1" fill="url(#g)"/>';
  const TEXT = '<text class="t">hi there</text>';
  interface Sample { readonly honored: string; readonly rejected?: string; readonly on: string; readonly base?: string }
  const shape = (honored: string, rejected?: string, base?: string): Sample => ({ honored, rejected, on: SHAPE, base });
  const stroked = (honored: string, rejected: string): Sample => shape(honored, rejected, 'stroke: black;');
  const text = (honored: string, rejected?: string): Sample => ({ honored, rejected, on: TEXT });
  // Typed against the table, so a property added there cannot go unsampled here.
  const SAMPLES: Record<ReadPropertyName, Sample> = {
    'fill': shape('red', 'bogus'),
    'fill-opacity': shape('0.5', 'half'),
    'fill-rule': shape('evenodd', 'odd'),
    'stroke': shape('blue', 'bogus'),
    'stroke-width': stroked('3px', '3cqw'),
    'stroke-opacity': stroked('50%', 'half'),
    'stroke-linecap': stroked('round', 'triangle'),
    'stroke-linejoin': stroked('bevel', 'arcs'),
    'stroke-dasharray': stroked('4 2', '4 -2'),
    'stroke-dashoffset': shape('3', '1cqw', 'stroke: black; stroke-dasharray: 4 2;'),
    'stroke-miterlimit': stroked('8', '0.5'),
    'marker-start': stroked('url(#m)', 'url(a.svg#m)'),
    'marker-mid': stroked('url(#m)', 'url(a.svg#m)'),
    'marker-end': stroked('url(#m)', 'url(a.svg#m)'),
    'color': shape('red', 'url(#g)', 'fill: currentColor;'),
    'opacity': shape('0.5', 'half'),
    'vector-effect': stroked('non-scaling-stroke', 'non-scaling-size'),
    'clip-path': {
      honored: 'url(#k)',
      rejected: 'circle(5px)',
      on: '<clipPath id="k"><rect width="1" height="1"/></clipPath><g class="t"><rect width="5" height="5"/></g>',
    },
    'clip-rule': {
      honored: 'evenodd',
      rejected: 'oddeven',
      on: '<clipPath id="k" class="t"><path d="M0 0h4v4h-4zM1 1h2v2h-2z"/></clipPath><g clip-path="url(#k)"><rect width="5" height="5"/></g>',
    },
    'overflow': {
      honored: 'visible',
      rejected: 'sideways',
      on: '<marker id="o" class="t"><path d="M0 0H9V2H0Z"/></marker><path d="M0 0H9" stroke="red" marker-end="url(#o)"/>',
    },
    'display': shape('none', 'contents'),
    'visibility': shape('hidden', 'invisible'),
    'font-size': text('20px', '2cqw'),
    'font-family': text('serif'),
    'font-weight': text('600', 'heavy'),
    'font-style': text('italic', 'oblique'),
    'text-anchor': text('middle', 'left'),
    'dominant-baseline': text('hanging', 'top'),
    'letter-spacing': text('2px', '0.1vw'),
    'text-decoration-line': text('underline', 'underline wavy'),
    'direction': text('rtl', 'sideways'),
    'text-transform': text('uppercase', 'full-width'),
    'font-variant': text('small-caps', 'all-small-caps'),
    'baseline-shift': text('super', '3vw'),
    'white-space': { honored: 'pre', rejected: 'pre-line', on: '<text class="t">hi  there</text>' },
    'tab-size': text('4', '4px'),
    'stop-color': { honored: 'blue', rejected: 'bogus', on: STOP },
    'stop-opacity': { honored: '0.5', rejected: 'half', on: STOP },
  };
  const parse = (css: string, body: string) => parseSvg(
    `<svg xmlns="http://www.w3.org/2000/svg"><defs><marker id="m"><path d="M0 0 L1 1"/></marker></defs>`
    + `<style>.t { ${css} }</style>${body}</svg>`,
  );

  it('samples every property in the table', () => {
    expect(Object.keys(SAMPLES).sort()).toEqual(Object.keys(READ_PROPERTIES).sort());
  });
  it.each(Object.entries(SAMPLES))('a value it honors changes the parse, and cleanly: %s', (prop, s) => {
    expect(isDeclarationHonored(prop, s.honored)).toBe(true);
    const base = s.base ?? '';
    const out = parse(`${base} ${prop}: ${s.honored}`, s.on);
    expect(out.nodes).not.toEqual(parse(base, s.on).nodes);
    expect(out.warnings).toEqual([]);
  });
  it.each(Object.entries(SAMPLES).filter(([, s]) => s.rejected != null))(
    'a value it rejects is ignored or reported: %s',
    (prop, s) => {
      expect(isDeclarationHonored(prop, s.rejected!)).toBe(false);
      const base = s.base ?? '';
      const out = parse(`${base} ${prop}: ${s.rejected}`, s.on);
      if (out.warnings.length === 0) expect(out.nodes).toEqual(parse(base, s.on).nodes);
    },
  );
  /** Each property that does not inherit, on `.p` and on `.c` inside it. */
  const INHERITING: Record<string, { value: string; on: string }> = {
    'opacity': { value: '0.5', on: '<g class="p"><path class="c" d="M0 0 L10 0 L10 10 Z"/></g>' },
    'display': { value: 'none', on: '<g class="p"><path class="c" d="M0 0 L10 0 L10 10 Z"/></g>' },
    'vector-effect': { value: 'non-scaling-stroke', on: '<g class="p" stroke="black"><path class="c" d="M0 0 L10 0"/></g>' },
    'clip-path': { value: 'url(#k)', on: '<clipPath id="k"><rect width="1" height="1"/></clipPath><g class="p"><path class="c" d="M0 0 L10 0 L10 10 Z"/></g>' },
    'baseline-shift': { value: '20%', on: '<text><tspan class="p">a<tspan class="c">b</tspan></tspan></text>' },
    'overflow': { value: 'visible', on: '<g class="p"><marker id="o" class="c"><path d="M0 0H9V2H0Z"/></marker></g><path d="M0 0H9" stroke="red" marker-end="url(#o)"/>' },
    'stop-color': { value: 'blue', on: '<linearGradient id="g" class="p"><stop class="c" offset="0"/><stop offset="1" stop-color="white"/></linearGradient><rect width="1" height="1" fill="url(#g)"/>' },
    'stop-opacity': { value: '0.5', on: '<linearGradient id="g" class="p"><stop class="c" offset="0"/><stop offset="1" stop-color="white"/></linearGradient><rect width="1" height="1" fill="url(#g)"/>' },
  };
  it('honors an explicit inherit for every property that does not inherit, as the reader takes the parent\'s value', () => {
    const own = Object.entries(READ_PROPERTIES).filter(([, def]) => !def.inherits).map(([prop]) => prop);
    expect(Object.keys(INHERITING).sort()).toEqual(own.sort());
    for (const [prop, { value, on }] of Object.entries(INHERITING)) {
      const read = (own: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>.p { ${prop}: ${value} } ${own}</style>${on}</svg>`).nodes;
      const inherited = read(`.c { ${prop}: inherit }`);
      expect(isDeclarationHonored(prop, 'inherit'), prop).toBe(true);
      expect(inherited, prop).toEqual(read(`.c { ${prop}: ${value} }`));
      if (prop !== 'display') expect(inherited, prop).not.toEqual(read(''));
      expect(read(`@supports (${prop}: inherit) { .c { ${prop}: inherit } }`), prop).toEqual(inherited);
    }
  });
  it('is the only way the parser reads a presentation property', () => {
    const files = import.meta.glob('../**/*.ts', { query: '?raw', import: 'default', eager: true });
    const names = Object.keys(READ_PROPERTIES).join('|');
    const bypass = new RegExp(`getAttribute\\(\\s*['"](${names})['"]`, 'g');
    // An animation element's `fill` is SMIL's freeze/remove timing attribute, not the paint.
    const notPresentation: Record<string, readonly string[]> = { '../smil/smil.ts': ['fill'] };
    expect(Object.keys(files)).toContain('../read/parse.ts');
    const offenders = Object.entries(files)
      .filter(([path, src]) => !path.endsWith('.test.ts')
        && [...(src as string).matchAll(bypass)].some((m) => !notPresentation[path]?.includes(m[1]!)))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
