/** Holds the SVG reader to `OWN`, `UNREAD_INHERITED` and `ATTRIBUTES`: each property set alone on each kind of element, as an attribute's value in a `style`. */
import { describe, expect, it } from 'vitest';
import { vocabulary, type KeyRule } from '@weasel-js/registry';
import { sweepVocabulary, type Sample, type Swept } from '../../../registry/src/testing/sweepCoverage';
import { ATTRIBUTES, unset } from './attributes';
import { UNKNOWN_ATTRIBUTES, UNKNOWN_PROPERTIES } from './dropped';
import { OWN, ownOf, type ElementKind } from './own';
import { parseSvg } from '../read/parse';
import { UNREAD_INHERITED, type InheritedRule, type LeafKind } from '../properties/unreadProperties';

type Pairs = Readonly<Record<string, string>>;
type KeySample = Sample<string, Pairs>;

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const DEFS = '<clipPath id="k"><rect width="3" height="3"/></clipPath><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient>';
const RECT = '<rect width="10" height="10" fill="red" stroke="blue"/>';

const read = (svg: string): Swept => {
  const { warnings, ...out } = parseSvg(svg);
  // As text: each parse makes its paths' arrays and its markers' functions afresh.
  return { out: JSON.stringify(out, (_key, v: unknown) => (ArrayBuffer.isView(v) ? Array.from(v as Float32Array) : v)), warnings };
};
const doc = (body: string, root = ''): Swept => read(`<svg ${NS} viewBox="0 0 100 100"${root}>${DEFS}${body}</svg>`);

/** Each kind of element in a document, `set` on it. */
const ON: Readonly<Record<ElementKind, (set: string) => Swept>> = {
  root: (set) => doc(RECT, set),
  svg: (set) => doc(`<svg${set}>${RECT}</svg>`),
  group: (set) => doc(`<g${set}>${RECT}</g>`),
  use: (set) => doc(`<defs><rect id="r" width="10" height="10"/></defs><use href="#r"${set}/>`),
  symbol: (set) => doc(`<symbol id="s"${set}>${RECT}</symbol><use href="#s"/>`),
  shape: (set) => doc(`<path d="M0 0H10V10" fill="red" stroke="blue"${set}/>`),
  image: (set) => doc(`<image href="a.png" width="10" height="10" preserveAspectRatio="none"${set}/>`),
  text: (set) => doc(`<text y="20" stroke="blue"${set}>Hi there</text>`),
  tspan: (set) => doc(`<text y="20" stroke="blue"><tspan${set}>Hi there</tspan></text>`),
  markerPart: (set) => doc(`<marker id="m"><path d="M0 0L1 1L0 2Z"${set}/></marker><line x2="10" stroke="red" marker-end="url(#m)"/>`),
  marker: (set) => doc(`<marker id="m"${set}><path d="M0 0L9 1L0 2Z"/></marker><line x2="10" stroke="red" marker-end="url(#m)"/>`),
  patternImage: (set) => doc(`<pattern id="p" width="4" height="4" patternUnits="userSpaceOnUse"><image href="a.png" width="4" height="4" preserveAspectRatio="none"${set}/></pattern><rect width="9" height="9" fill="url(#p)"/>`),
  clipPath: (set) => doc(`<clipPath id="c"${set}><rect width="5" height="5"/></clipPath><g clip-path="url(#c)">${RECT}</g>`),
  clipShape: (set) => doc(`<clipPath id="c"><rect width="5" height="5"${set}/></clipPath><g clip-path="url(#c)">${RECT}</g>`),
  gradient: (set) => doc(`<radialGradient id="h"${set}><stop stop-color="red"/><stop offset="1" stop-color="blue"/></radialGradient><rect width="9" height="9" fill="url(#h)"/>`),
  stop: (set) => doc(`<radialGradient id="h"><stop stop-color="red"${set}/><stop offset="1" stop-color="blue"/></radialGradient><rect width="9" height="9" fill="url(#h)"/>`),
};

const styled = (pairs: Pairs): string => {
  const css = Object.entries(pairs).map(([k, v]) => `${k}:${v}`).join(';');
  return css === '' ? '' : ` style="${css}"`;
};

const ref = { changes: ['url(#f)'], same: ['none', 'initial', 'unset', 'inherit'] };
const moved = { changes: ['10px'], same: ['none'] };
const color = { changes: ['green'] };
const word = (value: string, ...same: string[]): KeySample => ({ changes: [value], same });
const UNDERLINED = { given: { 'text-decoration-line': 'underline' } };

/** A value, and the defaults, of every property that does not inherit. */
const OWN_SAMPLES: Readonly<Record<keyof (typeof OWN)['root'], KeySample>> = {
  'opacity': { changes: ['0.5', '25%'], same: ['initial'] },
  'clip-path': { changes: ['url(#k)'], same: ['none'] },
  'display': { changes: ['none'], same: ['inline', 'block'] },
  'vector-effect': { changes: ['non-scaling-stroke'], same: ['none'] },
  'baseline-shift': { changes: ['super', '30%'], same: ['baseline', '0'] },
  'stop-color': { changes: ['green'] }, 'stop-opacity': { changes: ['0.5'], same: ['1'] },
  'filter': { ...ref, changes: ['url(#f)', 'blur(2px)'] }, 'mask': ref, 'mask-image': ref, 'backdrop-filter': { changes: ['blur(2px)'], same: ['none'] },
  'mix-blend-mode': word('multiply', 'normal'), 'isolation': word('isolate', 'auto'),
  'rotate': { changes: ['10deg'], same: ['none'] }, 'scale': { changes: ['2'], same: ['none'] }, 'translate': moved, 'offset-path': { changes: ['path(\'M0 0\')'], same: ['none'] },
  'background': { changes: ['green'], same: ['none', 'transparent'] }, 'background-color': { changes: ['green'], same: ['transparent'] }, 'background-image': ref,
  'alignment-baseline': word('middle', 'auto', 'baseline'), 'overflow': word('hidden', 'visible'), 'unicode-bidi': word('bidi-override', 'normal', 'embed'),
  'text-decoration-style': { ...word('wavy', 'solid'), ...UNDERLINED }, 'text-decoration-color': { ...color, same: ['currentcolor'], ...UNDERLINED },
  'text-decoration-thickness': { changes: ['3px'], same: ['auto', 'from-font'], ...UNDERLINED },
  'flood-color': color, 'flood-opacity': { changes: ['0.5'] }, 'lighting-color': color, 'mask-type': word('alpha', 'luminance'), 'enable-background': { changes: ['new 0 0 9 9'] },
  'solid-color': color, 'solid-opacity': { changes: ['0.5'] }, 'clip': { changes: ['rect(0,0,0,0)'], same: ['auto'] }, 'text-overflow': word('ellipsis', 'clip'),
  'shape-inside': ref, 'shape-subtract': ref, 'shape-padding': { changes: ['3'] }, 'shape-margin': { changes: ['3'] }, 'shape-image-threshold': { changes: ['0.5'] },
  'inline-size': { changes: ['50px'], same: ['auto'] }, 'will-change': word('opacity', 'auto'), 'user-select': word('none', 'auto'), 'touch-action': word('none', 'auto'),
};

/** A marker is the one element that reads `overflow`, and clips where nothing sets it. */
const samplesOn = (kind: ElementKind): typeof OWN_SAMPLES =>
  (kind === 'marker' ? { ...OWN_SAMPLES, 'overflow': { changes: ['visible', 'auto', 'initial', 'unset', 'inherit'], same: ['hidden', 'scroll', 'clip', 'revert'] } } : OWN_SAMPLES);

describe('the SVG reader does what OWN says with a property that does not inherit, on', () => {
  it.each(Object.keys(OWN) as ElementKind[])('%s', (kind) => {
    const rules: Readonly<Record<string, KeyRule>> = OWN[kind];
    const faults = sweepVocabulary({ vocabulary: vocabulary(rules, { unset }), samples: samplesOn(kind), read: (pairs) => ON[kind](styled(pairs)) });
    const stray = 'A key the vocabulary does not name is dropped without a word.';
    expect(faults).toEqual(kind === 'stop' ? [stray] : []);
  });

  it('a pair it does not declare read does not compile', () => {
    const el = null as unknown as Element;
    const pairs = [
      // @ts-expect-error — a symbol strokes nothing itself.
      () => ownOf(el, 'symbol', 'vector-effect'),
      // @ts-expect-error — nothing reads a filter.
      () => ownOf(el, 'shape', 'filter'),
      // @ts-expect-error — a run takes no clip, though a text does.
      () => ownOf(el, 'text' as 'text' | 'tspan', 'clip-path'),
    ];
    expect(pairs).toHaveLength(3);
  });
});

/** A value, and the defaults, of every property that inherits and is not read. */
const INHERITED_SAMPLES: Readonly<Record<keyof typeof UNREAD_INHERITED, KeySample>> = {
  'paint-order': { changes: ['stroke', 'markers stroke fill'], same: ['normal', 'fill', 'fill stroke markers', 'fill markers stroke'], given: { fill: 'red', stroke: 'blue' } },
  'color-interpolation': { changes: ['oklab', 'linearRGB'], same: ['sRGB', 'auto'] }, 'image-rendering': { changes: ['pixelated', 'optimizeSpeed'], same: ['auto', 'optimizeQuality'] },
  'word-spacing': { changes: ['3px'], same: ['normal', '0', '0px'] }, 'font-stretch': word('condensed', 'normal', '100%'), 'font-size-adjust': word('0.5', 'none'),
  'font-kerning': word('none-at-all', 'auto', 'normal'), 'kerning': { changes: ['2', '0'], same: ['auto'] }, 'font-feature-settings': word('\'liga\' 0', 'normal'),
  'font-variation-settings': word('\'wght\' 300', 'normal'), 'font-variant-ligatures': word('no-common-ligatures', 'normal'), 'font-variant-numeric': word('oldstyle-nums', 'normal'),
  'font-variant-east-asian': word('ruby', 'normal'), 'font-variant-alternates': word('historical-forms', 'normal'), 'font-variant-position': word('sub', 'normal'),
  'text-shadow': word('1px 1px red', 'none'), 'writing-mode': word('vertical-rl', 'horizontal-tb', 'lr-tb'), 'glyph-orientation-horizontal': word('90deg', '0deg', '0'),
  'glyph-orientation-vertical': word('90'), 'text-orientation': word('upright'), 'shape-rendering': word('crispEdges'), 'text-rendering': word('geometricPrecision'),
  'color-rendering': word('optimizeSpeed'), 'color-profile': word('sRGB'), 'color-interpolation-filters': word('sRGB'), 'cursor': word('pointer'), 'pointer-events': word('none'),
  'line-height': word('1.25'), 'text-align': word('center'), 'text-align-last': word('center'), 'text-indent': word('3px'), 'word-break': word('break-all'), 'overflow-wrap': word('anywhere'),
  'word-wrap': word('break-word'), 'line-break': word('strict'), 'hyphens': word('auto'), 'widows': word('2'), 'orphans': word('2'),
};

describe('the SVG reader reports an inherited property where it is lost', () => {
  const LEAVES: readonly LeafKind[] = ['shape', 'image', 'text', 'tspan', 'gradient'];
  const on = (kind: LeafKind): Readonly<Record<string, KeyRule>> => Object.fromEntries(Object.entries(UNREAD_INHERITED as Readonly<Record<string, InheritedRule>>)
    .map(([prop, rule]) => [prop, rule.lost !== undefined && !rule.on.includes(kind) ? { inert: 'lost elsewhere' } : rule]));

  it.each(LEAVES)('set on %s, and on the root around it', (kind) => {
    const table = { vocabulary: vocabulary(on(kind), { unset }), samples: INHERITED_SAMPLES };
    expect(sweepVocabulary({ ...table, read: (p) => ON[kind](styled(p)) })).toEqual([]);
  });

  it.each([
    ['a stroke of no width', 'rect', 'stroke="blue" stroke-width="0"', false],
    ['a stroke of no width in ems', 'rect', 'stroke="blue" stroke-width="0em"', false],
    ['a stroke no opacity shows', 'rect', 'stroke="blue" stroke-opacity="0"', false],
    ['a transparent stroke', 'rect', 'stroke="transparent"', false],
    ['a stroke of a transparent current color', 'rect', 'stroke="currentColor" color="transparent"', false],
    ['a fill no opacity shows', 'rect', 'stroke="blue" fill-opacity="0%"', false],
    ['a transparent fill', 'rect', 'stroke="blue" fill="#f000"', false],
    ['a line, which has nothing to fill', 'line', 'x2="9" stroke="blue"', false],
    ['a faint stroke', 'rect', 'stroke="blue" stroke-opacity="0.1" stroke-width="0.5"', true],
    ['a missing fill with no fallback ink', 'rect', 'fill="url(#missing) none" stroke="blue"', false],
    ['a missing stroke with no fallback ink', 'rect', 'stroke="url(#missing) none"', false],
    ['a fallback color', 'rect', 'stroke="url(#missing) blue"', true],
    ['a gradient', 'rect', 'stroke="url(#g)"', true],
    ['the default fill', 'path', 'd="M0 0H9V9" stroke="blue"', true],
  ])('of paint-order, with %s', (_what, tag, set, lost) => {
    expect(doc(`<${tag} width="9" height="9" paint-order="stroke" ${set}/>`).warnings.filter((w) => w.startsWith('paint-order'))).toHaveLength(lost ? 1 : 0);
  });

  it('of paint-order on a line with a head, painted before its stroke', () => {
    const head = '<marker id="m"><path d="M0 0L1 1L0 2Z"/></marker><line x2="9" stroke="blue" marker-end="url(#m)" paint-order="markers"/>';
    expect(doc(head).warnings.filter((w) => w.startsWith('paint-order'))).toHaveLength(1);
  });

  it('does not report an order change for text with an unresolved fill', () => {
    const text = '<text fill="url(#missing) none" stroke="blue" paint-order="stroke">a<tspan>b</tspan></text>';
    expect(doc(text).warnings.filter((w) => w.startsWith('paint-order'))).toEqual([]);
  });

  it('and says nothing of one no element under it draws with', () => {
    expect(doc(`<g style="word-spacing:3px;image-rendering:pixelated">${RECT}</g>`).warnings).toEqual([]);
    expect(doc('<g style="word-spacing:3px"><text y="9">a b</text></g>').warnings).toHaveLength(1);
    expect(doc('<g style="paint-order:stroke"><rect width="5" height="5"/></g>').warnings).toEqual([]);
  });
});

describe('the SVG reader does what ATTRIBUTES says', () => {
  const NOTE = { changes: ['x'] };
  const RECTS = new Set(['x', 'y', 'width', 'height', 'rx', 'ry', 'transform', 'id', 'class', 'style', 'requiredExtensions', 'systemLanguage']);
  const tags: Readonly<Record<string, (set: string) => string>> = {
    rect: (s) => `<style>.c{fill:blue}</style><rect ${/ (?:width)=/.test(s) ? '' : 'width="10" '}${/ height=/.test(s) ? '' : 'height="10"'}${s}/>`,
    circle: (s) => `<circle ${/ r=/.test(s) ? '' : 'r="5"'}${s}/>`, line: (s) => `<line stroke="red"${s}/>`, polygon: (s) => `<polygon${s}/>`,
    path: (s) => `<path ${/ d=/.test(s) ? '' : 'd="M0 0H9"'} stroke="red" stroke-dasharray="1"${s}/>`, text: (s) => `<text>Hi<tspan> a</tspan></text><text${s}>Hi</text>`,
    svg: (s) => `<svg${s}>${RECT}</svg>`, use: (s) => `<defs><rect id="r" width="9" height="9"/></defs><use ${/ href=/.test(s) ? '' : 'href="#r"'}${s}/>`,
    image: (s) => `<image href="a.png" width="5" height="5"${s}/>`, gradient: (s) => `<radialGradient id="h"${s}><stop stop-color="red"/></radialGradient><rect width="9" height="9" fill="url(#h)"/>`,
    marker: (s) => `<marker id="m"${/ markerWidth=/.test(s) ? '' : ' markerWidth="9"'}${/ markerHeight=/.test(s) ? '' : ' markerHeight="9"'}${s}><path d="M0 0L8 1L0 8Z"/></marker><line x2="9" stroke="red" stroke-width="2" marker-end="url(#m)"/>`,
    fitted: (s) => `<marker id="m" markerWidth="9" markerHeight="9" viewBox="0 0 8 4"${s}><path d="M0 0L8 1L0 4Z"/></marker><line x2="9" stroke="red" marker-end="url(#m)"/>`,
    conic: (s) => `<wzl:conicGradient xmlns:wzl="urn:weasel-js:svg" id="h"${s}><stop stop-color="red"/></wzl:conicGradient><rect width="9" height="9" fill="url(#h)"/>`,
  };
  const tagFor = (name: string | undefined): string => {
    if (name === undefined || RECTS.has(name)) return 'rect';
    if (/^(?:cx|cy|r)$/.test(name)) return 'circle';
    if (/^[xy][12]$/.test(name)) return 'line';
    if (/^(?:gradient.*|spreadMethod|f[xyr])$/.test(name)) return 'gradient';
    if (/^(?:marker.*|ref[XY]|orient)$/.test(name)) return 'marker';
    if (/^(?:dx|dy|rotate|lang|textLength|lengthAdjust)$/.test(name)) return 'text';
    return { points: 'polygon', d: 'path', pathLength: 'path', viewBox: 'svg', href: 'use', preserveAspectRatio: 'fitted', angle: 'conic' }[name] ?? 'rect';
  };
  const NUMBER = { changes: ['7'] };
  const READ: Readonly<Record<string, KeySample>> = {
    transform: { changes: ['scale(2)'], same: ['none', ''] }, viewBox: { changes: ['0 0 5 5'] }, href: { changes: ['#g'] }, preserveAspectRatio: { changes: ['xMinYMin slice', 'none'], same: ['xMidYMid meet'] },
    points: { changes: ['0,0 5,5 5,0'] }, d: { changes: ['M0 0H5V5'] }, id: { changes: ['q'] }, class: { changes: ['c'] }, style: { changes: ['fill:blue'] }, lang: { changes: ['sr'] },
    requiredExtensions: { changes: ['urn:e'] }, systemLanguage: { changes: ['xx'] }, gradientUnits: { changes: ['userSpaceOnUse'], same: ['objectBoundingBox'] },
    gradientTransform: { changes: ['scale(2)'] }, spreadMethod: { changes: ['reflect'], same: ['pad'] }, pathLength: { changes: ['3'] }, textLength: { changes: ['90'], same: ['0'] },
    markerWidth: NUMBER, markerHeight: NUMBER, markerUnits: { changes: ['userSpaceOnUse'], same: ['strokeWidth'] }, orient: { changes: ['auto', '45'], same: ['0'] },
    y: NUMBER, rotate: { changes: ['20'], same: ['0'] },
  };

  it('with each attribute that sets no property, and one it does not know', () => {
    const names = Object.keys(ATTRIBUTES.rules).filter((n) => n !== 'xmlns');
    const samples = Object.fromEntries(names.map((n) => [n, READ[n] ?? (ATTRIBUTES.rules[n as keyof typeof ATTRIBUTES.rules] === 'read' ? NUMBER : NOTE)]));
    const { xmlns: _, ...rules } = ATTRIBUTES.rules;
    let tag = 'rect';
    expect(names.flatMap((name) => sweepVocabulary({
      vocabulary: vocabulary({ [name]: rules[name as keyof typeof rules] } as Readonly<Record<string, KeyRule>>, { unset }), samples: { [name]: samples[name]! },
      read: (p) => {
        tag = tagFor(name);
        return doc(tags[tag]!(Object.entries(p).map(([k, v]) => ` ${k}="${v}"`).join('')));
      },
    }))).toEqual([]);
  });

  it('and names the ones it does not know in one sentence, passing over what is another program\'s', () => {
    const { warnings } = doc('<rect width="5" height="5" glow="3" onclick="x()" data-a="1" aria-label="b" ink:c="d" xmlns:ink="urn:i" style="-ink-e:f;--g:h;halo:2px;-webkit-filter:blur(2px)"/><circle r="4" sheen="2"/>');
    expect(warnings).toEqual([`${UNKNOWN_PROPERTIES}: halo.`, `${UNKNOWN_ATTRIBUTES}: glow, sheen.`]);
  });
});
